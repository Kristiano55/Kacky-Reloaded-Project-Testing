// A run's real inputs (data/inputs/<id>.txt) as drawings: the steering line, plus gas and brake.
const cache = new Map();

/** Text → { end, steer: [[ms, -1..1]], gas: [[from, to]], brake: [[from, to]], lines } */
export function parseInputs(txt) {
  const steer = [[0, 0]], held = { accel: [], brake: [] }, open = {};
  let end = 0, lines = 0;
  for (const line of txt.split('\n')) {
    const [ms, k, v] = line.trim().split(/\s+/);
    const t = +ms;
    if (!k || !Number.isFinite(t)) continue;
    lines++; end = Math.max(end, t);
    if (k === 'steer') steer.push([t, v === 'left' ? -1 : v === 'right' ? 1 : Math.max(-1, Math.min(1, +v / 127 || 0))]);
    else if (held[k]) {
      if (+v && open[k] == null) open[k] = t;
      else if (!+v && open[k] != null) { held[k].push([open[k], t]); open[k] = null; }
    }
  }
  for (const k of ['accel', 'brake']) if (open[k] != null) held[k].push([open[k], end]);
  return { end, steer, gas: held.accel, brake: held.brake, lines };
}

export function inputs(id) {
  if (!cache.has(id)) {
    cache.set(id, fetch(`data/inputs/${id}.txt`).then((r) => (r.ok ? r.text() : null)).then((txt) => (txt ? { txt, ...parseInputs(txt) } : null)).catch(() => { cache.delete(id); return null; }));
  }
  return cache.get(id);
}

export function steerPath(p, W, H, total = p.end) {
  const x = (t) => (t / total * W).toFixed(1), y = (v) => (H / 2 + v * H * 0.46).toFixed(1);
  return p.steer.map(([t, v], i) => (i ? `H${x(t)}V${y(v)}` : `M0 ${y(v)}`)).join('') + `H${W}`;
}

/** The steering line for the hero strip; null when the run has no inputs file. */
export async function trace(id) {
  const p = await inputs(id);
  if (!p?.end) return null;
  return `<svg class="trace" viewBox="0 0 1600 300" preserveAspectRatio="none"><path d="${steerPath(p, 1600, 300)}" vector-effect="non-scaling-stroke"/></svg>`;
}
