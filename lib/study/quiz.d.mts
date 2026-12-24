export type QuizQuestion = { id: string; kind: 'define' | 'blank' | 'ai'; prompt: string; options: string[]; answer: number; why: string };
export declare const MAX_NOTES: number;
export declare function sentencesOf(text: string): string[];
export declare function definitions(sentences: string[]): Array<{ term: string; definition: string }>;
export declare function keyTerms(sentences: string[]): string[];
export declare function makeQuiz(text: string, count?: number): QuizQuestion[];
export declare function asFlashcard(question: QuizQuestion): { front: string; back: string };
