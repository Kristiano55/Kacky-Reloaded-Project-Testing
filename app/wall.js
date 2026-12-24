// The wall: all 525 maps as tiles, one row of 75 per edition. A tile lights up when its map has a TAS.
import { esc, fmt } from './format.js';
import { EDITIONS } from './model.js';
import { store, picture, firstTas, reduced, finePointer } from './store.js';
import { ed, saved } from './parts.js';

const DAY = 86400;
const day = (t) => new Date(t * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** lit(m): whether the tile is on (default: the map has a TAS). */
export function wallHtml(lit = (m) => !!m.best, label = 'Map wall') {
  return `<div class="wall" role="group" aria-label="${esc(label)}. Use the arrow keys to move between maps.">${EDITIONS.map((e) => {
    const ms = store.maps.filter((m) => m.ed === e);
    return `<div class="wall-r" style="--c:var(--ed${e})"><a class="wall-l" href="#/maps?ed=${e}">KR${e}<span class="sr">, see its maps</span></a>
      <div class="tiles">${ms.map((m) => `<a href="#/map/${m.id}" data-id="${m.id}" tabindex="-1" class="${lit(m) ? 'on' : ''}" aria-label="Map ${m.id}, ${m.best ? `TAS ${fmt(m.best.t)}` : 'no TAS'}"></a>`).join('')}</div>
      <span class="wall-n">${ms.filter(lit).length}</span></div>`;
  }).join('')}</div>`;
}

export const peekHtml = (m) => `<img src="${picture(m)}" alt="" width="600" height="315"><div>
  <p class="peek-h"><b>Map ${m.id}</b>${ed(m)}</p>
  <dl><dt>Human</dt><dd>${fmt(m.wr?.t)}<small>${esc(m.wr?.by ?? '')}</small></dd><dt>TAS</dt><dd class="tas">${m.best ? `${fmt(m.best.t)}<small>${esc(m.best.by)}</small>` : 'None yet'}</dd></dl>
  <p class="peek-f">${m.gap == null ? `Built by ${esc(m.author)}` : saved(m)}</p><a class="btn" href="#/map/${m.id}">Open map ${m.id}</a></div>`;

/** Hover, tap and arrow keys pick a tile; `peek` (optional) shows the picked map. */
export function startWall(wall, peek, first) {
  const tiles = [...wall.querySelectorAll('.tiles a')], touch = !finePointer.matches;
  let cur = null;
  const pick = (a) => {
    if (!a || a === cur) return;
    cur?.classList.remove('cur'); if (cur) cur.tabIndex = -1;
    cur = a; a.classList.add('cur'); a.tabIndex = 0;
    if (peek) peek.innerHTML = peekHtml(store.byId.get(+a.dataset.id));
  };
  pick(tiles.find((a) => +a.dataset.id === first) ?? tiles[0]);
  wall.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') pick(e.target.closest('.tiles a')); });
  wall.addEventListener('focusin', (e) => pick(e.target.closest('.tiles a')));
  // a finger can't hover: tapping a tile picks it, the button in the panel opens it
  if (touch && peek) wall.addEventListener('click', (e) => { const a = e.target.closest('.tiles a'); if (a) { e.preventDefault(); e.stopPropagation(); pick(a); } });
  wall.addEventListener('keydown', (e) => {
    const i = tiles.indexOf(cur), cols = window.getComputedStyle(cur.parentElement).gridTemplateColumns.split(' ').length;
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - cols, ArrowDown: i + cols }[e.key];
    if (to == null || !e.target.closest('.tiles a')) return;
    e.preventDefault(); tiles[to]?.focus();
  });
}

export const timeHtml = () => `<div class="time"><button class="btn" data-time="play">Replay</button><input type="range" aria-label="Date" step="1"><output></output></div>`;

/** The date slider: the wall as it stood on that day. */
export function startTime(box, wall) {
  const range = box.querySelector('input'), out = box.querySelector('output'), btn = box.querySelector('button');
  const at = new Map(store.maps.filter((m) => m.best).map((m) => [m.id, firstTas(m)]));
  const from = Math.min(...[...at.values()].filter(Boolean)) - DAY, to = Math.max(...at.values()) + DAY;
  const rows = [...wall.querySelectorAll('.wall-r')].map((r) => ({ n: r.querySelector('.wall-n'), tiles: [...r.querySelectorAll('.tiles a')] }));
  range.min = 0; range.max = Math.ceil((to - from) / DAY); range.value = range.max;
  const show = (d) => {
    const t = d >= +range.max ? to : from + d * DAY;
    let all = 0;
    for (const { n, tiles } of rows) {
      let c = 0;
      for (const a of tiles) { const on = at.has(+a.dataset.id) && at.get(+a.dataset.id) <= t; a.classList.toggle('on', on); c += on; }
      n.textContent = c; all += c;
    }
    out.textContent = `${day(Math.min(t, to - DAY))}: ${all} maps`;
    range.setAttribute('aria-valuetext', out.textContent);
  };
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const play = () => {
    stop();
    const t0 = performance.now(), ms = 2600, max = +range.max;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ms); // time runs evenly; most TASes are recent, so the wall fills late and fast
      range.value = Math.round(p * max); show(+range.value);
      raf = p < 1 ? requestAnimationFrame(step) : 0;
    };
    raf = requestAnimationFrame(step);
  };
  range.addEventListener('input', () => { stop(); show(+range.value); });
  btn.addEventListener('click', play);
  show(+range.max);
  if (!reduced.matches) play();
  return stop;
}
