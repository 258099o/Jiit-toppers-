import type { PrismaClient } from '@prisma/client';

export declare function eraseAccount(prisma: PrismaClient, userId: string): Promise<void>;
