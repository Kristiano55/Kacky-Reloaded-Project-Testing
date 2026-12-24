// One function per page: returns { title, html, start? }; start(main) wires it up and may return a clean-up function.
import { esc, fmt, fmtGap, ago } from './format.js';
import { EDITIONS, CUTS, filterMaps, neighbours, latestRuns, topBySaved, runnerBoard, playerSummary, canonicalName, credit, savedSum, runnersOf } from './model.js';
import { store, picture, tasDate } from './store.js';
import { wallHtml, startWall, timeHtml, startTime } from './wall.js';
import { raceHtml, startRace } from './race.js';
import { card, bars, video, runner, runRow, ed, saved } from './parts.js';

const tasOf = (ms) => ms.filter((m) => m.best);

const board = (list) => `<ol class="board">${list.map((p, i) => `<li><span>${i + 1}</span><a href="#/runner/${encodeURIComponent(p.n)}">${esc(p.n)}</a><b>${credit(p.count)}</b><span class="cut">${p.saved ? fmtGap(p.saved) : ''}</span></li>`).join('')}</ol>`;

// ---------------------------------------------------------------- home
export function home() {
  const done = tasOf(store.maps);
  const newest = latestRuns(store.maps, { dates: store.dates, videos: store.videos, n: 6 });
  return {
    title: 'Kacky Reloaded TAS',
    html: `<section class="intro"><div><h1>${done.length} of ${store.maps.length} maps have a TAS</h1>
        <p>Every tile is a Kacky Reloaded map. It lights up once someone has built a tool-assisted run for it. Together the TASes are ${fmt(-savedSum(done))} faster than the human records.</p>${timeHtml()}</div>
      <div class="peek" aria-live="off"></div></section>
    ${wallHtml()}
    <div class="two"><section><h2>Newest TASes</h2><ul class="rr">${newest.map(({ m, r, date }) => runRow({ m, r, when: date ? ago(date) : '' })).join('')}</ul><a class="more" href="#/maps?sort=newest">All maps by newest TAS</a></section>
      <section><h2>Runners</h2><p class="muted">Best TASes held, and time cut from the records</p>${board(runnerBoard(store.maps).slice(0, 10))}<a class="more" href="#/runners">All runners</a></section></div>
    <section><h2>Biggest cuts</h2><p class="muted">How much of the human time is left in the TAS</p>
      <ul class="cuts">${topBySaved(store.maps, undefined, 10).map((m) => `<li><a href="#/map/${m.id}"><span class="cuts-m"><b>${m.id}</b>${ed(m)}</span>${bars(m)}<span class="cuts-by">${esc(m.best.by)}</span></a></li>`).join('')}</ul>
      <a class="more" href="#/maps?sort=gap&show=tas">All maps by time cut</a></section>`,
    start(main) {
      const wall = main.querySelector('.wall');
      startWall(wall, main.querySelector('.peek'), newest[0]?.m.id);
      return startTime(main.querySelector('.time'), wall);
    },
  };
}

// ---------------------------------------------------------------- maps
const SORTS = { id: 'Map number', newest: 'Newest TAS', oldest: 'Oldest TAS', gap: 'Most time cut', wr: 'Shortest human record', recent: 'Newest human record' };
const SHOWS = { all: 'All maps', tas: 'Has a TAS', none: 'No TAS yet', ...Object.fromEntries(CUTS.map((c) => [c, `${c}s`])) };
let lastList = null; // the order Previous / Next follow on a map page

function pick(q) {
  const list = filterMaps(store.maps, { ed: +q.ed || 0, q: q.q, filter: q.show, sort: ['newest', 'oldest'].includes(q.sort) ? 'id' : q.sort });
  // maps with no dated TAS go last either way
  if (q.sort === 'newest') list.sort((a, b) => tasDate(b) - tasDate(a));
  if (q.sort === 'oldest') list.sort((a, b) => (tasDate(a) || 1e12) - (tasDate(b) || 1e12) || a.id - b.id);
  return list;
}
const opts = (o, on) => Object.entries(o).map(([k, v]) => `<option value="${esc(k)}"${k === on ? ' selected' : ''}>${esc(v)}</option>`).join('');

