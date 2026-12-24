// Entry point: routes (#/, #/maps, #/map/12, #/runners, #/runner/Name, #/videos), search and video playback.
import { load, store } from './store.js';
import { safeDecode } from './format.js';
import { autoplaySrc } from './embed.js';
import { home, mapsPage, mapPage, runnersPage, runnerPage, videosPage, notFound } from './pages.js';

const main = document.querySelector('#main');
let leave = null, shown = null, clicked = false;
const places = new Map(); // hash → scroll position, for the Back button

function show(first) {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, arg = ''] = path.split('/');
  const make = { '': home, maps: () => mapsPage(new URLSearchParams(query)), map: () => mapPage(safeDecode(arg)), runners: runnersPage, runner: () => runnerPage(safeDecode(arg)), videos: videosPage }[page];
  leave?.();
  const p = make ? make() : notFound('That page does not exist.');
  document.title = `${p.title} (redesign prototype)`;
  document.body.dataset.page = page || 'home';
  main.innerHTML = p.html;
  leave = p.start?.(main) ?? null;
  shown = location.hash;
  document.querySelectorAll('[data-nav]').forEach((a) => { if (page && a.dataset.nav.startsWith(page)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (!first) { main.focus({ preventScroll: true }); window.scrollTo(0, clicked ? 0 : places.get(shown) ?? 0); }
  clicked = false;
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    places.set(shown, window.scrollY);
    if (a.getAttribute('href') === (location.hash || '#/')) window.scrollTo(0, 0); else clicked = true;
  }
  if (e.target.closest('[data-skip]')) { e.preventDefault(); main.focus(); }
  const play = e.target.closest('[data-act="play"]');
  if (!play) return;
  const file = play.dataset.kind === 'video', v = document.createElement(file ? 'video' : 'iframe');
  v.src = file ? play.dataset.src : autoplaySrc(play.dataset.src);
  v.title = play.getAttribute('aria-label'); v.className = 'player';
  if (file) { v.controls = true; v.autoplay = true; } else { v.allow = 'autoplay; fullscreen'; v.allowFullscreen = true; }
  play.replaceWith(v); v.focus();
});
// previous / next map with the arrow keys
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,select,textarea,video')) return;
  main.querySelector(`[data-step="${e.key}"]`)?.click();
});
document.querySelector('#find').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = e.target.q.value.trim(), n = +q.replace('#', '');
  clicked = true;
  location.hash = store.byId.has(n) ? `#/map/${n}` : `#/maps?q=${encodeURIComponent(q)}`;
  e.target.reset();
});
// a video cover that does not load falls back to the map's picture
document.addEventListener('error', (e) => {
  const f = e.target.dataset?.fallback;
  if (f) { delete e.target.dataset.fallback; e.target.src = f; }
}, true);
window.addEventListener('hashchange', () => show());

history.scrollRestoration = 'manual';
try {
  await load();
  if (store.updated) document.querySelector('#snap').textContent = `Prototype with data from ${new Date(store.updated).toLocaleDateString(undefined, { dateStyle: 'long' })}.`;
  show(true);
} catch (err) {
  console.error(err);
  main.innerHTML = '<h1>The map data did not load</h1><p>Check your connection, then reload the page.</p>';
}
