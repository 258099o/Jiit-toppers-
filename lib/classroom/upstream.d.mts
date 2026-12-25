export function readGoogleToken(response: Response): Promise<{ access_token: string; refresh_token?: string; expires_in: number } | null>;
export function readClassroomResponse<T>(response: Response, optionalStatuses?: number[]): Promise<T | null>;