export function mapsPage(query) {
  const known = (o, k, d) => (Object.hasOwn(o, query.get(k)) ? query.get(k) : d);
  const q = { ed: query.get('ed') ?? '0', q: query.get('q') ?? '', show: known(SHOWS, 'show', 'all'), sort: known(SORTS, 'sort', 'id') };
  return {
    title: 'Maps',
    html: `<h1>Maps</h1>
      <form class="filters">
        <fieldset><legend class="sr">Edition</legend>${[0, ...EDITIONS].map((e) => `<label style="--c:var(--ed${e || 'all'})"><input type="radio" name="ed" value="${e}"${+q.ed === e ? ' checked' : ''}><span>${e ? `KR${e}` : 'All'}</span></label>`).join('')}</fieldset>
        <input type="search" name="q" value="${esc(q.q)}" aria-label="Search" placeholder="Map number, author or runner" autocomplete="off">
        <select name="show" aria-label="Show">${opts(SHOWS, q.show)}</select>
        <select name="sort" aria-label="Sort by">${opts(SORTS, q.sort)}</select>
      </form>
      <p class="muted" id="count" role="status"></p><div class="grid"></div>`,
    start(main) {
      const form = main.querySelector('form'), grid = main.querySelector('.grid'), count = main.querySelector('#count');
      const draw = () => {
        const list = lastList = pick(q);
        count.textContent = list.length ? `${list.length} ${list.length === 1 ? 'map' : 'maps'}, ${tasOf(list).length} with a TAS` : 'No maps match. Try another edition or clear the search.';
        grid.innerHTML = list.map(card).join('');
      };
      const change = () => {
        Object.assign(q, Object.fromEntries(new window.FormData(form)));
        const p = new URLSearchParams(Object.entries(q).filter(([k, v]) => v && v !== { ed: '0', show: 'all', sort: 'id' }[k]));
        history.replaceState(history.state, '', `#/maps${p.size ? `?${p}` : ''}`);
        draw();
      };
      form.addEventListener('input', change);
      form.addEventListener('submit', (e) => { e.preventDefault(); change(); });
      draw();
    },
  };
}

// ---------------------------------------------------------------- one map
export function mapPage(id) {
  const m = store.byId.get(+id);
  if (!m) return notFound(`There is no map ${id}. Kacky Reloaded has maps 1 to ${store.maps.length}.`);
  const { prev, next } = neighbours(lastList?.includes(m) ? lastList : store.maps, m.id);
  const step = (x, word, key) => (x ? `<a class="btn" href="#/map/${x.id}" data-step="${key}">${word}<span class="sr"> map, ${x.id}</span></a>` : '');
  const vids = store.videos.filter((v) => v.map === m.id);
  const score = (k, name, r) => `<div class="${k}"><dt>${name}</dt><dd>${r ? `<b>${fmt(r.t)}</b>${runner(r.by)}` : '<b class="none">None yet</b>'}</dd></div>`;
  return {
    title: `Map ${m.id}`,
    html: `<section class="map-top"><img src="${picture(m)}" alt="Map ${m.id}" width="600" height="315"><div>
        <div class="map-h"><h1>Map ${m.id}</h1>${ed(m)}<nav aria-label="Maps">${step(prev, 'Previous', 'ArrowLeft')}${step(next, 'Next', 'ArrowRight')}</nav></div>
        <p class="muted">Built by ${esc(m.author)}, author time ${fmt(m.at)}${m.cut ? `. ${esc(m.cut)}` : ''}</p>
        <dl class="score">${score('h', 'Human record', m.wr)}${score('tas', 'Best TAS', m.best)}</dl>
        <p class="verdict">${m.gap != null ? `The TAS is ${saved(m)}.` : 'Nobody has built a TAS for this map yet.'}</p>
        <p class="links"><a class="btn main" href="https://kacky.pages.dev/dl/${m.id}">Download map</a>${m.tmx ? `<a class="btn" href="https://trackmania.exchange/mapshow/${m.tmx}" target="_blank" rel="noopener">TMX page</a>` : ''}<a class="btn" href="https://trackmania.io/#/leaderboard/${esc(m.uid)}" target="_blank" rel="noopener">Leaderboard</a>${m.best ? '' : '<a class="btn" href="https://tmtas.exchange/upload" target="_blank" rel="noopener">Upload a TAS</a>'}</p></div></section>
    ${m.best && m.wr ? `<section><h2>Human against TAS</h2>${raceHtml(m)}</section>` : ''}
    ${m.runs.length || vids.length ? `<div class="two even">${m.runs.length ? `<section><h2>TAS runs</h2><ol class="runs">${m.runs.map((r) => `<li><b>${fmt(r.t)}</b><span>${runner(r.by)}<small>${m.wr ? fmtGap(r.t - m.wr.t) : ''}</small></span>${r.video ? `<a href="${esc(r.video)}" target="_blank" rel="noopener">Video</a>` : ''}<a href="${esc(r.replay)}">Replay</a></li>`).join('')}</ol></section>` : ''}
      ${vids.length ? `<section><h2>Videos</h2><div class="vids">${vids.map(video).join('')}</div></section>` : ''}</div>` : ''}`,
    start: (main) => (m.best && m.wr ? startRace(main.querySelector('.race'), m) : null),
  };
}

