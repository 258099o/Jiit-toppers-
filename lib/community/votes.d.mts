export declare function replyVoteId(replyId: string): string;
export declare function replyIdOf(itemId: string): string | null;
export declare function orderReplies<T extends { id: string; createdAt: Date | string; helpful?: number }>(replies: T[], options?: { acceptedId?: string | null; byHelpful?: boolean }): T[];
export declare function excerpt(body: string | null | undefined, max?: number): string;
