import 'server-only';

import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAppUser } from '@/lib/auth/current-user';
import { secureCookieOptions } from '@/lib/auth/cookie-options';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { keyFrom, open, seal } from '@/lib/server/sealed';
import { classifyFile } from '@/lib/vault/classify.mjs';
import { crawl, startCursor, type CrawlCursor, type CrawledFile } from '@/lib/vault/crawl.mjs';
import { DRIVE_SCOPE, DriveError, accountEmail, getEntry, listFolder } from '@/lib/vault/drive-api.mjs';
import { clearVaultIndex } from '@/lib/server/vault-index';

/**
 * Read-only Google Drive accounts that feed the Study Vault.
 *
 * An admin connects an account once and picks its folders. Only those
 * folders are read. The refresh token is encrypted in the database and never
 * sent to a browser. Uses DRIVE_VAULT_CLIENT_ID / _SECRET / _TOKEN_SECRET,
 * or the Google Classroom client when those are not set.
 */
const STATE_COOKIE = 'jt_drive_state';
const STATE_PREFIX = 'drive.';
/** Folders are read again once their last sync is this old. */
const STALE_MS = 6 * 60 * 60_000;
const LEASE_MS = 90_000;

export function driveConfig() {
  const clientId = (process.env.DRIVE_VAULT_CLIENT_ID || process.env.GOOGLE_CLASSROOM_CLIENT_ID)?.trim();
  const clientSecret = (process.env.DRIVE_VAULT_CLIENT_SECRET || process.env.GOOGLE_CLASSROOM_CLIENT_SECRET)?.trim();
  const secret = (process.env.DRIVE_VAULT_TOKEN_SECRET || process.env.CLASSROOM_TOKEN_SECRET)?.trim();
  if (!clientId || !clientSecret || !secret || secret.length < 32) return null;
  return { clientId, clientSecret, key: keyFrom(`drive-vault:${secret}`) };
}

const redirectUri = (request: NextRequest) => `${request.nextUrl.origin}/api/classroom/callback`;
const adminPage = (request: NextRequest, result: string) => NextResponse.redirect(new URL(`/admin/drive?drive=${result}`, request.nextUrl.origin));

export const isDriveState = (state: string | null) => Boolean(state?.startsWith(STATE_PREFIX));

/** Sends an admin to Google to choose an account and allow read-only Drive access. */
export function startDriveConnect(request: NextRequest) {
  const config = driveConfig();
  if (!config) return adminPage(request, 'unconfigured');
  const state = STATE_PREFIX + randomBytes(24).toString('base64url');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri(request),
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline',
    prompt: 'consent select_account',
    state,
  }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set(STATE_COOKIE, state, secureCookieOptions(request, { maxAge: 600, sameSite: 'lax' }));
  return response;
}

type GoogleToken = { access_token: string; refresh_token?: string; expires_in: number; scope?: string };

async function requestToken(body: Record<string, string>): Promise<GoogleToken | null> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10_000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });
  const data = await response.json().catch(() => null);
  if (response.status === 400 && data?.error === 'invalid_grant') return null;
  if (!response.ok || typeof data?.access_token !== 'string' || !(data.expires_in > 0)) throw new DriveError('DRIVE_UNAVAILABLE', response.status);
  return data as GoogleToken;
}

export async function finishDriveConnect(request: NextRequest) {
  const done = (result: string) => {
    const response = adminPage(request, result);
    response.cookies.delete(STATE_COOKIE);
    return response;
  };
  const auth = await requireAppUser();
  if (!auth.ok) return NextResponse.redirect(new URL('/sign-in?next=/admin/drive', request.nextUrl.origin));
  if (auth.user.role !== 'ADMIN') return done('forbidden');
  const params = request.nextUrl.searchParams;
  const state = params.get('state') ?? '';
  const expected = request.cookies.get(STATE_COOKIE)?.value ?? '';
  if (!expected || expected.length !== state.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(state))) return done('failed');
  if (params.get('error') === 'access_denied') return done('denied');
  const config = driveConfig();
  const code = params.get('code');
  if (!config || !code) return done('failed');
  try {
    const token = await requestToken({ code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: redirectUri(request), grant_type: 'authorization_code' });
    if (!token?.refresh_token) return done('failed');
    // Google lets people untick a permission on its own screen.
    if (!token.scope?.split(' ').includes(DRIVE_SCOPE)) return done('no-access');
    const email = await accountEmail(token.access_token);
    const data = { token: seal(token.refresh_token, config.key), status: 'ACTIVE', connectedById: auth.user.id };
    const account = await prisma.driveAccount.upsert({ where: { email }, create: { email, ...data }, update: data, select: { id: true } });
    accessTokens.delete(account.id);
    await audit(auth.user.id, 'DRIVE_CONNECTED', 'DriveAccount', account.id);
    return done('connected');
  } catch (error) {
    return done(error instanceof DriveError && error.code === 'DRIVE_API_DISABLED' ? 'api-off' : 'failed');
  }
}

