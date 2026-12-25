import type { resumeSelect } from '@/lib/server/selects';

type ResumeData = {
  title: string;
  url: string;
  isPrimary?: boolean;
  notes?: string | null;
};

export function createResumeVersion<T>(
  tx: {
    $queryRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
    resumeVersion: {
      count(args: unknown): Promise<number>;
      updateMany(args: unknown): Promise<unknown>;
      create(args: unknown): Promise<T>;
    };
  },
  input: { userId: string; data: ResumeData; select: typeof resumeSelect; maxResumes?: number },
): Promise<T | null>;
