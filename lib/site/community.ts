export const CATEGORY_LABEL = { QUESTION: 'Question', DISCUSSION: 'Discussion', PROJECT: 'Project', RESOURCE: 'Resource', CAMPUS: 'Campus life' } as const;
export type CommunityCategory = keyof typeof CATEGORY_LABEL;