const accessTokens = new Map<string, { value: string; until: number }>();

/** A working access token for a connected account. Marks the account when Google has withdrawn access. */
export async function driveToken(accountId: string): Promise<string> {
  const cached = accessTokens.get(accountId);
  if (cached && cached.until > Date.now()) return cached.value;
  const config = driveConfig();
  if (!config) throw new DriveError('DRIVE_NOT_CONFIGURED');
  const account = await prisma.driveAccount.findUnique({ where: { id: accountId }, select: { token: true } });
  const refresh = account ? open<string>(account.token, config.key) : null;
  const token = refresh ? await requestToken({ refresh_token: refresh, client_id: config.clientId, client_secret: config.clientSecret, grant_type: 'refresh_token' }) : null;
  if (!token) {
    await prisma.driveAccount.updateMany({ where: { id: accountId }, data: { status: 'RECONNECT' } });
    throw new DriveError('DRIVE_RECONNECT', 401);
  }
  accessTokens.set(accountId, { value: token.access_token, until: Date.now() + (token.expires_in - 120) * 1000 });
  return token.access_token;
}

/** Tells Google to drop our access, then forgets the account and its file details. Nothing in Drive changes. */
export async function disconnectDrive(accountId: string) {
  const config = driveConfig();
  const account = await prisma.driveAccount.findUnique({ where: { id: accountId }, select: { token: true } });
  if (!account) return false;
  const refresh = config ? open<string>(account.token, config.key) : null;
  if (refresh) await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }), signal: AbortSignal.timeout(5000) }).catch(() => undefined);
  await prisma.driveAccount.delete({ where: { id: accountId } });
  accessTokens.delete(accountId);
  clearVaultIndex();
  return true;
}

