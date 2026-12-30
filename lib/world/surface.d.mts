import type { Weather } from './sky.mjs';
export type Look = {
  cover: number; density: number; sun: number; light: number; fog: number; tint: number[]; tintAmt: number; veil: number; mie: number;
  exposure: number; stars: number; shafts: number; rain: number; snow: number; wet: number; wind: number; warm: number; vivid: number;
};
export declare function lookFor(weather: Weather): Look;
export declare function mixLooks(from: Look, to: Look, t: number): Look;
export declare function shaftStrength(elevation: number): number;
export declare function horizonGlow(elevation: number): number;
export declare function softBlur(data: Uint8Array, size: number, radius: number): Uint8Array;
export declare function gradeFor(elevation: number, look: Look): { shadows: number[]; lights: number[]; vivid: number };
