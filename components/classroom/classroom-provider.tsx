'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createClassroomResource, type ClassroomAvailability } from '@/lib/classroom/client-resource.mjs';

type Resource = ReturnType<typeof createClassroomResource>;
const ClassroomContext = createContext<Resource | null>(null);

/** Keyed by the server layout's authenticated user and availability. */
export function ClassroomProvider({ availability, children }: { availability: ClassroomAvailability; children: ReactNode }) {
  const [resource] = useState(() => createClassroomResource(availability));
  return <ClassroomContext.Provider value={resource}>{children}</ClassroomContext.Provider>;
}

export function useClassroomData(enabled = true) {
  const router = useRouter();
  const resource = useContext(ClassroomContext);
  if (!resource) throw new Error('ClassroomProvider is missing');
  const data = useSyncExternalStore(resource.subscribe, resource.getSnapshot, resource.getServerSnapshot);
  useEffect(() => {
    if (enabled) void resource.load();
  }, [resource, enabled]);
  const retry = () => {
    // If the layout couldn't authenticate, re-check the server-side viewer first.
    if (resource.getServerSnapshot().status === 'error') router.refresh();
    else void resource.load(true);
  };
  return { data, refresh: resource.load, retry, disconnect: resource.disconnect };
}