const titleOf = (name: string) => name.replace(/\.(pdf|docx?|pptx?|xlsx?|txt|jpe?g|png|webp|zip)$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim() || name;
const asDate = (value: string | null) => { const date = value ? new Date(value) : null; return date && !Number.isNaN(date.getTime()) ? date : null; };

/** Adds new files, refreshes changed ones and notes that the rest are still there. */
async function saveFiles(folder: { id: string; name: string; autoPublish: boolean }, files: CrawledFile[], runStartedAt: Date) {
  const unique = [...new Map(files.map(file => [file.id, file])).values()];
  const seenAt = new Date(Math.max(Date.now(), runStartedAt.getTime()));
  const existing = new Map((await prisma.driveFile.findMany({
    where: { driveId: { in: unique.map(file => file.id) } },
    select: { id: true, driveId: true, name: true, path: true, mimeType: true, sizeBytes: true, isPublic: true, driveModifiedAt: true, edited: true, status: true, folderId: true },
  })).map(row => [row.driveId, row]));

  const create: Prisma.DriveFileCreateManyInput[] = [];
  const update: Prisma.PrismaPromise<unknown>[] = [];
  for (const file of unique) {
    const path = file.path.join(' / ').slice(0, 4000);
    const facts = {
      name: file.name, mimeType: file.mimeType.slice(0, 160), path, isPublic: file.isPublic,
      sizeBytes: file.size === null ? null : BigInt(file.size),
      driveCreatedAt: asDate(file.created), driveModifiedAt: asDate(file.modified),
    };
    const old = existing.get(file.id);
    const labels = () => {
      const c = classifyFile([folder.name, ...file.path], file.name, file.mimeType);
      return {
        title: titleOf(file.name), campus: c.campus, branches: c.branches, semester: c.semester, subject: c.subject?.slice(0, 120) ?? null,
        code: c.code, kind: c.kind, exam: c.exam, year: c.year, ready: c.complete && folder.autoPublish,
      };
    };
    if (!old) {
      const { ready, ...rest } = labels();
      create.push({ folderId: folder.id, driveId: file.id, ...facts, ...rest, status: ready ? 'PUBLISHED' : 'REVIEW', seenAt });
      continue;
    }
    const moved = old.name !== facts.name || old.path !== path;
    const changed = moved || old.folderId !== folder.id || old.mimeType !== facts.mimeType || old.isPublic !== facts.isPublic || old.sizeBytes !== facts.sizeBytes || old.driveModifiedAt?.getTime() !== facts.driveModifiedAt?.getTime();
    if (!changed) continue;
    const relabel = moved && !old.edited ? labels() : null;
    const { ready, ...rest } = relabel ?? { ready: false };
    update.push(prisma.driveFile.update({
      where: { id: old.id },
      // A file an admin hid stays hidden however it is renamed.
      data: { ...facts, folderId: folder.id, ...rest, ...(relabel && old.status !== 'HIDDEN' ? { status: ready ? 'PUBLISHED' : 'REVIEW' } : {}) },
    }));
  }
  if (create.length) await prisma.driveFile.createMany({ data: create, skipDuplicates: true });
  for (let i = 0; i < update.length; i += 50) await prisma.$transaction(update.slice(i, i + 50));
  await prisma.driveFile.updateMany({ where: { driveId: { in: unique.map(file => file.id) } }, data: { seenAt, missingAt: null } });
}

export type SyncOutcome = { state: 'done' | 'partial' | 'busy' | 'failed'; files: number; error?: string };

/** Reads one folder from Drive for up to `budgetMs`, continuing an unfinished run. Only one sync per folder at a time. */
export async function syncDriveFolder(folderId: string, budgetMs = 40_000): Promise<SyncOutcome> {
  const now = new Date();
  const claimed = await prisma.driveFolder.updateMany({
    where: { id: folderId, OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] },
    data: { leaseUntil: new Date(now.getTime() + LEASE_MS) },
  });
  if (!claimed.count) return { state: 'busy', files: 0 };
  let files = 0;
  try {
    const folder = await prisma.driveFolder.findUniqueOrThrow({ where: { id: folderId } });
    const token = await driveToken(folder.accountId);
    const resuming = folder.cursor !== null && folder.runStartedAt !== null;
    const runStartedAt = resuming ? folder.runStartedAt! : now;
    // Also proves the folder is still shared with us, so losing access is never read as "everything was deleted".
    const root = await getEntry(token, folder.driveId);
    if (!root?.folder) throw new DriveError('DRIVE_NOT_FOUND', 404);
    if (!resuming || root.name !== folder.name) await prisma.driveFolder.update({ where: { id: folderId }, data: { name: root.name, runStartedAt } });
    const current = { id: folder.id, name: root.name, autoPublish: folder.autoPublish };

    const result = await crawl(resuming ? (folder.cursor as unknown as CrawlCursor) : startCursor(folder.driveId), {
      deadline: now.getTime() + budgetMs,
      list: async (id, pageToken) => {
        try {
          return await listFolder(await driveToken(folder.accountId), id, { pageToken });
        } catch (error) {
          // A subfolder removed while we were reading: skip it.
          if (id !== folder.driveId && error instanceof DriveError && error.code === 'DRIVE_NOT_FOUND') return { entries: [], next: null };
          throw error;
        }
      },
      save: batch => saveFiles(current, batch, runStartedAt),
      checkpoint: async cursor => {
        files = cursor.files;
        await prisma.driveFolder.update({ where: { id: folderId }, data: { cursor: cursor as unknown as Prisma.InputJsonValue, leaseUntil: new Date(Date.now() + LEASE_MS) } });
      },
    });
    if (!result.done) {
      await prisma.driveFolder.update({ where: { id: folderId }, data: { leaseUntil: null, lastError: null } });
      return { state: 'partial', files };
    }
    await prisma.$transaction([
      prisma.driveFile.updateMany({ where: { folderId, missingAt: null, seenAt: { lt: runStartedAt } }, data: { missingAt: new Date() } }),
      prisma.driveFolder.update({ where: { id: folderId }, data: { cursor: Prisma.DbNull, runStartedAt: null, leaseUntil: null, lastSyncAt: new Date(), lastError: null } }),
    ]);
    return { state: 'done', files };
  } catch (error) {
    const code = error instanceof DriveError ? error.code : 'SYNC_FAILED';
    // An unreadable position would fail forever, so the next run starts over.
    await prisma.driveFolder.updateMany({ where: { id: folderId }, data: { leaseUntil: null, lastError: code, lastSyncAt: new Date(), ...(code === 'DRIVE_UNAVAILABLE' || code === 'DRIVE_BUSY' ? {} : { cursor: Prisma.DbNull, runStartedAt: null }) } }).catch(() => undefined);
    return { state: 'failed', files, error: code };
  } finally {
    clearVaultIndex();
  }
}

/**
 * Keeps folders fresh without a separate scheduler: called after a vault
 * page has been answered, it continues or refreshes one folder that is due.
 */
export async function refreshStaleFolder() {
  if (!driveConfig()) return;
  const now = Date.now();
  const due = await prisma.driveFolder.findFirst({
    where: {
      account: { status: 'ACTIVE' },
      AND: [
        { OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date(now) } }] },
        { OR: [{ lastSyncAt: null }, { lastSyncAt: { lt: new Date(now - STALE_MS) } }, { runStartedAt: { not: null }, lastError: null }] },
      ],
    },
    orderBy: { lastSyncAt: { sort: 'asc', nulls: 'first' } },
    select: { id: true },
  });
  if (due) await syncDriveFolder(due.id);
}
