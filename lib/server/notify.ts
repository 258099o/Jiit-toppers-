import 'server-only';

import type { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

type NotifyInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  href?: string | null;
};

const preferenceFor: Partial<Record<NotificationType, 'notifyReplies' | 'notifyModeration' | 'notifyAnnouncements'>> = {
  REPLY: 'notifyReplies',
  ACCEPTED_ANSWER: 'notifyReplies',
  MODERATION: 'notifyModeration',
  ANNOUNCEMENT: 'notifyAnnouncements',
};

/**
 * Creates an in-app notification unless the recipient has opted out of that
 * category. Failures never break the action that triggered them.
 */
export async function notify(input: NotifyInput, tx: Prisma.TransactionClient | typeof prisma = prisma) {
  try {
    const key = preferenceFor[input.type];
    if (key) {
      const pref = await tx.userPreference.findUnique({ where: { userId: input.userId }, select: { [key]: true } as Record<string, true> });
      if (pref && (pref as Record<string, boolean>)[key] === false) return;
    }
    // createMany does not read the row back: the site may send a notice, not read someone else's.
    await tx.notification.createMany({
      data: [{
        userId: input.userId,
        type: input.type,
        title: input.title.slice(0, 160),
        body: input.body?.slice(0, 280) ?? null,
        href: input.href ?? null,
      }],
    });
  } catch {
    // Notifications are best-effort.
  }
}

export async function audit(actorId: string | null, action: string, entityType: string, entityId: string, metadata?: Prisma.InputJsonValue) {
  try {
    await prisma.auditEvent.create({ data: { actorId, action, entityType, entityId, metadata } });
  } catch {
    // Audit logging must not block the user action; failures surface in DB logs.
  }
}
