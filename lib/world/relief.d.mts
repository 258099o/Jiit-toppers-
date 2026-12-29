export declare const MAX_SLOPE: number;
export declare function slopesFrom(rgba: Uint8Array | Uint8ClampedArray, size: number, out?: Uint8Array): Uint8Array;
export declare function crowd(u: number): number;
export declare const LOCH: { x: number; z: number; rx: number; rz: number; level: number };
export declare function lochAt(x: number, z: number): number;
export declare function fineGround(x: number, z: number, y: number, hill: number): number;
