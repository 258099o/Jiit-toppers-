/**
 * Where Android's share sheet sends a portal page. The installed app's service
 * worker (public/sw.js) answers before the request leaves the device. If it is
 * not running yet, this only asks the student to share again: what was shared
 * is not read, logged or kept here.
 */
export function POST() {
  return new Response(null, { status: 303, headers: { Location: '/portal?shared=missed', 'Cache-Control': 'no-store' } });
}

export function GET() {
  return new Response(null, { status: 303, headers: { Location: '/portal' } });
}
