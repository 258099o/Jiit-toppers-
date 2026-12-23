export type RealQuestion = { id: string; number: number; text: string };
export declare const MAX_QUESTIONS: number;
export declare function extractQuestions(text: string, source?: string): RealQuestion[];
export declare function looksLikePractice(title: string): boolean;
export declare function sameSubject(a: string, b: string): boolean;
