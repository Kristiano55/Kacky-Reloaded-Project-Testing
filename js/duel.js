// The duel: a map's human record, with the TAS hidden underneath. Two faces share one layout;
// the TAS face is clipped to a liquid blob that follows the pointer (or wanders by itself).
import { esc, fmt } from './format.js';
import { store, thumb, reduced } from './store.js';
import { trace } from './trace.js';

/** Numeral width follows the time: the TAS is set as much tighter as it is faster. */
export const tightness = (m) => (m.best && m.wr ? Math.round(Math.min(150, Math.max(50, 150 * (m.best.t / m.wr.t)))) : 100);

const face = (m, tas, title) => {
  const run = tas ? m.best : m.wr, t = run ? fmt(run.t) : tas ? 'No TAS' : 'No WR';
  return `<div class="face ${tas ? 'tas' : 'human'}" ${tas ? 'aria-hidden="true"' : ''}>
    <i class="contours"></i>
    ${tas || !title.h1 ? `<p class="duel-title">${title.html}</p>` : `<h1 class="duel-title">${title.html}</h1>`}
    <div class="strip" style="background-image:url(${thumb(m)})"></div>
    <p class="time" style="--n:${Math.max(t.length, 6)};--w:${tas ? tightness(m) : 150}">${t}</p>
    <p class="who">${tas ? 'Tool-assisted' : 'Human world record'}<b>${run ? esc(run.by) : tas ? 'Be the first' : ''}</b></p>
  </div>`;
};

/** title: { html, h1 }. `bar` is the row of links and buttons under the faces. */
export function duelHtml(m, title, bar) {
  const sum = `Map ${m.id}: human record ${m.wr ? `${fmt(m.wr.t)} by ${m.wr.by}` : 'none'}, best TAS ${m.best ? `${fmt(m.best.t)} by ${m.best.by}` : 'none yet'}.`;
  return `<section class="duel" data-id="${m.id}" aria-label="Human record against TAS">
    <p class="sr">${esc(sum)}</p>
    <div class="faces">${face(m, false, title)}${face(m, true, title)}</div>
    <div class="duel-bar">${bar}${m.best ? '<button class="pill lime" data-act="full" aria-pressed="false">Show the TAS</button>' : '<a class="pill lime" href="https://tmtas.exchange/upload" target="_blank" rel="noopener">Upload a TAS</a>'}</div>
  </section>`;
}

const N = 11;
/** Path of a liquid trail through pts [{x,y,r}], head first. Every part winds the same way, so overlaps stay filled. */
function blobPath(pts, t) {
  let d = '';
  const h = pts[0], K = 12, ring = [];
  for (let i = 0; i < K; i++) {
    const a = (i / K) * Math.PI * 2;
    const r = h.r * (1 + 0.07 * Math.sin(a * 2 + t * 1.3) + 0.05 * Math.sin(a * 3 - t * 1.9));
    ring.push([h.x + Math.cos(a) * r, h.y + Math.sin(a) * r]);
  }
  const f = (n) => n.toFixed(1), at = (i) => ring[(i + K) % K];
  d += `M${f(ring[0][0])} ${f(ring[0][1])}`;
  for (let i = 0; i < K; i++) { // closed Catmull-Rom curve
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  d += 'Z';
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b.r < 1) break;
    d += `M${f(b.x + b.r)} ${f(b.y)}a${f(b.r)} ${f(b.r)} 0 0 1 ${f(-2 * b.r)} 0a${f(b.r)} ${f(b.r)} 0 0 1 ${f(2 * b.r)} 0Z`;
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    if (l < 1) continue;
    const nx = -dy / l, ny = dx / l;
    d += `M${f(a.x - nx * a.r)} ${f(a.y - ny * a.r)}L${f(b.x - nx * b.r)} ${f(b.y - ny * b.r)}L${f(b.x + nx * b.r)} ${f(b.y + ny * b.r)}L${f(a.x + nx * a.r)} ${f(a.y + ny * a.r)}Z`;
  }
  return d;
}

/** Starts the reveal on a drawn duel; returns a function that stops it. */
export function startDuel(el) {
  const m = store.byId.get(+el.dataset.id), box = el.querySelector('.faces'), tas = el.querySelector('.tas');
  const btn = el.querySelector('[data-act="full"]'), stop = new window.AbortController(), { signal } = stop;
  let full = false, raf = 0, seen = true, grow = 0, pointer = null, lastMove = -1e9;
  if (m.best) trace(m.best.id).then((svg) => { if (svg && !signal.aborted) tas.querySelector('.strip').insertAdjacentHTML('beforeend', svg); });

  let w = box.clientWidth, h = box.clientHeight;
  const size = new window.ResizeObserver(() => { w = box.clientWidth; h = box.clientHeight; if (reduced.matches) still(); });
  size.observe(box);
  const pts = Array.from({ length: N }, () => ({ x: w * 0.7, y: h * 0.5, r: 0 }));

  const still = () => { tas.style.clipPath = full ? 'none' : 'inset(0 0 0 50%)'; };
  const frame = (ms) => {
    raf = 0;
    if (!seen || signal.aborted) return;
    const t = ms / 1000, base = Math.min(w * 0.24, h * 0.24, 210);
    // nobody pointing: wander along the numerals
    const idle = !pointer || ms - lastMove > 2500;
    const tx = idle ? w * (0.48 + 0.34 * Math.sin(t * 0.45)) : pointer.x, ty = idle ? h * (0.6 + 0.17 * Math.sin(t * 0.8 + 1)) : pointer.y;
    grow += ((full ? Math.hypot(w, h) * 1.1 : base) - grow) * (full ? 0.07 : 0.1);
    pts[0].x += (tx - pts[0].x) * (idle ? 0.03 : 0.2); pts[0].y += (ty - pts[0].y) * (idle ? 0.03 : 0.2);
    pts.forEach((p, i) => {
      if (i) { p.x += (pts[i - 1].x - p.x) * 0.34; p.y += (pts[i - 1].y - p.y) * 0.34; }
      p.r = grow * (i ? 0.88 : 1) * (1 - i / N) ** 0.8; // the tail stays inside the wobbling head
    });
    tas.style.clipPath = `path('${blobPath(pts, t)}')`;
    raf = requestAnimationFrame(frame);
  };
  const go = () => { if (reduced.matches) still(); else if (!raf && seen) raf = requestAnimationFrame(frame); };

  const move = (e) => { const b = box.getBoundingClientRect(); pointer = { x: e.clientX - b.left, y: e.clientY - b.top }; lastMove = performance.now(); };
  box.addEventListener('pointermove', move, { signal });
  box.addEventListener('pointerdown', move, { signal });
  btn?.addEventListener('click', () => {
    full = !full;
    btn.setAttribute('aria-pressed', full); btn.textContent = full ? 'Show the human' : 'Show the TAS';
    if (reduced.matches) still();
  }, { signal });
  reduced.addEventListener('change', go, { signal });
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; go(); });
  io.observe(el);
  go();
  return () => { stop.abort(); cancelAnimationFrame(raf); io.disconnect(); size.disconnect(); };
}
