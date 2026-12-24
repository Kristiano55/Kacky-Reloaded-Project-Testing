// One function per page: returns { title, html, start? }; start(main) wires it up and may return a clean-up function.
import { esc, fmt, fmtGap, ago } from './format.js';
import { EDITIONS, CUTS, filterMaps, neighbours, latestRuns, topBySaved, runnerBoard, playerSummary, canonicalName, credit, savedSum, runnersOf } from './model.js';
import { store, thumb, tasDate, reduced, finePointer } from './store.js';
import { duelHtml, startDuel } from './duel.js';
import { card, print, video, runner, num, saved } from './parts.js';
import { inputs, steerPath } from './trace.js';

const COVER = { 1: 21, 2: 131, 3: 201, 4: 266, 5: 306, 6: 391, 7: 466 }; // a telling picture per edition
const tasOf = (ms) => ms.filter((m) => m.best);
const inEd = (e) => store.maps.filter((m) => m.ed === e);

// ---------------------------------------------------------------- home
let heroAt = 0;
const heroMaps = () => {
  const newest = latestRuns(store.maps, { dates: store.dates }).map((x) => x.m).find((m) => m.gap < 0);
  return [...new Set([newest, ...topBySaved(store.maps, undefined, 8)])].filter(Boolean);
};
const heroBar = (m) => `<a class="pill ink" href="#/map/${m.id}">Open map ${m.id}</a><button class="pill" data-act="next-duel">Another map</button><span class="duel-note">${saved(m)}</span>`;
const hero = (m) => duelHtml(m, { html: 'Kacky <br class="br">Reloaded', h1: true }, heroBar(m));

const words = (s) => s.split(' ').map((w) => `<span>${esc(w)}</span>`).join(' ');

