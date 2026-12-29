export type Shape = { position: ArrayLike<number>; normal: ArrayLike<number>; index: ArrayLike<number> | null; matrix: ArrayLike<number> };
export declare function mergeShapes(parts: Shape[]): { position: Float32Array; normal: Float32Array; index: Uint16Array | Uint32Array };
