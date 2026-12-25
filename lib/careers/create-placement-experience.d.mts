type ExperienceData = {
  title: string;
  role?: string | null;
  year?: number | null;
  outcome?: string | null;
  content: string;
};

type Tx = {
  $queryRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
  placementExperience: {
    count(args: unknown): Promise<number>;
    create(args: unknown): Promise<{ id: string }>;
  };
  company: {
    findFirst(args: unknown): Promise<{ id: string } | null>;
    create(args: unknown): Promise<{ id: string }>;
  };
};

export function createPlacementExperience(
  tx: Tx,
  input: { authorId: string; company: string; experience: ExperienceData; now?: Date; maxPerHour?: number },
): Promise<{ kind: 'limited' } | { kind: 'created'; experience: { id: string } }>;
