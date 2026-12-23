'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DoorOpen } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useNow } from '@/components/timetable/use-timetable';
import { isoDay } from '@/lib/timetable/timetable.mjs';
import { DAY_END, DAY_START, roomsAt, type Campus, type RoomUse } from '@/lib/rooms/free-rooms.mjs';

const CAMPUS_KEY = 'jiit-toppers:rooms-campus:v1';
const isCampus = (v: unknown): v is Campus => v === '62' || v === '128';

/**
 * Your campus, picked once (shared with Free rooms), and how many classrooms
 * are free there right now, from timetables students have shared.
 */
export function CampusStrip() {
  const [campus, setCampus] = useLocalStorageState<Campus>(CAMPUS_KEY, '62', isCampus);
  const [rooms, setRooms] = useState<RoomUse[] | null>(null);
  const now = useNow();

  useEffect(() => {
    let live = true;
    fetch(`/api/rooms?campus=${campus}`).then(r => (r.ok ? r.json() : null)).then((body: { rooms?: RoomUse[] } | null) => { if (live) setRooms(body?.rooms ?? null); }).catch(() => { if (live) setRooms(null); });
    return () => { live = false; };
  }, [campus]);

  const minute = now ? now.getHours() * 60 + now.getMinutes() : null;
  const open = now && minute !== null && isoDay(now) !== 7 && minute >= DAY_START && minute < DAY_END;
  const free = open && rooms?.length ? roomsAt(rooms, isoDay(now), minute).filter(r => r.free).length : null;

  return (
    <div className="campus-strip">
      <div className="chip-group" role="group" aria-label="Your campus">
        {(['62', '128'] as const).map(c => (
          <button key={c} type="button" className={`chip${campus === c ? ' is-active' : ''}`} aria-pressed={campus === c} onClick={() => setCampus(c)}>Sector {c}</button>
        ))}
      </div>
      {free !== null && (
        <Link href="/rooms" className="small row" style={{ gap: 6 }}>
          <DoorOpen size={15} aria-hidden="true" /> {free} classroom{free === 1 ? '' : 's'} free right now
        </Link>
      )}
    </div>
  );
}
