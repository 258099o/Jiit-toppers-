import { masterPdfFilename } from '@/lib/timetable/master-filename';
import { searchMasterSchedules, masterCampusRooms } from '@/lib/timetable/master-query.mjs';
import schedules from '@/lib/timetable/master-schedules.json';
import { masterAllSchedules } from '@/lib/timetable/master-data';
import pdfs from '@/lib/timetable/master-pdf-pages.json';

export const runtime = 'nodejs';

export async function GET(request: Request, {params}: {params: Promise<{file:string}>}) {
  const {file} = await params;
  if (file === 'search.json') return Response.json(searchMasterSchedules(masterAllSchedules, new URL(request.url).searchParams.get('q') ?? ''), {headers:{'Cache-Control':'public, max-age=300'}});
  if (file === 'rooms-62.json' || file === 'rooms-128.json') return Response.json(masterCampusRooms(masterAllSchedules, file.split('.')[0].slice(6)), {headers:{'Cache-Control':'public, max-age=3600'}});
  const match = /^(\d{1,3})\.(json|pdf)$/.exec(file);
  if (!match) return new Response('Not found', {status:404});
  const page = match[1] as keyof typeof schedules;
  if (!Object.hasOwn(schedules,page)) return new Response('Not found',{status:404});
  const headers = {'Cache-Control':'public, max-age=3600, stale-while-revalidate=86400'};
  if(match[2]==='json') return Response.json(schedules[page],{headers});
  return new Response(new Uint8Array(Buffer.from(pdfs[page],'base64')), {headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':`inline; filename="${masterPdfFilename(schedules[page])}"`}});
}
