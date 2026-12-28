import { tokenExpiry } from './protocol.mjs';

/**
 * Bringing a JIIT portal session into JIIT Toppers.
 *
 * The JIIT student portal now signs students in with Google only, and Google
 * hands that sign-in to JIIT's own site alone. So the student signs in on the
 * official portal, then a bookmark they run there copies the resulting
 * session (kept by the portal in its sessionStorage) into a link to My JIIT.
 * The session travels in the URL fragment, which browsers never send to any
 * server, and is checked here before it is used.
 */

export const PORTAL_HOME_URL = 'https://webportal.jiit.ac.in:6011/studentportal/';
export const HANDOFF_PARAM = 'jiit';

const ID = /^[A-Za-z0-9._:@\-/ ]{1,64}$/;
const TOKEN = /^[A-Za-z0-9._-]{20,4000}$/;
const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

function fromBase64Url(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, ch => ch.charCodeAt(0)));
}

/** Reads `#jiit=…` from a location hash. Returns a PortalSession or null. */
export function parseHandoff(hash) {
  const match = String(hash ?? '').match(new RegExp(`(?:^#|&)${HANDOFF_PARAM}=([A-Za-z0-9_-]{20,12000})`));
  if (!match) return null;
  let data;
  try { data = JSON.parse(fromBase64Url(match[1])); } catch { return null; }
  if (!data || typeof data !== 'object' || data.v !== 1) return null;
  const token = text(data.token, 4000);
  const instituteId = text(data.instituteId, 64);
  const memberId = text(data.memberId, 64);
  const clientId = text(data.clientId, 64);
  const memberType = text(data.memberType, 8);
  if (!TOKEN.test(token) || ![instituteId, memberId, clientId].every(v => ID.test(v)) || !/^[A-Za-z]{1,8}$/.test(memberType)) return null;
  const expiry = tokenExpiry(token);
  return {
    token,
    expiresAt: expiry ? expiry.toISOString() : null,
    instituteId,
    instituteLabel: text(data.instituteLabel, 120),
    memberId,
    clientId,
    memberType,
    name: text(data.name, 120),
    enrollmentNo: text(data.enrollmentNo, 32).replace(/[^A-Za-z0-9]/g, ''),
    // Needed to ask the portal to extend the session, as its own pages do.
    username: text(data.username, 64),
    tokenDate: text(data.tokenDate, 120),
  };
}

/**
 * True when a session belongs to someone other than the student whose JIIT
 * data is already on this device. Unknown on either side counts as the same.
 */
export function isAnotherStudent(record, session) {
  const id = value => String(value ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const [saved, incoming] = [id(record?.enrollmentNo), id(session?.enrollmentNo)];
  return Boolean(saved && incoming && saved !== incoming);
}

/**
 * The bookmark the student runs on the official portal after signing in.
 * It only reads the portal's own session keys and opens My JIIT with them.
 */
export function bookmarkletFor(origin) {
  const target = JSON.stringify(`${origin}/portal#${HANDOFF_PARAM}=`);
  const script = `(function(){var s=sessionStorage,t=s.getItem('Token');if(location.hostname!=='webportal.jiit.ac.in'||!t){alert('Open the JIIT student portal, sign in with Google, then tap this bookmark again.');return;}var d={v:1,token:t,clientId:s.getItem('clientid'),memberId:s.getItem('userid')||s.getItem('memberid'),memberType:s.getItem('membertype'),name:s.getItem('name'),enrollmentNo:s.getItem('enrollmentno'),instituteId:s.getItem('instituteid'),instituteLabel:s.getItem('institutename'),username:s.getItem('Username'),tokenDate:s.getItem('tokendate')};var b=btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');var u=${target}+b;if(!window.open(u,'_blank'))location.href=u;})()`;
  return `javascript:${script}`;
}