export function home() {
  const done = tasOf(store.maps), list = heroMaps();
  const newest = latestRuns(store.maps, { dates: store.dates, videos: store.videos, n: 7 });
  const board = runnerBoard(store.maps).slice(0, 10), most = board[0]?.count ?? 1;
  return {
    title: 'Kacky Reloaded TAS',
    html: `<div id="hero">${hero(list[heroAt % list.length])}</div>
    <section class="say"><p>${words(`Kacky maps are built to be nearly impossible. Humans grind them for the world record. TAS runners rebuild them one input at a time. ${done.length} of ${store.maps.length} maps have a tool-assisted run, and together they cut ${fmt(-savedSum(done))} from the human records.`)}</p></section>

    <section class="eds" style="--n:${EDITIONS.length}"><div class="eds-pin">
      <h2>Seven editions</h2>
      <div class="eds-track">${EDITIONS.map((e) => {
        const ms = inEd(e), d = tasOf(ms).length, pic = store.byId.get(COVER[e]) ?? ms[0];
        return `<a class="ed-panel" href="#/maps?ed=${e}" style="--c:var(--ed${e})"><b>KR${e}</b><img src="${thumb(pic)}" alt="" loading="lazy">
          <span class="ed-dots" aria-hidden="true">${ms.map((m) => `<i${m.best ? ' class="on"' : ''}></i>`).join('')}</span><span class="ed-n">${d} of ${ms.length} maps have a TAS</span></a>`;
      }).join('')}</div></div></section>

    <section class="new wrap"><h2>Newest TASes</h2><ol>${newest.map(({ m, r, date }) => `<li><a href="#/map/${m.id}" data-peek="${thumb(m)}">
      <span class="new-m">${m.id}</span>${num(m)}<span class="new-by">${esc(r.by)}</span><b>${fmt(r.t)}</b><span class="new-g">${m.wr ? fmtGap(r.t - m.wr.t) : ''}</span><span class="new-d">${date ? ago(date) : ''}</span></a></li>`).join('')}</ol>
      <a class="pill ink" href="#/maps?sort=newest">See all by newest TAS</a><img class="peek" alt="" hidden></section>

    <section class="hall"><div class="wrap"><h2>Biggest cuts</h2><p class="lead">The human record, and what the tools found under it.</p>
      <div class="prints">${topBySaved(store.maps, undefined, 8).map(print).join('')}</div>
      <a class="pill lime" href="#/maps?sort=gap&show=tas">See every cut</a></div></section>

    <section class="crew wrap"><h2>Runners</h2><ol>${board.map((p) => `<li><a href="#/runner/${encodeURIComponent(p.n)}" style="--w:${Math.round(55 + 95 * p.count / most)}"><b>${esc(p.n)}</b><span>${credit(p.count)} best</span></a></li>`).join('')}</ol>
      <a class="pill ink" href="#/runners">Full runner board</a></section>`,
    start(main) {
      const offs = [];
      let offDuel = startDuel(main.querySelector('.duel'));
      const c = new window.AbortController(), { signal } = c;
      main.addEventListener('click', (e) => {
        if (!e.target.closest('[data-act="next-duel"]')) return;
        heroAt = (heroAt + 1) % list.length;
        offDuel(); main.querySelector('#hero').innerHTML = hero(list[heroAt]);
        offDuel = startDuel(main.querySelector('.duel'));
        main.querySelector('[data-act="next-duel"]').focus({ preventScroll: true });
      }, { signal });

      // words darken and editions slide as you scroll past them
      const say = main.querySelector('.say p'), sp = [...say.children];
      const eds = main.querySelector('.eds'), track = main.querySelector('.eds-track');
      let queued = false;
      const paint = () => {
        queued = false;
        const vh = window.innerHeight, b = say.getBoundingClientRect();
        const n = (vh * 0.82 - b.top) / (b.height + vh * 0.25) * sp.length;
        sp.forEach((s, i) => s.classList.toggle('on', i < n));
        if (eds.classList.contains('pinned')) {
          const e = eds.getBoundingClientRect(), p = Math.min(1, Math.max(0, -e.top / (e.height - vh)));
          track.style.transform = `translateX(${-p * (track.scrollWidth - window.innerWidth)}px)`;
        }
      };
      const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
      const layout = () => {
        const pin = !reduced.matches && finePointer.matches && window.innerWidth > 900;
        eds.classList.toggle('pinned', pin);
        eds.style.height = pin ? `${track.scrollWidth - window.innerWidth + window.innerHeight}px` : '';
        if (!pin) track.style.transform = '';
        paint();
      };
      if (reduced.matches) say.classList.add('all');
      window.addEventListener('scroll', onScroll, { passive: true, signal });
      window.addEventListener('resize', layout, { signal });
      layout();
      // tabbing to a panel that is off to the side: scroll the page to where it shows
      track.addEventListener('focusin', (e) => {
        const a = e.target.closest('.ed-panel');
        if (!a || !eds.classList.contains('pinned') || !a.matches(':focus-visible')) return;
        track.parentElement.scrollLeft = 0;
        const max = track.scrollWidth - window.innerWidth, x = Math.min(max, Math.max(0, a.offsetLeft - 80));
        window.scrollTo({ top: eds.offsetTop + x });
      }, { signal });

      // the picture that follows the pointer over the newest runs
      const peek = main.querySelector('.peek'), ol = main.querySelector('.new ol');
      if (finePointer.matches) {
        ol.addEventListener('pointermove', (e) => {
          const a = e.target.closest('[data-peek]');
          peek.hidden = !a;
          if (!a) return;
          if (peek.getAttribute('src') !== a.dataset.peek) peek.src = a.dataset.peek;
          peek.style.transform = `translate(${Math.min(e.clientX + 24, window.innerWidth - 390)}px,${e.clientY - 60}px)`;
        }, { signal });
        ol.addEventListener('pointerleave', () => { peek.hidden = true; }, { signal });
      }
      main.querySelectorAll('.print').forEach((p) => p.addEventListener('pointerenter', (e) => {
        const b = p.getBoundingClientRect();
        p.style.setProperty('--x', `${e.clientX - b.left}px`); p.style.setProperty('--y', `${e.clientY - b.top}px`);
      }, { signal }));
      offs.push(() => offDuel(), () => c.abort());
      return () => offs.forEach((f) => f());
    },
  };
}

// ---------------------------------------------------------------- maps
const SORTS = { id: 'Map number', newest: 'Newest TAS', oldest: 'Oldest TAS', gap: 'Biggest cut', wr: 'Shortest human record', recent: 'Newest human record' };
const SHOWS = { all: 'All maps', tas: 'Has a TAS', none: 'No TAS yet', ...Object.fromEntries(CUTS.map((c) => [c, `${c}s`])) };
let lastList = null; // the order Previous / Next follow on a map page

function pick(q) {
  const list = filterMaps(store.maps, { ed: +q.ed || 0, q: q.q, filter: q.show, sort: ['newest', 'oldest'].includes(q.sort) ? 'id' : q.sort });
  // maps with no dated TAS go last either way
  if (q.sort === 'newest') list.sort((a, b) => tasDate(b) - tasDate(a));
  if (q.sort === 'oldest') list.sort((a, b) => (tasDate(a) || Infinity) - (tasDate(b) || Infinity) || a.id - b.id);
  return list;
}
const opts = (o, on) => Object.entries(o).map(([k, v]) => `<option value="${esc(k)}"${k === on ? ' selected' : ''}>${esc(v)}</option>`).join('');

