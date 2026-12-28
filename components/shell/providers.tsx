'use client';

import { z } from 'zod';
import type { ReactNode } from 'react';
import { ConfirmProvider } from '@/components/ui/confirm';
import { MotionProvider } from '@/components/ui/motion';
import { ToastProvider } from '@/components/ui/toast';

// Avoid Zod's dynamic-code probe under the browser CSP.
if (typeof window !== 'undefined') z.config({ jitless: true });

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <ToastProvider>
        <ConfirmProvider>{children}</ConfirmProvider>
      </ToastProvider>
    </MotionProvider>
  );
}
