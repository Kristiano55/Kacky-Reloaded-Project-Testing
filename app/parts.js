// Small pieces of HTML used on several pages.
import { esc, fmt, fmtGap } from './format.js';
import { embed, siteLabel } from './embed.js';
import { runnersOf } from './model.js';
import { store, thumb } from './store.js';

export const runner = (by) => runnersOf(by).map((n) => `<a href="#/runner/${encodeURIComponent(n)}">${esc(n)}</a>`).join(' and ');
export const ed = (m) => `<span class="ed" style="--c:var(--ed${m.ed})">KR${m.ed}</span>`;
export const share = (m) => (m.gap < 0 ? m.best.t / m.wr.t * 100 : 100);
export const saved = (m) => (m.gap == null ? '' : m.gap < 0 ? `${fmt(-m.gap)} faster` : `${fmt(m.gap)} slower`);

/** Human and TAS times as two bars; the TAS bar is as long as its share of the human time. */
export const bars = (m) => `<span class="bars">
  <span class="b-h" style="--p:100%"><i></i><b>${fmt(m.wr.t)}</b></span>
  <span class="b-t" style="--p:${share(m).toFixed(1)}%"><i></i><b>${fmt(m.best.t)}</b></span></span>`;

export const card = (m) => `<a class="card" href="#/map/${m.id}">
  <img src="${thumb(m)}" alt="" width="640" height="180" loading="lazy" decoding="async">
  <span class="card-h"><b>${m.id}</b>${ed(m)}${m.cut ? `<span>${esc(m.cut)}</span>` : ''}</span>
  <span class="line"><span>Human</span><b>${fmt(m.wr?.t)}</b><span>${esc(m.wr?.by ?? '')}</span></span>
  <span class="line tas"><span>TAS</span>${m.best ? `<b>${fmt(m.best.t)}</b><span>${esc(m.best.by)}</span>` : '<b class="none">None yet</b>'}</span></a>`;

export const runRow = ({ m, r, when }) => `<li><a href="#/map/${m.id}"><img src="${thumb(m)}" alt="" width="640" height="180" loading="lazy">
  <span class="rr-m"><b>${m.id}</b>${ed(m)}</span><span class="rr-by">${esc(r.by)}<small>${when}</small></span>
  <span class="rr-t"><b>${fmt(r.t)}</b><small>${m.wr ? fmtGap(r.t - m.wr.t) : ''}</small></span></a></li>`;

export function video(v) {
  const e = embed(v.url, location.hostname), m = store.byId.get(v.map);
  if (!e || !m) return '';
  return `<article class="vid"><button class="play" data-act="play" data-src="${esc(e.src)}" data-kind="${e.kind}" aria-label="Play map ${v.map}${v.runner ? ` by ${esc(v.runner)}` : ''} (${siteLabel(e.src)})">
    <img src="${esc(e.thumb ?? `og/${m.id}.jpg`)}" alt="" loading="lazy" data-fallback="og/${m.id}.jpg"><span>Play</span></button>
    <p><a href="#/map/${v.map}">Map ${v.map}</a>${v.runner ? `<span>${runner(v.runner)}</span>` : ''}${v.forTas ? `<b>${fmt(v.forTas * 1000)}</b>` : ''}</p></article>`;
}
