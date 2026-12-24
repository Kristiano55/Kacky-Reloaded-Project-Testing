// The race: the human record against the TAS in real time, with the TAS's inputs live.
import { esc, fmt } from './format.js';
import { inputs, steerPath } from './inputs.js';

export const raceHtml = (m) => `<div class="race">
  <div class="race-top"><button class="btn main" data-race="play">Play the race</button>
    <label class="sel">Speed <select><option value="1">1x</option><option value="2">2x</option><option value="4">4x</option></select></label>
    <output class="clock">0.000</output></div>
  ${[['h', 'Human', m.wr], ['t', 'TAS', m.best]].map(([k, n, r]) => `<div class="lane ${k}"><span>${n}<small>${esc(r.by)}</small></span><div class="track" style="--end:${(r.t / Math.max(m.wr.t, m.best.t) * 100).toFixed(2)}%"><i></i></div><b>${fmt(r.t)}</b></div>`).join('')}
  <input type="range" min="0" max="${Math.max(m.wr.t, m.best.t)}" step="10" value="0" aria-label="Race time">
  <div class="tool"></div></div>`;

export function startRace(el, m) {
  const max = Math.max(m.wr.t, m.best.t), range = el.querySelector('input[type=range]'), clock = el.querySelector('.clock');
  const btn = el.querySelector('[data-race]'), speed = el.querySelector('select'), tool = el.querySelector('.tool');
  const lanes = [['.h', m.wr.t], ['.t', m.best.t]].map(([s, t]) => ({ el: el.querySelector(`.lane${s}`), bar: el.querySelector(`.lane${s} .track i`), t }));
  let t = 0, raf = 0, last = 0, draw = null;
  const show = () => {
    range.value = t; clock.textContent = fmt(Math.round(t));
    range.setAttribute('aria-valuetext', `${fmt(Math.round(t))} seconds`);
    for (const l of lanes) { l.bar.style.width = `${Math.min(t, l.t) / max * 100}%`; l.el.classList.toggle('done', t >= l.t); }
    draw?.(Math.min(t, m.best.t));
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; btn.textContent = t >= max ? 'Play again' : t ? 'Continue' : 'Play the race'; };
  const step = (now) => {
    t = Math.min(max, t + (now - last) * +speed.value); last = now; show();
    if (t >= max) stop(); else raf = requestAnimationFrame(step);
  };
  btn.addEventListener('click', () => {
    if (raf) { stop(); return; }
    if (t >= max) t = 0;
    btn.textContent = 'Pause'; last = performance.now(); raf = requestAnimationFrame(step);
  });
  range.addEventListener('input', () => { t = +range.value; if (raf) last = performance.now(); else stop(); show(); });
  show();

  inputs(m.best.id).then((p) => {
    if (!el.isConnected) return;
    if (!p?.end) { tool.innerHTML = '<p class="muted">The inputs of this TAS have not been extracted yet.</p>'; return; }
    const W = 1000, total = Math.max(p.end, m.best.t), x = (ms) => ms / total * W;
    const blocks = (list, y, c) => list.map(([a, b]) => `<rect class="${c}" x="${x(a).toFixed(1)}" y="${y}" width="${Math.max(1, x(b) - x(a)).toFixed(1)}" height="10"/>`).join('');
    tool.innerHTML = `<div class="pad" aria-hidden="true"><div class="wheel"><i></i></div><div class="keys"><span data-k="gas">Gas</span><span data-k="brake">Brake</span></div></div>
      <div class="chart"><svg viewBox="0 0 ${W} 150" preserveAspectRatio="none" role="img" aria-label="Steering, gas and brake of the TAS over ${fmt(m.best.t)}"><path class="mid" d="M0 60H${W}" vector-effect="non-scaling-stroke"/><path class="steer" d="${steerPath(p, W, 120, total)}" vector-effect="non-scaling-stroke"/>${blocks(p.gas, 126, 'gas')}${blocks(p.brake, 140, 'brake')}</svg><i class="head"></i></div>
      <p class="tool-f"><span>${p.lines} input lines. Steering, gas and brake on one timeline.</span><button class="btn" data-copy>Copy inputs</button></p>`;
    const wheel = tool.querySelector('.wheel i'), head = tool.querySelector('.head'), [gas, brake] = tool.querySelectorAll('[data-k]');
    const on = (list, s) => list.some(([a, b]) => s >= a && s < b);
    draw = (s) => {
      const v = p.steer.findLast(([at]) => at <= s)?.[1] ?? 0;
      wheel.style.left = `${50 + v * 50}%`; head.style.left = `${s / total * 100}%`;
      gas.classList.toggle('on', on(p.gas, s)); brake.classList.toggle('on', on(p.brake, s));
    };
    tool.querySelector('.chart').addEventListener('click', (e) => { const b = e.currentTarget.getBoundingClientRect(); t = (e.clientX - b.left) / b.width * total; if (!raf) stop(); show(); });
    tool.querySelector('[data-copy]').addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(p.txt); e.target.textContent = 'Copied inputs'; } catch { e.target.textContent = 'Could not copy'; }
    });
    show();
  });
  return () => cancelAnimationFrame(raf);
}