export function mapsPage(query) {
  const q = { ed: query.get('ed') ?? '0', q: query.get('q') ?? '', show: SHOWS[query.get('show')] ? query.get('show') : 'all', sort: SORTS[query.get('sort')] ? query.get('sort') : 'id' };
  return {
    title: 'Maps',
    html: `<section class="page wrap"><h1>Maps</h1>
      <form class="filters" role="search">
        <fieldset><legend class="sr">Edition</legend>${[0, ...EDITIONS].map((e) => `<label class="chip" style="--c:var(--ed${e || 'all'})"><input type="radio" name="ed" value="${e}"${+q.ed === e ? ' checked' : ''}><span>${e ? `KR${e}` : 'All'}</span></label>`).join('')}</fieldset>
        <label class="field"><span class="sr">Search</span><input type="search" name="q" value="${esc(q.q)}" placeholder="Map number, author or runner" autocomplete="off"></label>
        <label class="field"><span class="sr">Show</span><select name="show">${opts(SHOWS, q.show)}</select></label>
        <label class="field"><span class="sr">Sort by</span><select name="sort">${opts(SORTS, q.sort)}</select></label>
      </form>
      <p class="count" role="status"></p><div class="grid"></div></section>`,
    start(main) {
      const form = main.querySelector('form'), grid = main.querySelector('.grid'), count = main.querySelector('.count');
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
  const step = (x, word) => (x ? `<a class="pill" href="#/map/${x.id}" data-step="${word === 'Previous' ? 'ArrowLeft' : 'ArrowRight'}">${word}<span class="sr"> map, ${x.id}</span></a>` : '');
  const vids = store.videos.filter((v) => v.map === m.id);
  return {
    title: `Map ${m.id}`,
    html: `${duelHtml(m, { html: `Map ${m.id}`, h1: true }, `${step(prev, 'Previous')}${step(next, 'Next')}<span class="duel-note">KR${m.ed}, built by ${esc(m.author)}${m.gap != null ? `. TAS is ${saved(m)}` : ''}</span>`)}
    ${m.best ? `<section class="sheet"><div class="wrap"><h2>Every input</h2><div class="inputs" data-id="${m.best.id}"><p>Loading inputs…</p></div></div></section>` : ''}
    <section class="wrap page-b"><h2>TAS runs</h2>${m.runs.length ? `<ol class="runs">${m.runs.map((r) => `<li><b>${fmt(r.t)}</b><span>${runner(r.by)}</span><span class="new-g">${m.wr ? fmtGap(r.t - m.wr.t) : ''}</span><span class="acts">${r.video ? `<a href="${esc(r.video)}" target="_blank" rel="noopener">Video</a>` : ''}<a href="${esc(r.replay)}">Replay</a></span></li>`).join('')}</ol>`
      : '<p class="lead">Nobody has built a TAS for this map yet. <a href="https://tmtas.exchange/upload" target="_blank" rel="noopener">Upload the first one</a>.</p>'}
      ${vids.length ? `<h2>Videos</h2><div class="vids">${vids.map(video).join('')}</div>` : ''}
      <p class="links"><a class="pill ink" href="https://kacky.pages.dev/dl/${m.id}">Download map</a>${m.tmx ? `<a class="pill" href="https://trackmania.exchange/mapshow/${m.tmx}" target="_blank" rel="noopener">TMX page</a>` : ''}<a class="pill" href="https://trackmania.io/#/leaderboard/${esc(m.uid)}" target="_blank" rel="noopener">Leaderboard</a></p></section>`,
    start(main) {
      const off = startDuel(main.querySelector('.duel'));
      const box = main.querySelector('.inputs');
      if (box) drawInputs(box, m.best);
      return off;
    },
  };
}

async function drawInputs(box, run) {
  const p = await inputs(run.id);
  if (!p?.end) { box.innerHTML = '<p>The inputs of this run have not been extracted yet.</p>'; return; }
  const W = 1200, H = 220, total = Math.max(p.end, run.t), x = (t) => t / total * W;
  const bars = (list, y, c) => list.map(([a, b]) => `<rect class="${c}" x="${x(a).toFixed(1)}" y="${y}" width="${Math.max(1, x(b) - x(a)).toFixed(1)}" height="16"/>`).join('');
  box.innerHTML = `<div class="chart"><div class="chart-l" aria-hidden="true"><span>Left</span><span>Right</span><span>Gas</span><span>Brake</span></div>
    <div class="chart-p"><svg viewBox="0 0 ${W} 280" preserveAspectRatio="none" role="img" aria-label="Steering, gas and brake over ${fmt(run.t)}"><path class="mid" d="M0 ${H / 2}H${W}" vector-effect="non-scaling-stroke"/><path class="steer" d="${steerPath(p, W, H, total)}" vector-effect="non-scaling-stroke"/>${bars(p.gas, 232, 'gas')}${bars(p.brake, 258, 'brake')}</svg><i class="cur" hidden></i></div></div>
    <p class="read"><b>${fmt(run.t)}</b><span>${p.lines} input lines by ${esc(run.by)}</span></p>
    <p><button class="pill lime" data-copy>Copy inputs</button></p>`;
  const plot = box.querySelector('.chart-p'), cur = box.querySelector('.cur'), read = box.querySelector('.read'), rest = read.innerHTML;
  const at = (list, t) => list.some(([a, b]) => t >= a && t < b);
  plot.addEventListener('pointermove', (e) => {
    const b = plot.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), t = Math.round(f * total / 10) * 10;
    const v = p.steer.findLast(([s]) => s <= t)?.[1] ?? 0;
    cur.hidden = false; cur.style.left = `${f * 100}%`;
    read.innerHTML = `<b>${fmt(t)}</b><span>${v ? `${Math.round(Math.abs(v) * 100)}% ${v < 0 ? 'left' : 'right'}` : 'Straight'}${at(p.gas, t) ? ', gas' : ''}${at(p.brake, t) ? ', brake' : ''}</span>`;
  });
  plot.addEventListener('pointerleave', () => { cur.hidden = true; read.innerHTML = rest; });
  box.querySelector('[data-copy]').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(p.txt); e.target.textContent = 'Copied inputs'; } catch { e.target.textContent = 'Could not copy'; }
  });
}

