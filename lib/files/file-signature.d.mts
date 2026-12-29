export declare const SIGNATURE_BYTES: number;
export declare function readStart(response: Response): Promise<Uint8Array>;
export declare function startsLikeType(bytes: Uint8Array, mime: string): boolean;
