export type OfficialFaculty = {
  readonly name: string;
  readonly designation: string;
  readonly campus: '62' | '128' | null;
  readonly email: string;
  readonly photo: string;
  readonly bioUrl: string;
};

export declare function normaliseFacultyName(name: string | null | undefined): string;
export declare function shortDesignation(designation: string | null | undefined): string;
export declare function findOfficialFaculty(name: string | null | undefined): OfficialFaculty | null;
export declare function searchOfficialFaculty(query: string, limit?: number): OfficialFaculty[];
export declare function allOfficialFaculty(): readonly OfficialFaculty[];
