/**
 * Packs the Connect add-on (extension/) into the zip the site offers and the
 * add-on stores accept.
 *   node scripts/build-connect.mjs
 * With --site and --out it writes an unpacked copy for another address
 * instead, which the browser tests use.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ZIP_PATH = join(root, 'public/downloads/jiit-toppers-connect.zip');
const LIVE_SITE = 'https://jiit-toppers.vercel.app';
const FILES = ['manifest.json', 'background.js', 'portal.js', 'site.js', 'icons/16.png', 'icons/48.png', 'icons/128.png'];

/** Every file of the add-on, pointed at `site`. */
export function addonFiles(site = LIVE_SITE) {
  return FILES.map(name => {
    const raw = readFileSync(join(root, 'extension', name));
    if (name.endsWith('.png')) return { name, data: raw };
    let text = raw.toString('utf8').replaceAll('\r\n', '\n');
    if (site !== LIVE_SITE) {
      // Match patterns take no port in Firefox, and one without a port covers them all.
      const pattern = `${new URL(site).protocol}//${new URL(site).hostname}/*`;
      text = text.replaceAll(`${LIVE_SITE}/*`, pattern).replaceAll(LIVE_SITE, site);
    }
    return { name, data: Buffer.from(text) };
  });
}

/** Writes an unpacked copy a browser can load. */
export function writeAddon(folder, site) {
  for (const { name, data } of addonFiles(site)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), data);
  }
}

/** A plain zip with fixed dates (1 January 1980), so it only changes when the add-on does. */
export function zip(files) {
  const bodies = [];
  const index = [];
  let offset = 0;
  for (const { name, data } of files) {
    const packed = deflateRawSync(data, { level: 9 });
    const path = Buffer.from(name);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(8, 4);
    common.writeUInt16LE(0x21, 8);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(packed.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(path.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), common, path, packed]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, tail, path]));
    bodies.push(local);
    offset += local.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...bodies, directory, end]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const option = name => process.argv[process.argv.indexOf(`--${name}`) + 1];
  if (process.argv.includes('--out')) writeAddon(option('out'), process.argv.includes('--site') ? option('site') : undefined);
  else writeFileSync(ZIP_PATH, zip(addonFiles()));
}
