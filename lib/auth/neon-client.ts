'use client';

import { createAuthClient } from '@neon/auth/next';

type NeonClient = ReturnType<typeof createAuthClient>;
let client: NeonClient | null = null;

/** Browser client for Neon Auth; talks to our same-origin /api/auth proxy. */
export function neonAuthClient(): NeonClient {
  client ??= createAuthClient();
  return client;
}
