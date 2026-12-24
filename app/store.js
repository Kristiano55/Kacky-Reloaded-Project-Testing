// Loads the data snapshot and holds what every page reads.
import { buildMaps, allVideos } from './model.js';

export const store = { maps: [], videos: [], dates: {}, byId: new Map(), updated: null };
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

export async function load() {
  const r = await fetch('data/site.json');
  if (!r.ok) throw new Error(`site.json: ${r.status}`);
  const d = await r.json();
  store.maps = buildMaps(d);
  store.byId = new Map(store.maps.map((m) => [m.id, m]));
  store.videos = allVideos(store.maps, d.videos);
  store.dates = d.dates ?? {};
  store.updated = d.updated?.at ?? null;
}
export const thumb = (m) => `thumbs/${m.id}.webp`;
export const picture = (m) => `og/${m.id}.jpg`;
/** Upload time of the map's best TAS (unix seconds, 0 = unknown). */
export const tasDate = (m) => (m.best ? store.dates[m.best.id] ?? 0 : 0);
/** When the map got its first TAS (unix seconds). */
export const firstTas = (m) => Math.min(...m.runs.map((r) => store.dates[r.id] ?? 0));