// ---------------------------------------------------------------- runners
export function runnersPage() {
  const board = runnerBoard(store.maps), most = board[0]?.count ?? 1;
  return {
    title: 'Runners',
    html: `<section class="page wrap crew"><h1>Runners</h1><p class="lead">Ranked by best TASes held. A run built by two people counts half for each.</p>
      <ol>${board.map((p) => `<li><a href="#/runner/${encodeURIComponent(p.n)}" style="--w:${Math.round(55 + 95 * p.count / most)}"><b>${esc(p.n)}</b><span>${credit(p.count)} best<br>${p.saved ? `${fmt(-p.saved)} cut` : ''}</span></a></li>`).join('')}</ol></section>`,
  };
}

export function runnerPage(asked) {
  const name = canonicalName(store.maps, asked, store.videos);
  if (!name) return notFound(`Nobody called ${asked} has a TAS or a human record here.`);
  const s = playerSummary(store.maps, name), old = s.runs.length - s.tops.length;
  const vids = store.videos.filter((v) => runnersOf(v.runner).includes(name)).slice(0, 6);
  const tops = s.tops.map((x) => x.m).sort((a, b) => (a.gap ?? 0) - (b.gap ?? 0));
  const facts = [[credit(s.credit), 'best TASes'], [s.saved ? fmt(-s.saved) : null, 'cut from human records'], [s.wrs.length || null, s.wrs.length === 1 ? 'human record' : 'human records'], [old || null, 'older runs']].filter(([v]) => v && v !== '0');
  return {
    title: name,
    html: `<section class="who-top"><i class="contours" aria-hidden="true"></i><h1 style="--n:${Math.max(6, name.length)}">${esc(name)}</h1><ul class="facts">${facts.map(([v, l]) => `<li><b>${v}</b>${l}</li>`).join('')}</ul></section>
      <section class="wrap page-b">${tops.length ? `<h2>Best TASes</h2><div class="grid">${tops.map(card).join('')}</div>` : ''}
      ${vids.length ? `<h2>Videos</h2><div class="vids">${vids.map(video).join('')}</div>` : ''}
      ${s.wrs.length ? `<h2>Human records</h2><div class="grid">${s.wrs.map(card).join('')}</div>` : ''}</section>`,
  };
}

// ---------------------------------------------------------------- videos
export function videosPage() {
  const list = [...store.videos].filter((v) => store.byId.has(v.map));
  return { title: 'Videos', html: `<section class="page wrap"><h1>Videos</h1><p class="count">${list.length} clips. Nothing loads from YouTube, Twitch, Medal or Streamable until you press play.</p><div class="vids">${list.map(video).join('')}</div></section>` };
}

export const notFound = (msg) => ({ title: 'Not found', html: `<section class="page wrap"><h1>Off track</h1><p class="lead">${esc(msg)}</p><p><a class="pill ink" href="#/maps">See all maps</a></p></section>` });
