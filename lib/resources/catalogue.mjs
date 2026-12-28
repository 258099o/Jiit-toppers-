export const CATALOGUE_URL = 'https://raw.githubusercontent.com/Jiit-toppers/study-vault/main/catalog/resources.json';
const categories = new Set(['NOTE','PYQ','ASSIGNMENT','LAB','TUTORIAL','BOOK','CHEAT_SHEET','OTHER']);
export function parseCatalogue(value) {
  if (value?.schemaVersion !== 1 || !Array.isArray(value.resources) || value.resources.length > 10000) throw new Error('Invalid catalogue');
  const ids = new Set();
  return value.resources.map(r => {
    const valid = (v,n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
    if (!r || !valid(r.id,100) || !/^[a-zA-Z0-9_-]+$/.test(r.id) || ids.has(r.id) || !valid(r.title,180) || !valid(r.subject,100) || !valid(r.uploaderName,120) || !Number.isInteger(r.semester) || r.semester < 1 || r.semester > 8 || !categories.has(r.category) || !valid(r.driveUrl,2048)) throw new Error('Invalid resource');
    const url = new URL(r.driveUrl);
    if (url.protocol !== 'https:' || !['drive.google.com','docs.google.com'].includes(url.hostname) || url.username || url.password || url.port) throw new Error('Invalid Drive URL');
    ids.add(r.id);
    return {id:r.id,title:r.title,subject:r.subject,semester:r.semester,category:r.category,driveUrl:r.driveUrl,uploaderName:r.uploaderName};
  });
}
export async function loadCatalogue(fetcher = fetch) {
  const response = await fetcher(CATALOGUE_URL, {next:{revalidate:300},signal:AbortSignal.timeout(8000),redirect:'error'});
  if (!response.ok || !response.body) throw new Error('Catalogue unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, body = '';
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8_000_000) throw new Error('Catalogue too large');
      body += decoder.decode(value,{stream:true});
    }
    return parseCatalogue(JSON.parse(body + decoder.decode()));
  } finally { await reader.cancel().catch(()=>{}); }
}
