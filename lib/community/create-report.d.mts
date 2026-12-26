export function createCommunityReportWithinLimit(
  tx: import('@prisma/client').Prisma.TransactionClient,
  input: { reporterId: string; targetType: 'DISCUSSION' | 'REPLY'; targetId: string; reason: string; max?: number; windowMinutes?: number; now?: Date },
): Promise<{ kind: 'missing' | 'duplicate' | 'limited' } | { kind: 'created'; report: { id: string } }>;
