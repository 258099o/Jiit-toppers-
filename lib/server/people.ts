import 'server-only';

import { prisma } from '@/lib/prisma';
import type { Role } from '@/lib/auth/roles.mjs';

export type PersonRow = { id: string; name: string | null; email: string; role: Role; shared: number };

/** For admins only: the rows include email addresses. */
export async function findPeople(q: string): Promise<PersonRow[]> {
  const rows = await prisma.user.findMany({
    where: q
      ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] }
      : { role: { not: 'STUDENT' } },
    orderBy: [{ role: 'desc' }, { name: 'asc' }],
    take: 30,
    select: { id: true, name: true, email: true, role: true, _count: { select: { resources: { where: { status: 'APPROVED' } } } } },
  });
  return rows.map(({ _count, ...row }) => ({ ...row, shared: _count.resources }));
}
