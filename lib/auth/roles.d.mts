export type Role = 'STUDENT' | 'CONTRIBUTOR' | 'MODERATOR' | 'ADMIN';
export declare const ROLES: readonly ['STUDENT', 'CONTRIBUTOR', 'MODERATOR', 'ADMIN'];
export declare const ROLE_INFO: Record<Role, { label: string; can: string }>;
export declare function atLeast(role: string, least: Role): boolean;
export declare function roleChangeProblem(actor: { id: string; role: string }, target: { id: string }, role: string): 'FORBIDDEN' | 'INVALID_ROLE' | 'OWN_ROLE' | null;
