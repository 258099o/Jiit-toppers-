export type SignInAttempt = { state: string; nonce: string; verifier: string; next: string; at: number };
export declare const SIGN_IN_STATE_PREFIX: string;
export declare const SIGN_IN_MAX_AGE_S: number;
export declare function newAttempt(next: string): SignInAttempt;
export declare function isSignInState(state: string | null | undefined): boolean;
export declare function googleAuthUrl(input: { clientId: string; redirectUri: string; attempt: SignInAttempt }): URL;
export declare function isFreshAttempt(attempt: SignInAttempt | null, now?: number): attempt is SignInAttempt;
export declare function idTokenProblem(token: string, expected: { clientId: string; nonce: string; now?: number }): 'malformed' | 'issuer' | 'audience' | 'nonce' | 'expired' | 'unverified' | null;
export declare function isPasswordPath(segments: string[]): boolean;
