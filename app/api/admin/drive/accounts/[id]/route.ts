import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore } from '@/lib/http/api';
import { audit } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { disconnectDrive } from '@/lib/server/vault-drive';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Disconnects an account. Its files leave the vault; nothing in Drive changes. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { mutate: true, role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  try {
    if (!(await disconnectDrive(id))) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    await audit(auth.user.id, 'DRIVE_DISCONNECTED', 'DriveAccount', id);
    return jsonNoStore({ disconnected: true });
  } catch {
    return databaseUnavailable();
  }
}