// ---------------------------------------------------------------- runners
export const runnersPage = () => ({
  title: 'Runners',
  html: `<div class="narrow"><h1>Runners</h1><p class="muted">Ranked by best TASes held, then time cut from the human records. A run built by two people counts half for each.</p>${board(runnerBoard(store.maps))}</div>`,
});

export function runnerPage(asked) {
  const name = canonicalName(store.maps, asked, store.videos);
  if (!name) return notFound(`Nobody called ${asked} has a TAS or a human record here.`);
  const s = playerSummary(store.maps, name), old = s.runs.length - s.tops.length;
  const vids = store.videos.filter((v) => runnersOf(v.runner).includes(name)).slice(0, 6);
  const tops = s.tops.map((x) => x.m).sort((a, b) => (a.gap ?? 0) - (b.gap ?? 0)), mine = new Set(tops);
  const facts = [[credit(s.credit), s.credit === 1 ? 'best TAS' : 'best TASes'], [s.saved ? fmt(-s.saved) : null, 'cut from the records'], [s.wrs.length || null, s.wrs.length === 1 ? 'human record' : 'human records'], [old || null, old === 1 ? 'older run' : 'older runs']].filter(([v]) => v && v !== '0');
  return {
    title: name,
    html: `<h1>${esc(name)}</h1><ul class="facts">${facts.map(([v, l]) => `<li><b>${v}</b> ${l}</li>`).join('')}</ul>
      ${tops.length ? `${wallHtml((m) => mine.has(m), `Maps where ${name} has the best TAS`)}<section><h2>Best TASes</h2><div class="grid">${tops.map(card).join('')}</div></section>` : ''}
      ${vids.length ? `<section><h2>Videos</h2><div class="vids">${vids.map(video).join('')}</div></section>` : ''}
      ${s.wrs.length ? `<section><h2>Human records</h2><div class="grid">${s.wrs.map(card).join('')}</div></section>` : ''}`,
    start(main) { const w = main.querySelector('.wall'); if (w) startWall(w, null, tops[0].id); },
  };
}

export function videosPage() {
  const html = store.videos.map(video).filter(Boolean);
  return { title: 'Videos', html: `<h1>Videos</h1><p class="muted">${html.length} clips. Players load only when you press play.</p><div class="vids">${html.join('')}</div>` };
}

export const notFound = (msg) => ({ title: 'Not found', html: `<h1>Page not found</h1><p>${esc(msg)}</p><p><a class="btn main" href="#/maps">See all maps</a></p>` });
