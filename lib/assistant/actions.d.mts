export declare function parseDue(words: string, today: string): string | null;
export type TopperAction =
  | { kind: 'task'; title: string; dueDate: string | null }
  | { kind: 'plan' }
  | { kind: 'target'; value: number }
  | { kind: 'open'; href: string; label: string };
export declare function parseAction(prompt: string, today: string, pages?: Array<{ href: string; label: string; keywords?: string }>): TopperAction | null;
