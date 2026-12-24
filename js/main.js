// Entry point: routes (#/, #/maps, #/map/12, #/runners, #/runner/Name, #/videos), the menu and the page wipe.
import { load, store, reduced } from './store.js';
import { safeDecode } from './format.js';
import { autoplaySrc } from './embed.js';
import { home, mapsPage, mapPage, runnersPage, runnerPage, videosPage, notFound } from './pages.js';

const $ = (s) => document.querySelector(s);
const main = $('#main'), menu = $('#menu'), wipe = $('#wipe');
let leave = null, click = null, shown = null;
const places = new Map(); // hash → scroll position, for the Back button

function route() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, arg = ''] = path.split('/');
  if (page === '') return home();
  if (page === 'maps') return mapsPage(new URLSearchParams(query));
  if (page === 'map') return mapPage(safeDecode(arg));
  if (page === 'runners') return runnersPage();
  if (page === 'runner') return runnerPage(safeDecode(arg));
  if (page === 'videos') return videosPage();
  return notFound('That page does not exist.');
}

function show(first) {
  const back = !click;
  leave?.();
  const p = route();
  document.title = `${p.title} (redesign prototype)`;
  main.innerHTML = p.html;
  leave = p.start?.(main) ?? null;
  shown = location.hash;
  if (!first) { main.focus({ preventScroll: true }); window.scrollTo(0, back ? places.get(shown) ?? 0 : 0); }
}

/** Lime floods in from the click, the page changes underneath, then it drains. */
let busy = 0;
async function go() {
  menu.close();
  if (reduced.matches || !click || !wipe.animate) { show(); click = null; return; }
  const me = ++busy, { x, y } = click, r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 40;
  const from = `circle(0px at ${x}px ${y}px)`, to = `circle(${r}px at ${x}px ${y}px)`;
  wipe.style.display = 'block';
  await wipe.animate({ clipPath: [from, to] }, { duration: 340, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished.catch(() => {});
  if (me !== busy) return;
  show(); click = null;
  await wipe.animate({ clipPath: ['inset(0 0 0 0)', 'inset(0 0 100% 0)'] }, { duration: 420, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).finished.catch(() => {});
  if (me === busy) { wipe.getAnimations().forEach((a) => a.cancel()); wipe.style.display = ''; }
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    if (shown != null) places.set(shown, window.scrollY);
    if (a.getAttribute('href') === (location.hash || '#/')) { menu.close(); window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' }); return; }
    const b = a.getBoundingClientRect();
    click = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }
  if (e.target.closest('[data-skip]')) { e.preventDefault(); main.focus(); }
  const play = e.target.closest('[data-act="play"]');
  if (play) {
    const v = document.createElement(play.dataset.kind === 'video' ? 'video' : 'iframe');
    v.src = play.dataset.kind === 'video' ? play.dataset.src : autoplaySrc(play.dataset.src);
    v.allow = 'autoplay; fullscreen'; v.title = play.getAttribute('aria-label'); v.className = 'player';
    if (play.dataset.kind === 'video') { v.controls = true; v.autoplay = true; } else v.allowFullscreen = true;
    play.replaceWith(v); v.focus();
  }
});
document.addEventListener('keydown', (e) => {
  if (menu.open || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,select,textarea,video')) return;
  main.querySelector(`[data-step="${e.key}"]`)?.click();
});
// a video cover that does not load falls back to the map's picture
document.addEventListener('error', (e) => {
  const f = e.target.dataset?.fallback;
  if (f) { delete e.target.dataset.fallback; e.target.src = f; }
}, true);
window.addEventListener('hashchange', go);

// menu: the picture follows the link you are on
const pic = $('.menu-img');
const swap = (e) => { const n = e.target.closest?.('[data-img]')?.dataset.img; if (n) pic.style.backgroundImage = `url(thumbs/${n}.webp)`; };
menu.addEventListener('pointerover', swap); menu.addEventListener('focusin', swap);
$('#openMenu').addEventListener('click', () => { menu.showModal(); });
$('#closeMenu').addEventListener('click', () => menu.close());

history.scrollRestoration = 'manual';
try {
  await load();
  if (store.updated) $('#snap').textContent = `Prototype with data from ${new Date(store.updated).toLocaleDateString(undefined, { dateStyle: 'long' })}.`;
  show(true);
} catch (err) {
  console.error(err);
  main.innerHTML = '<section class="page wrap"><h1>Off track</h1><p class="lead">The map data did not load. Check your connection, then reload the page.</p></section>';
}
