import type { ClassroomAnnouncement, ClassroomCourse, ClassroomWork } from '@/lib/server/classroom';

export type ClassroomAvailability = 'available' | 'signed-out' | 'unconfigured' | 'error';
export type ClassroomData =
  | { status: 'loading' | 'signed-out' | 'unconfigured' | 'disconnected' | 'expired' | 'error' }
  | { status: 'ok'; courses: ClassroomCourse[]; work: ClassroomWork[]; announcements: ClassroomAnnouncement[] };

export function createClassroomResource(
  availability: ClassroomAvailability,
  options?: { fetcher?: typeof fetch; now?: () => number; maxAge?: number },
): {
  getSnapshot(): ClassroomData;
  getServerSnapshot(): ClassroomData;
  subscribe(listener: () => void): () => void;
  load(force?: boolean): Promise<ClassroomData>;
  disconnect(): Promise<ClassroomData>;
};
