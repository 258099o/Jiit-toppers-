export function flattenReplies<T extends { id: string; parentId: string | null }>(replies: T[]): { reply: T; depth: number }[];
