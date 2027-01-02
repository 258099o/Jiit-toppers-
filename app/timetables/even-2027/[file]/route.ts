import { masterPdfFilename } from '@/lib/timetable/master-filename';
import schedules from '@/lib/timetable/master-schedules.json';
import pdfs from '@/lib/timetable/master-pdf-pages.json';

export const runtime = 'nodejs';

export async function GET(_request: Request, {params}: {params: Promise<{file:string}>}) {
  const {file} = await params;
  const match = /^(\d{1,3})\.(json|pdf)$/.exec(file);
  if (!match) return new Response('Not found', {status:404});
  const page = match[1] as keyof typeof schedules;
  if (!Object.hasOwn(schedules,page)) return new Response('Not found',{status:404});
  const headers = {'Cache-Control':'public, max-age=3600, stale-while-revalidate=86400'};
  if(match[2]==='json') return Response.json(schedules[page],{headers});
  return new Response(new Uint8Array(Buffer.from(pdfs[page],'base64')), {headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':`inline; filename="${masterPdfFilename(schedules[page])}"`}});
}
