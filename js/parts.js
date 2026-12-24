// Small pieces of HTML used on several pages.
import { esc, fmt, fmtGap } from './format.js';
import { embed, siteLabel } from './embed.js';
import { runnersOf } from './model.js';
import { store, thumb } from './store.js';
import { tightness } from './duel.js';

export const runner = (by) => runnersOf(by).map((n) => `<a href="#/runner/${encodeURIComponent(n)}">${esc(n)}</a>`).join(' and ');
export const num = (m) => `<span class="ed" style="--c:var(--ed${m.ed})">KR${m.ed}</span>`;
export const pct = (m) => Math.round(-m.gap / m.wr.t * 100);
export const saved = (m) => (m.gap == null ? '' : m.gap < 0 ? `${fmt(-m.gap)} faster` : `${fmtGap(m.gap)} behind`);

/** A map: number over its image, human and TAS times below. */
export const card = (m) => `<a class="card" href="#/map/${m.id}">
  <span class="card-img"><img src="${thumb(m)}" alt="" width="640" height="180" loading="lazy" decoding="async"></span>
  <span class="card-h"><b>${m.id}</b>${num(m)}${m.cut ? `<span class="cut">${esc(m.cut)}</span>` : ''}</span>
  <span class="row"><i>Human</i><b>${fmt(m.wr?.t)}</b><em>${esc(m.wr?.by ?? '')}</em></span>
  <span class="row t"><i>TAS</i>${m.best ? `<b>${fmt(m.best.t)}</b><em>${esc(m.best.by)}</em>` : '<em class="none">None yet</em>'}</span>
</a>`;

/** Two stacked prints of one map: grey human, colour TAS, uncovered from where the pointer enters. */
export const print = (m) => `<a class="print" href="#/map/${m.id}">
  <span class="print-f"><img src="${thumb(m)}" alt="" loading="lazy"><b style="--w:150">${fmt(m.wr.t)}</b></span>
  <span class="print-f over" aria-hidden="true"><img src="${thumb(m)}" alt="" loading="lazy"><b style="--w:${tightness(m)}">${fmt(m.best.t)}</b></span>
  <span class="print-c"><span>Map ${m.id}</span><span>${pct(m)}% faster by ${esc(m.best.by)}</span></span>
</a>`;

export function video(v) {
  const e = embed(v.url, location.hostname), m = store.byId.get(v.map);
  if (!e || !m) return '';
  return `<article class="vid"><button class="play" data-act="play" data-src="${esc(e.src)}" data-kind="${e.kind}" aria-label="Play map ${v.map}${v.runner ? ` by ${esc(v.runner)}` : ''} (${siteLabel(e.src)})">
    <img src="${esc(e.thumb ?? thumb(m))}" alt="" loading="lazy" data-fallback="${thumb(m)}"><span>Play</span></button>
    <p><a href="#/map/${v.map}">Map ${v.map}</a>${v.runner ? ` by ${runner(v.runner)}` : ''}${v.forTas ? `<b>${fmt(v.forTas * 1000)}</b>` : ''}</p></article>`;
}
