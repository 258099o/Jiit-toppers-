import { NextResponse, type NextRequest } from 'next/server';
import { ResourceStatus } from '@prisma/client';
import { z } from 'zod';
import { requireAppUser } from '@/lib/auth/current-user';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'ORIGIN_NOT_ALLOWED' }, { status: 403 });
  }
  const appUser = await requireAppUser();
  if (!appUser.ok) return NextResponse.json({ error: appUser.code }, { status: appUser.status });

  const bounded = await readJsonBounded(request, 4_096);
  if (!bounded.ok) {
    return NextResponse.json(
      { error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_REPORT_REASON' },
      { status: bounded.reason === 'TOO_LARGE' ? 413 : 400 }
    );
  }
  const parsed = z.object({ reason: z.string().trim().min(3).max(300) }).strict()
    .safeParse(bounded.value);
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_REPORT_REASON' }, { status: 400 });

  const { id } = await context.params;
  try {
    const resource = await prisma.resource.findUnique({ where: { id }, select: { status: true, uploaderId: true } });
    if (!resource || resource.status !== ResourceStatus.APPROVED) {
      return NextResponse.json({ error: 'RESOURCE_NOT_REPORTABLE' }, { status: 404 });
    }
    if (resource.uploaderId === appUser.user.id) {
      return NextResponse.json({ error: 'CANNOT_REPORT_OWN_RESOURCE' }, { status: 403 });
    }
    const existing = await prisma.resourceReport.findFirst({
      where: { resourceId: id, reporterId: appUser.user.id, resolvedAt: null },
      select: { id: true },
    });
    if (existing) return NextResponse.json({ error: 'ALREADY_REPORTED' }, { status: 409 });

    const report = await prisma.resourceReport.create({
      data: { resourceId: id, reporterId: appUser.user.id, reason: parsed.data.reason },
      select: { id: true, createdAt: true },
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'REPORT_FAILED' }, { status: 503 });
  }
}
