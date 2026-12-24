// Copies a fresh data snapshot from a checkout of the main repo: node scripts/sync.mjs ../Kacky-Reloaded-Project
import { readFile, writeFile, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const src = resolve(process.argv[2] ?? '../Kacky-Reloaded-Project');
const { siteData } = await import(pathToFileURL(`${src}/scripts/lib/site.mjs`));
const j = async (f) => JSON.parse(await readFile(`${src}/data/${f}.json`, 'utf8'));
const [maps, wr, tas, classify, videos, dates, updated] = await Promise.all(['maps', 'wr', 'tas', 'classify', 'videos', 'tas_dates', 'updated'].map(j));
await writeFile('data/site.json', JSON.stringify(siteData({ maps, wr, tas, classify, videos, dates, updated }, (id) => existsSync(`${src}/thumbs/${id}.webp`))));
await cp(`${src}/data/inputs`, 'data/inputs', { recursive: true });
await cp(`${src}/thumbs`, 'thumbs', { recursive: true });
for (const f of ['model', 'format', 'embed']) await cp(`${src}/js/${f}.js`, `app/${f}.js`);
console.log(`synced ${maps.length} maps`);
