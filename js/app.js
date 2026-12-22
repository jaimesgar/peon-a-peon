import { Chess } from '../lib/chess.js';
import { store, level } from './store.js';
import { fetchRecentGames, fetchStats, fromPgnText } from './chesscom.js';
import { analyseGame, positions, unpackEvals, CLS, whiteWin, winPct } from './analysis.js';
import { createBoard } from './board.js';
import { getEngine } from './engine.js';
import { missions, missionStatus } from './missions.js';
import { LEVELS, THEME_NAME, currentLevel, dailyTasks, streak, puzzleRating, pickPuzzle, runPuzzle, runDrill, runLine, bumpDaily, loadPuzzles } from './study.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  first: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 18 12 12l6-6M7 6v12"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
  last: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 18 6-6-6-6M17 6v12"/></svg>'
};
const LESSON_ICON = { colgadas: 'wN', valor: 'wQ', apertura: 'wP', rey: 'wK', horquilla: 'wN', clavada: 'wB', mates: 'wR', finales: 'wP', reloj: 'wK', enfilada: 'wB', descubierto: 'wR', f7: 'wQ', 'mate-dama': 'wQ', defensor: 'wN', desviacion: 'wQ', atrapada: 'wB', oposicion: 'wK', 'mate-torre': 'wR', repertorio: 'wP', calculo: 'wN', columnas: 'wR', plan: 'wB', 'finales-torre': 'wR', pasado: 'wP' };
let LESSONS = [];
const PLURAL = { best: 'Mejores jugadas', inaccuracy: 'Imprecisiones', mistake: 'Errores', blunder: 'Errores graves' };
let statsCache = null;
let cleanup = null; // se llama al salir de una vista

// ---------- Utilidades ----------
function toast(msg, ms = 3500) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
const fmtDate = ts => new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const TC = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rápida', daily: 'Diaria' };
const resLetter = r => r === 'win' ? 'G' : r === 'loss' ? 'P' : 'T';
const resWord = r => r === 'win' ? 'Victoria' : r === 'loss' ? 'Derrota' : 'Tablas';
const sortedGames = () => Object.values(store.games).sort((a, b) => b.end - a.end);
const evalText = e => e.mate != null ? (Math.abs(e.mate) < 1 ? 'Mate' : (e.mate > 0 ? '+M' : '−M') + Math.abs(e.mate)) : (e.cp >= 0 ? '+' : '−') + (Math.abs(e.cp) / 100).toFixed(1);

// ---------- Sincronización y cola de análisis ----------
const sync = { busy: false, queue: [], current: null, pct: 0, error: null };
function renderSync() {
  const el = $('#sync');
  if (sync.current) {
    const left = sync.queue.length + 1;
    el.innerHTML = `<span>Analizando${left > 1 ? ' (' + left + ')' : ''}</span><span class="bar"><i style="width:${Math.round(sync.pct * 100)}%"></i></span>`;
  } else if (sync.busy) el.textContent = 'Buscando partidas…';
  else el.textContent = '';
}
async function refreshGames({ silent = false } = {}) {
  const u = store.settings.username; if (!u || sync.busy) return;
  sync.busy = true; sync.error = null; renderSync();
  try {
    const games = await fetchRecentGames(u, 2);
    let added = 0;
    for (const g of games) { delete g.headers; if (!store.games[g.id]) { store.games[g.id] = g; added++; } }
    store.saveGames();
    if (!silent) toast(added ? `${added} partida${added > 1 ? 's' : ''} nueva${added > 1 ? 's' : ''}` : 'No hay partidas nuevas');
    if (store.settings.auto) queueUnanalysed(8);
  } catch (e) {
    sync.error = e.message || String(e);
    if (!silent) toast(navigator.onLine ? 'No he podido descargar tus partidas: ' + sync.error : 'Sin conexión');
  } finally { sync.busy = false; renderSync(); rerender(['', 'partidas']); }
}
function queueUnanalysed(max) {
  const pending = sortedGames().filter(g => !store.reports[g.id] && !sync.queue.includes(g.id) && sync.current !== g.id).slice(0, max);
  for (const g of pending) sync.queue.push(g.id);
  runQueue();
}
function enqueue(id, front = true) {
  if (store.reports[id] || sync.current === id) return;
  sync.queue = sync.queue.filter(x => x !== id);
  front ? sync.queue.unshift(id) : sync.queue.push(id);
  runQueue();
}
let running = false;
async function runQueue() {
  if (running) return; running = true;
  const engine = getEngine();
  while (sync.queue.length) {
    const id = sync.queue.shift(); const g = store.games[id];
    if (!g || store.reports[id]) continue;
    sync.current = id; sync.pct = 0; renderSync(); emit('progress', id);
    try {
      const rep = await analyseGame(g, engine, { strength: store.settings.strength, onProgress: p => { sync.pct = p; renderSync(); emit('progress', id); } });
      store.reports[id] = rep; store.saveReports();
      checkNewMissions();
    } catch (e) { console.error(e); toast('Error al analizar una partida'); }
    sync.current = null; renderSync(); emit('done', id);
  }
  running = false; rerender(['', 'partidas', 'misiones']);
}
// Da la recompensa de las misiones que se acaban de cumplir (las que aún no constaban como hechas).
function checkNewMissions() {
  for (const st of missionStatus(store)) {
    if (st.state === 'done' && !store.progress.missions[st.m.id]?.done) {
      store.progress.missions[st.m.id] = { ...(store.progress.missions[st.m.id] || {}), done: Date.now() };
      store.addXp(100);
      toast(`¡Misión cumplida: ${st.m.title}! +100 XP`, 5000);
    }
  }
}
const listeners = new Set();
const emit = (type, id) => listeners.forEach(f => f(type, id));

// ---------- Router ----------
const routes = {
  '': viewHome, partidas: viewGames, partida: viewGame, lecciones: viewLessons, leccion: viewLesson,
  misiones: viewMissions, practica: viewPractice, ajustes: viewSettings, tactica: viewTactics, finales: viewEndgames
};
let currentTab = '', currentName = '';
function route() {
  cleanup?.(); cleanup = null; listeners.clear();
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/');
  const fn = routes[name] || viewHome; currentName = routes[name] ? name : '';
  currentTab = { '': 'inicio', partida: 'partidas', leccion: 'lecciones', practica: 'lecciones', tactica: 'lecciones', finales: 'lecciones' }[name] ?? name;
  document.querySelectorAll('nav.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === currentTab));
  view.classList.remove('wide');
  fn(...args.map(decodeURIComponent));
  window.scrollTo(0, 0);
}
function rerender(names) { if (names.includes(currentName) && !document.querySelector('.board-wrap .sel')) { const y = scrollY; route(); scrollTo(0, y); } }

// ---------- Inicio ----------
function viewHome() {
  const s = store.settings;
  if (!s.username) return viewWelcome();
  const lv = level(store.progress.xp || 0);
  const games = sortedGames();
  const last = games[0];
  const ms = missionStatus(store);
  const active = ms.filter(x => x.state === 'active');
  const nextLesson = LESSONS.find(l => !store.progress.lessons[l.id]?.done);
  const pending = practiceItems().length;
  const reps = games.filter(g => store.reports[g.id]).slice(0, 20).map(g => store.reports[g.id].stats);
  view.innerHTML = `
  <section class="hero">
    <h1>Hola, ${esc(s.username)}</h1>
    <div class="lv">Nivel ${lv.lv} <span class="xp"><i style="width:${Math.round(lv.into / lv.need * 100)}%"></i></span> <span class="small">${lv.into}/${lv.need} XP</span></div>
    <div class="ratings"><span id="ratings" style="display:contents">${ratingsHtml()}</span><div><b>${puzzleRating()}</b>Problemas</div><div><b>${streak()}</b>Días de racha</div></div>
  </section>
  ${dailyCard(pending)}
  ${sync.error ? `<div class="err">No he podido conectar con chess.com: ${esc(sync.error)} <br><a href="#/partidas">Puedes importar una partida pegando su PGN.</a></div>` : ''}
  ${last ? lastGameCard(last) : `<div class="card empty"><img src="pieces/wP.svg" alt=""><p>Todavía no tengo partidas tuyas.</p><button class="btn" id="sync-now">Buscar mis partidas</button></div>`}
  ${active.length ? `<div class="card"><h2>Misiones activas <a class="more" href="#/misiones">Ver todas</a></h2><div class="list">${active.slice(0, 3).map(missionHtml).join('')}</div></div>` : ''}
  ${nextLesson ? `<div class="card"><h2>Siguiente lección</h2>${lessonItem(nextLesson)}</div>` : ''}
  ${pending ? `<a class="item" href="#/practica" style="margin-bottom:14px"><span class="ic"><img src="pieces/bK.svg" alt=""></span><div><h3>Practica tus errores</h3><p>${pending} posiciones de tus partidas donde había algo mejor.</p></div><span class="check">Empezar ›</span></a>` : ''}
  ${reps.length >= 3 ? patternsCard(reps) : ''}`;
  $('#sync-now')?.addEventListener('click', () => refreshGames());
  loadRatings();
}
function ratingsHtml() {
  if (!statsCache) return '';
  const items = [['chess_rapid', 'Rápidas'], ['chess_blitz', 'Blitz'], ['chess_bullet', 'Bullet'], ['chess_daily', 'Diarias']]
    .filter(([k]) => statsCache[k]?.last).map(([k, n]) => `<div><b>${esc(statsCache[k].last.rating)}</b>${n}</div>`);
  return items.join('');
}
async function loadRatings() {
  if (statsCache || !store.settings.username) return;
  try { statsCache = await fetchStats(store.settings.username); const el = $('#ratings'); if (el) el.innerHTML = ratingsHtml(); } catch { }
}
function lastGameCard(g) {
  const r = store.reports[g.id];
  const st = r?.stats;
  return `<div class="card"><h2>Tu última partida <a class="more" href="#/partidas">Todas</a></h2>
  <ul class="games">${gameRow(g)}</ul>
  ${st ? `<p class="small">${summaryLine(st)}</p>` : sync.current === g.id ? `<p class="small muted">Analizando…</p>` : ''}
  <a class="btn" href="#/partida/${encodeURIComponent(g.id)}">${r ? 'Revisar partida' : 'Analizar partida'}</a></div>`;
}
function summaryLine(st) {
  const parts = [];
  if (st.blunders) parts.push(`${st.blunders} error${st.blunders > 1 ? 'es' : ''} grave${st.blunders > 1 ? 's' : ''}`);
  if (st.mistakes) parts.push(`${st.mistakes} error${st.mistakes > 1 ? 'es' : ''}`);
  if (st.hanging) parts.push(`${st.hanging} pieza${st.hanging > 1 ? 's' : ''} colgada${st.hanging > 1 ? 's' : ''}`);
  if (st.missedFree) parts.push(`${st.missedFree} ocasión${st.missedFree > 1 ? 'es' : ''} de ganar material sin aprovechar`);
  return parts.length ? 'En esta partida: ' + parts.join(', ') + '.' : '¡Sin errores importantes! Muy bien.';
}
function patternsCard(reps) {
  const n = reps.length, avg = k => reps.reduce((a, s) => a + (s[k] || 0), 0) / n;
  const acc = Math.round(reps.reduce((a, s) => a + (s.accuracy || 0), 0) / n);
  const rows = [
    ['Piezas colgadas por partida', avg('hanging'), 'colgadas'],
    ['Errores graves por partida', avg('blunders'), 'valor'],
    ['Material gratis sin cobrar', avg('missedFree'), 'colgadas'],
    ['Mates permitidos', avg('allowedMate'), 'rey'],
    ['Mates que no viste', avg('missedMate'), 'mates']
  ];
  const max = Math.max(1, ...rows.map(r => r[1]));
  const worst = rows.slice().sort((a, b) => b[1] - a[1])[0];
  const wl = LESSONS.find(l => l.id === worst[2]);
  return `<div class="card"><h2>Tus patrones (últimas ${n} partidas)</h2>
  <p>Precisión media: <strong>${acc}%</strong></p>
  <div class="bars">${rows.map(([t, v]) => `<div class="b"><span>${t}</span><span class="v">${v.toFixed(1)}</span><span class="t"><i style="width:${v / max * 100}%"></i></span></div>`).join('')}</div>
  ${worst[1] > 0 && wl ? `<p class="small" style="margin-top:12px">Lo que más te está costando: <strong>${worst[0].toLowerCase()}</strong>. Te ayudará la lección <a href="#/leccion/${wl.id}">${esc(wl.title)}</a>.</p>` : ''}</div>`;
}
function viewWelcome() {
  view.innerHTML = `
  <section class="hero"><h1>Mejora en ajedrez, partida a partida</h1>
  <p>Analizo tus partidas de chess.com con Stockfish, te explico tus errores y te propongo lecciones y misiones para aplicarlas.</p></section>
  <form class="card" id="f-user">
    <div class="field"><label for="username">Tu usuario de chess.com</label>
    <input type="text" id="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="p. ej. magnuscarlsen" required></div>
    <p class="small muted">No necesito tu contraseña: chess.com publica las partidas de cada usuario en su API pública.</p>
    <button class="btn" type="submit">Empezar</button>
  </form>`;
  $('#f-user').addEventListener('submit', e => {
    e.preventDefault();
    const u = $('#username').value.trim(); if (!u) return;
    store.settings.username = u; store.saveSettings(); statsCache = null;
    location.hash = '#/'; route(); refreshGames();
  });
}

// ---------- Partidas ----------
function gameRow(g) {
  const st = store.reports[g.id]?.stats;
  const pills = st ? `${st.blunders ? `<span class="pill blunder">${st.blunders}??</span>` : ''}${st.mistakes ? `<span class="pill mistake">${st.mistakes}?</span>` : ''}` : '';
  const right = st ? `${st.accuracy ?? '–'}%<small>precisión</small>` : sync.current === g.id ? `<small>analizando ${Math.round(sync.pct * 100)}%</small>` : sync.queue.includes(g.id) ? '<small>en cola</small>' : '<small>sin analizar</small>';
  return `<li><a href="#/partida/${encodeURIComponent(g.id)}">
    <span class="res ${g.result}" aria-label="${resWord(g.result)}">${resLetter(g.result)}</span>
    <span><div class="who">${g.myColor === 'w' ? '⚪' : '⚫'} vs ${esc(g.opp.name)} ${g.opp.rating ? `(${esc(g.opp.rating)})` : ''}</div>
    <div class="meta">${esc(TC[g.timeClass] || g.timeControl || 'Importada')} · ${fmtDate(g.end)} · ${Math.ceil(g.uci.length / 2)} jugadas${g.reason ? ' · ' + esc(g.reason) : ''} ${pills}</div></span>
    <span class="acc">${right}</span></a></li>`;
}
function viewGames() {
  const games = sortedGames();
  const unanalysed = games.filter(g => !store.reports[g.id]).length;
  view.innerHTML = `
  <div class="row" style="margin-bottom:12px"><h1 class="grow" style="margin:0">Partidas</h1>
  <button class="btn small ghost" id="refresh" ${!store.settings.username ? 'disabled' : ''}>Actualizar</button></div>
  ${unanalysed ? `<div class="card row"><span class="grow small">${unanalysed} partida${unanalysed > 1 ? 's' : ''} sin analizar.</span><button class="btn small" id="analyse-all">Analizar todas</button></div>` : ''}
  ${games.length ? `<ul class="games">${games.map(gameRow).join('')}</ul>` : `<div class="empty"><img src="pieces/wP.svg" alt=""><p>No hay partidas todavía.</p></div>`}
  <details class="card" style="margin-top:20px"><summary>Importar una partida (PGN)</summary>
    <p class="small muted">En la app de chess.com: abre la partida → Compartir → PGN → Copiar. Pégalo aquí.</p>
    <textarea id="pgn" aria-label="PGN de la partida" placeholder='[Event "Live Chess"]&#10;1. e4 e5 2. Nf3 ...'></textarea>
    <button class="btn" id="import" style="margin-top:10px">Importar y analizar</button>
  </details>`;
  $('#refresh').addEventListener('click', () => refreshGames());
  $('#analyse-all')?.addEventListener('click', () => { queueUnanalysed(500); toast('Analizando en segundo plano. Deja la app abierta.'); route(); });
  $('#import').addEventListener('click', () => {
    try {
      const g = fromPgnText($('#pgn').value, store.settings.username);
      store.games[g.id] = g; store.saveGames(); enqueue(g.id);
      location.hash = '#/partida/' + encodeURIComponent(g.id);
    } catch (e) { toast('No he podido leer ese PGN: ' + e.message); }
  });
  listeners.add(() => { const ul = $('.games'); if (ul) ul.innerHTML = sortedGames().map(gameRow).join(''); });
}

// ---------- Revisión de una partida ----------
function viewGame(id) {
  const g = store.games[id];
  if (!g) { view.innerHTML = '<p>No encuentro esa partida.</p><a class="btn" href="#/partidas">Volver</a>'; return; }
  const rep = store.reports[id];
  view.classList.add('wide');
  const fens = positions(g);
  const oppTop = `<div class="players"><span><b>${esc(g.opp.name)}</b> ${g.opp.rating ? '(' + esc(g.opp.rating) + ')' : ''}</span><span class="muted">${esc(TC[g.timeClass] || '')} · ${fmtDate(g.end)}</span></div>`;
  const meBottom = `<div class="players"><span><b>${esc(g.me.name)}</b> ${g.me.rating ? '(' + esc(g.me.rating) + ')' : ''}</span><span><span class="res ${g.result}" style="display:inline-grid;width:auto;height:auto;padding:2px 8px;font-size:13px">${resWord(g.result)}</span></span></div>`;
  view.innerHTML = `
  <div class="review">
    <div>${oppTop}<div id="board"></div>${meBottom}
      <div class="nav"><button id="b-first" aria-label="Inicio">${ICON.first}</button><button id="b-prev" aria-label="Anterior">${ICON.prev}</button><button id="b-next" aria-label="Siguiente">${ICON.next}</button><button id="b-last" aria-label="Final">${ICON.last}</button></div>
    </div>
    <div id="side"></div>
  </div>`;
  const board = createBoard($('#board'), { orientation: g.myColor });
  let ply = 0;
  const side = $('#side');

  if (!rep) {
    const show = () => {
      const isCur = sync.current === id, queued = sync.queue.includes(id);
      side.innerHTML = `<div class="card"><h2>Partida sin analizar</h2>
        ${isCur ? `<p>Stockfish está revisando cada jugada…</p><div class="progress"><i style="width:${Math.round(sync.pct * 100)}%"></i></div>`
          : queued ? `<p>En cola: se analizará en cuanto terminen las anteriores.</p><button class="btn" id="go">Analizar ahora</button>`
          : `<p>El análisis se hace en tu propio teléfono y tarda alrededor de un minuto.</p><button class="btn" id="go">Analizar</button>`}
        </div>${g.url ? `<p class="small"><a href="${esc(g.url)}" target="_blank" rel="noopener">Ver en chess.com</a></p>` : ''}`;
      $('#go')?.addEventListener('click', () => { enqueue(id); show(); });
    };
    show();
    listeners.add((type, gid) => { if (gid !== id) return; if (type === 'done') viewGame(id); else show(); });
    let p = 0;
    const draw = () => board.set(fens[p], { last: p ? { from: g.uci[p - 1].slice(0, 2), to: g.uci[p - 1].slice(2, 4) } : null });
    const go = n => { p = Math.max(0, Math.min(fens.length - 1, n)); draw(); };
    bindNav(go, () => p, fens.length - 1);
    draw();
    return;
  }

  const evals = unpackEvals(rep);
  const myIdx = rep.moves.map((m, i) => ({ m, i })).filter(x => fens[x.i].split(' ')[1] === g.myColor);
  const st = rep.stats;
  const cnt = (who, c) => rep.moves.filter((m, i) => (fens[i].split(' ')[1] === g.myColor) === (who === 'me') && m.cls === c).length;
  side.innerHTML = `
    <div class="card">
      <div class="summary">
        <span></span><span class="h">Tú</span><span class="h">Rival</span>
        <span>Precisión</span><span class="n">${st.accuracy ?? '–'}%</span><span class="n">${st.oppAccuracy ?? '–'}%</span>
        ${['best', 'inaccuracy', 'mistake', 'blunder'].map(c => `<span class="lbl" style="--dotc:var(--c-${c})">${PLURAL[c]}</span><span class="n">${cnt('me', c)}</span><span class="n">${cnt('opp', c)}</span>`).join('')}
      </div>
      <p class="small" style="margin-top:10px">${summaryLine(st)}</p>
      <button class="btn small" id="next-err">Ir a tu primer error</button>
    </div>
    <div class="info" id="info"></div>
    <div class="card" style="margin-top:14px"><svg class="graph" id="graph" role="img" aria-label="Gráfica de la evaluación"></svg>
      <div class="legend"><span class="g">Mejor jugada</span><span class="r">Respuesta del rival</span></div></div>
    <div class="card"><h2>Jugadas</h2><div class="moves" id="moves"></div></div>
    ${g.url ? `<p class="small"><a href="${esc(g.url)}" target="_blank" rel="noopener">Ver en chess.com</a></p>` : ''}`;

  // Lista de jugadas
  const movesEl = $('#moves');
  let mh = '';
  for (let i = 0; i < g.san.length; i++) {
    const startBlack = fens[0].split(' ')[1] === 'b';
    const k = i + (startBlack ? 1 : 0);
    if (k % 2 === 0) mh += `<span class="no">${k / 2 + 1}.</span>`;
    else if (i === 0) mh += `<span class="no">1.</span><span></span>`;
    const m = rep.moves[i];
    mh += `<button data-p="${i + 1}" class="${m.cls}">${esc(g.san[i])}${CLS[m.cls].sym && m.cls !== 'best' ? CLS[m.cls].sym : ''}</button>`;
  }
  movesEl.innerHTML = mh;
  movesEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.p); });

  // Gráfica
  const svg = $('#graph');
  const drawGraph = () => {
    const w = svg.clientWidth || 300, h = 90, n = evals.length - 1 || 1;
    const pts = evals.map((e, i) => [i / n * w, h - whiteWin(e) / 100 * h]);
    const area = `M0,${h} ` + pts.map(p => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${w},${h} Z`;
    const dots = rep.moves.map((m, i) => (fens[i].split(' ')[1] === g.myColor && (m.cls === 'blunder' || m.cls === 'mistake'))
      ? `<circle cx="${pts[i + 1][0]}" cy="${pts[i + 1][1]}" r="4" fill="var(--c-${m.cls})" stroke="#fff" stroke-width="1.5"/>` : '').join('');
    const x = ply / n * w;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<rect width="${w}" height="${h}" fill="#3a3530"/><path d="${area}" fill="#f4f0e8"/><line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}" stroke="#999" stroke-dasharray="3 3"/>${dots}<line x1="${x}" x2="${x}" y1="0" y2="${h}" stroke="var(--accent)" stroke-width="2"/>`;
  };
  const ro = new ResizeObserver(drawGraph); ro.observe(svg);
  svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * (evals.length - 1))); });
  cleanup = () => ro.disconnect();

  function draw() {
    const last = ply ? { from: g.uci[ply - 1].slice(0, 2), to: g.uci[ply - 1].slice(2, 4) } : null;
    const m = ply ? rep.moves[ply - 1] : null;
    const arrows = [];
    if (m && ['inaccuracy', 'mistake', 'blunder'].includes(m.cls)) {
      const b = evals[ply - 1].best; if (b) arrows.push({ from: b.slice(0, 2), to: b.slice(2, 4), color: 'green' });
      const r = evals[ply].pv[0]; if (r) arrows.push({ from: r.slice(0, 2), to: r.slice(2, 4), color: 'red' });
    }
    board.set(fens[ply], { last, arrows, badge: m && m.cls !== 'good' ? { sq: last.to, cls: m.cls, sym: CLS[m.cls].sym } : null });
    const info = $('#info');
    if (!m) { info.className = 'info'; info.innerHTML = `<div class="mv">Posición inicial</div><p class="muted">Usa las flechas o toca una jugada. Los errores aparecen en color.</p>`; }
    else {
      const no = Math.floor((ply - 1 + (fens[0].split(' ')[1] === 'b' ? 1 : 0)) / 2) + 1;
      const mover = fens[ply - 1].split(' ')[1];
      const mine = mover === g.myColor;
      info.className = 'info ' + m.cls;
      info.innerHTML = `<span class="ev">${evalText(evals[ply])}</span>
        <div class="mv">${no}${mover === 'w' ? '.' : '…'} ${esc(g.san[ply - 1])}</div>
        <div class="lab">${CLS[m.cls].label}${mine ? '' : ' del rival'}</div>
        ${m.text ? `<p>${esc(m.text)}</p>` : ''}
        ${mine && ['mistake', 'blunder'].includes(m.cls) && evals[ply - 1].best ? `<button class="btn small ghost" id="practice">Practicar esta posición</button>` : ''}`;
      $('#practice')?.addEventListener('click', () => { location.hash = `#/practica/${encodeURIComponent(id)}/${ply - 1}`; });
    }
    movesEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.p === ply));
    // Desplaza solo la lista de jugadas, nunca la página
    const on = movesEl.querySelector('button.on');
    if (on) {
      const r = on.getBoundingClientRect(), box = movesEl.getBoundingClientRect();
      if (r.top < box.top) movesEl.scrollTop -= box.top - r.top;
      else if (r.bottom > box.bottom) movesEl.scrollTop += r.bottom - box.bottom;
    }
    drawGraph();
  }
  function go(n) { ply = Math.max(0, Math.min(fens.length - 1, n)); draw(); }
  bindNav(go, () => ply, fens.length - 1);
  $('#next-err').addEventListener('click', () => {
    const nxt = myIdx.find(x => x.i + 1 > ply && ['mistake', 'blunder'].includes(x.m.cls)) || myIdx.find(x => ['mistake', 'blunder'].includes(x.m.cls));
    if (nxt) { go(nxt.i + 1); $('#board').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#next-err').textContent = 'Siguiente error'; }
    else toast('No cometiste errores ni errores graves. ¡Bien jugado!');
  });
  draw();
}
function bindNav(go, cur, max) {
  $('#b-first').onclick = () => go(0); $('#b-prev').onclick = () => go(cur() - 1);
  $('#b-next').onclick = () => go(cur() + 1); $('#b-last').onclick = () => go(max);
  const key = e => { if (e.target.matches('input,textarea')) return; if (e.key === 'ArrowLeft') go(cur() - 1); if (e.key === 'ArrowRight') go(cur() + 1); };
  document.addEventListener('keydown', key);
  const prev = cleanup; cleanup = () => { prev?.(); document.removeEventListener('keydown', key); };
}

// ---------- Lecciones ----------
function lessonItem(l) {
  const p = store.progress.lessons[l.id];
  return `<a class="item" href="#/leccion/${l.id}"><span class="ic"><img src="pieces/${LESSON_ICON[l.id] || 'wP'}.svg" alt=""></span>
    <div><h3>${esc(l.title)}</h3><p>${esc(l.summary)}</p></div>${p?.done ? '<span class="check">Hecha ✓</span>' : '<span class="check" style="color:var(--accent)">›</span>'}</a>`;
}
function dailyCard(pending) {
  const tasks = dailyTasks(pending > 0);
  const done = tasks.filter(t => t.n >= t.target).length;
  return `<div class="card"><h2>Entrenamiento de hoy <span class="more" style="color:var(--mute)">${done}/${tasks.length}</span></h2>
  <div class="list">${tasks.map(t => `<a class="task ${t.n >= t.target ? 'done' : ''}" href="${t.href}"><span class="tick">${t.n >= t.target ? '✓' : ''}</span><span class="grow">${esc(t.label)}</span><span class="small muted">${t.target > 1 ? `${t.n}/${t.target}` : ''}</span></a>`).join('')}</div>
  <p class="small muted" style="margin:10px 0 0">Completa al menos dos de las tres primeras cada día para mantener la racha.</p></div>`;
}
function viewLessons() {
  const lv = currentLevel(LESSONS);
  const pending = practiceItems().length;
  const drills = LESSONS.flatMap(l => l.exercises.filter(e => e.type === 'drill')).length;
  view.innerHTML = `<h1>Estudiar</h1>
  <section class="hero" style="margin-top:8px">
    <div class="small" style="opacity:.9">Tu nivel de estudio</div>
    <h2 style="color:#fff;font-size:28px;margin:2px 0 6px">Nivel ${lv.n}: ${esc(lv.name)}</h2>
    <p style="margin:0 0 10px">${esc(lv.about)} Para jugadores de ${lv.range}.</p>
    <div class="ratings"><div><b>${lv.done}/${lv.total}</b>Lecciones</div><div><b>${puzzleRating()}</b>Problemas (meta ${lv.target})</div></div>
  </section>
  ${dailyCard(pending)}
  <div class="grid2">
    <a class="item" href="#/tactica"><span class="ic"><img src="pieces/wN.svg" alt=""></span><div><h3>Problemas tácticos</h3><p>${puzzleRating()} de rating · se adaptan a ti</p></div><span class="check" style="color:var(--accent)">›</span></a>
    <a class="item" href="#/practica"><span class="ic"><img src="pieces/bK.svg" alt=""></span><div><h3>Tus errores</h3><p>${pending ? pending + ' posiciones de tus partidas' : 'Analiza partidas para generarlos'}</p></div><span class="check" style="color:var(--accent)">›</span></a>
    <a class="item" href="#/finales"><span class="ic"><img src="pieces/wR.svg" alt=""></span><div><h3>Finales contra Stockfish</h3><p>${drills} prácticas de mates y coronación</p></div><span class="check" style="color:var(--accent)">›</span></a>
  </div>
  ${LEVELS.map(L => {
    const ls = LESSONS.filter(l => l.level === L.n);
    const d = ls.filter(l => store.progress.lessons[l.id]?.done).length;
    return `<h2 style="margin-top:26px">Nivel ${L.n}: ${esc(L.name)} <span class="small muted" style="font-weight:400">${L.range} · ${d}/${ls.length}</span></h2>
      <p class="small muted" style="margin-top:0">${esc(L.about)}</p><div class="list">${ls.map(lessonItem).join('')}</div>`;
  }).join('')}`;
}
function viewTactics(theme) {
  const themes = theme ? [theme] : null;
  view.innerHTML = `<a href="#/lecciones" class="small muted">‹ Estudiar</a>
  <div class="row" style="margin:8px 0"><h1 class="grow" style="margin:0">Problemas</h1><div class="acc"><span id="prt">${puzzleRating()}</span><small>tu rating</small></div></div>
  <div class="chips scroll">${['', ...Object.keys(THEME_NAME)].map(t => `<a class="chip ${t === (theme || '') ? 'on' : ''}" href="#/tactica${t ? '/' + t : ''}">${t ? esc(THEME_NAME[t]) : 'Todos'}</a>`).join('')}</div>
  <div class="card" id="pz"><p class="muted">Cargando problemas…</p></div>
  <p class="small muted">Problemas de la base de datos pública de Lichess (dominio público), elegidos según tu rating.</p>`;
  const host = $('#pz');
  const next = async () => {
    let pz; try { pz = await pickPuzzle(themes); } catch { host.innerHTML = '<p class="err">No he podido cargar los problemas. Revisa la conexión.</p>'; return; }
    host.innerHTML = `<div class="ex-head"><span class="small muted">Problema ${pz.rating} · ${esc(pz.themes.filter(t => THEME_NAME[t]).map(t => THEME_NAME[t]).slice(0, 2).join(', ') || 'Táctica')}</span></div><div id="pzi"></div><div id="pzn"></div>`;
    runPuzzle($('#pzi'), pz, ({ win, delta }) => {
      $('#prt').textContent = puzzleRating(); checkNewMissions();
      $('#pzn').innerHTML = `<p class="small ${win ? '' : 'muted'}">${delta >= 0 ? '+' : ''}${delta} puntos · <a href="https://lichess.org/training/${encodeURIComponent(pz.id)}" target="_blank" rel="noopener">ver en Lichess</a></p><button class="btn" id="pznext">Siguiente problema</button>`;
      $('#pznext').onclick = next;
    });
  };
  next();
}
function viewEndgames() {
  const list = LESSONS.flatMap(l => l.exercises.filter(e => e.type === 'drill').map(e => ({ l, e })));
  view.innerHTML = `<a href="#/lecciones" class="small muted">‹ Estudiar</a><h1 style="margin-top:8px">Finales contra Stockfish</h1>
  <p class="muted">Juega la posición contra el motor hasta conseguir el objetivo. Repítelos hasta que te salgan sin pensar.</p>
  <div class="list" id="dl">${list.map(({ l, e }, i) => `<button class="item" data-i="${i}" style="border:0;text-align:left;cursor:pointer;width:100%"><span class="ic"><img src="pieces/${e.goal === 'promote' ? 'wP' : e.fen.includes('Q') ? 'wQ' : 'wR'}.svg" alt=""></span><div><h3>${esc(l.title.replace('Practica: ', ''))}</h3><p>${esc(e.prompt)}</p></div><span class="check" style="color:var(--accent)">›</span></button>`).join('')}</div>
  <div class="card ex" id="dx" hidden></div>`;
  $('#dl').addEventListener('click', ev => {
    const b = ev.target.closest('[data-i]'); if (!b) return;
    const { e } = list[+b.dataset.i]; const host = $('#dx'); host.hidden = false;
    runDrill(host, e, () => { store.addXp(20); toast('+20 XP'); host.hidden = true; checkNewMissions(); });
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
function viewLesson(id) {
  const L = LESSONS.find(l => l.id === id);
  if (!L) { view.innerHTML = '<p>No encuentro esa lección.</p>'; return; }
  const prog = store.progress.lessons[id] ||= { ex: [] };
  view.innerHTML = `<a href="#/lecciones" class="small muted">‹ Estudiar</a><h1 style="margin-top:8px">${esc(L.title)}</h1>
  <div class="lesson-body">${L.body}</div>
  <div class="card ex" id="ex"></div>
  <div id="ms"></div>`;
  view.querySelectorAll('.pc').forEach(el => el.style.backgroundImage = `url(pieces/${el.dataset.p}.svg)`);
  const msHtml = () => {
    const list = missionStatus(store).filter(s => s.m.lesson === id);
    return list.length ? `<h2 style="margin-top:24px">Misiones de esta lección</h2><p class="small muted">${prog.done ? 'Ya están activas: se cumplen solas al analizar tus próximas partidas.' : 'Se activan al terminar los ejercicios.'}</p><div class="list">${list.map(missionHtml).join('')}</div>` : '';
  };
  $('#ms').innerHTML = msHtml();
  let k = prog.done ? L.exercises.length : Math.min(prog.ex.length, L.exercises.length);
  const host = $('#ex');
  const finish = () => {
    if (!prog.done) {
      prog.done = Date.now(); store.addXp(50);
      toast(`Lección completada: +50 XP. ¡Misiones nuevas activadas!`, 4500);
    }
    store.saveProgress();
    host.innerHTML = `<h2>¡Lección completada!</h2><p>Ahora toca aplicarlo en tus partidas. Las misiones de abajo se comprobarán solas cuando analices tus próximas partidas.</p>
    <div class="row"><button class="btn ghost" id="redo">Repetir ejercicios</button>${nextL ? `<a class="btn" href="#/leccion/${nextL.id}">Siguiente lección</a>` : ''}</div>`;
    $('#redo').onclick = () => { k = 0; show(); };
    $('#ms').innerHTML = msHtml();
  };
  const idx = LESSONS.indexOf(L), nextL = LESSONS[idx + 1];
  const show = () => {
    if (k >= L.exercises.length) return finish();
    const ex = L.exercises[k];
    host.innerHTML = `<div class="ex-head"><h2 style="margin:0">Ejercicio</h2><span class="step">${k + 1} de ${L.exercises.length}</span></div><div id="exbody"></div>`;
    runExercise($('#exbody'), ex, () => {
      if (!prog.ex.includes(k)) { prog.ex.push(k); store.addXp(10); }
      bumpDaily('ex'); checkNewMissions();
      store.saveProgress(); k++; show();
    });
  };
  show();
}

// Ejercicio de lección: puzzle, buena jugada o pregunta.
function runExercise(host, ex, onDone) {
  if (ex.type === 'drill') return runDrill(host, ex, onDone);
  if (ex.type === 'line') return runLine(host, ex, onDone);
  if (ex.type === 'bank') {
    let i = 0, wins = 0;
    const one = async () => {
      if (i >= ex.count) {
        host.innerHTML = `<p class="prompt">Has resuelto ${wins} de ${ex.count} a la primera.</p><p class="small muted">Puedes seguir practicando este tema en Problemas.</p><button class="btn" id="cont">Continuar</button>`;
        $('#cont', host).onclick = onDone; return;
      }
      let pz; try { pz = await pickPuzzle(ex.themes); } catch { host.innerHTML = '<p class="err">No he podido cargar los problemas.</p><button class="btn" id="cont">Saltar</button>'; $('#cont', host).onclick = onDone; return; }
      host.innerHTML = `<p class="small muted">${esc(ex.prompt)} Problema ${i + 1} de ${ex.count} (rating ${pz.rating}).</p><div id="bk"></div><div id="bkn"></div>`;
      runPuzzle($('#bk', host), pz, ({ win, delta }) => {
        if (win) wins++; i++; checkNewMissions();
        $('#bkn', host).innerHTML = `<p class="small muted">${delta >= 0 ? '+' : ''}${delta} puntos de rating</p><button class="btn" id="bknext">${i >= ex.count ? 'Terminar' : 'Siguiente'}</button>`;
        $('#bknext', host).onclick = one;
      });
    };
    one(); return;
  }
  if (ex.type === 'quiz') {
    host.innerHTML = `<p class="prompt">${esc(ex.q)}</p><div class="quiz">${ex.options.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="fb" id="fb"></div>`;
    host.querySelector('.quiz').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const ok = +b.dataset.i === ex.correct;
      b.classList.add(ok ? 'ok' : 'no');
      const fb = $('#fb', host);
      if (ok) { fb.className = 'fb ok'; fb.innerHTML = `¡Correcto! <span style="font-weight:400">${esc(ex.why)}</span><br><button class="btn" style="margin-top:10px" id="cont">Continuar</button>`; $('#cont', host).onclick = onDone; host.querySelectorAll('.quiz button').forEach(x => x.disabled = true); }
      else { fb.className = 'fb no'; fb.textContent = 'No es esa. Piénsalo otra vez.'; }
    });
    return;
  }
  const c = new Chess(ex.fen);
  const me = c.turn();
  host.innerHTML = `<p class="prompt">${esc(ex.prompt)}</p><div id="xb"></div><div class="fb" id="fb"></div><div class="row"><button class="btn ghost small" id="hint">Pista</button><button class="btn ghost small" id="sol" hidden>Ver solución</button></div>`;
  let step = 0, fails = 0;
  const fb = $('#fb', host);
  const board = createBoard($('#xb', host), { orientation: me, interactive: true, onMove });
  board.set(c.fen());
  function onMove(mv) {
    const s = ex.steps[step];
    const uci = mv.from + mv.to + (mv.promotion || '');
    const test = new Chess(c.fen()); let res; try { res = test.move(mv); } catch { return; }
    const ok = s.accept.some(a => a === uci || a.slice(0, 4) === uci.slice(0, 4)) || (ex.type === 'puzzle' && test.isCheckmate());
    if (!ok) {
      fails++;
      board.set(test.fen(), { last: mv, marks: { [mv.to]: 'bad' } });
      const wrap = $('#xb', host); wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
      fb.className = 'fb no'; fb.textContent = 'No es esa. Vuelve a intentarlo.';
      setTimeout(() => board.set(c.fen()), 700);
      if (fails >= 2) $('#sol', host).hidden = false;
      return;
    }
    c.move(mv);
    board.set(c.fen(), { last: mv, marks: { [mv.to]: 'ok' } });
    if (s.reply && step < ex.steps.length - 1) {
      board.setInteractive(false);
      fb.className = 'fb ok'; fb.textContent = '¡Bien! Sigue…';
      setTimeout(() => {
        const r = c.move({ from: s.reply.slice(0, 2), to: s.reply.slice(2, 4), promotion: s.reply[4] });
        board.set(c.fen(), { last: r }); board.setInteractive(true); step++;
      }, 600);
      return;
    }
    board.setInteractive(false);
    fb.className = 'fb ok';
    fb.innerHTML = `${c.isCheckmate() ? '¡Jaque mate!' : '¡Correcto!'} <br><button class="btn" style="margin-top:10px" id="cont">Continuar</button>`;
    $('#cont', host).onclick = onDone;
    $('#hint', host).hidden = true; $('#sol', host).hidden = true;
  }
  $('#hint', host).onclick = () => { fb.className = 'fb'; fb.textContent = ex.hint || 'Mira primero los jaques y las capturas.'; };
  $('#sol', host).onclick = () => {
    const m = ex.steps[step].main;
    board.set(c.fen(), { arrows: [{ from: m.slice(0, 2), to: m.slice(2, 4), color: 'green' }] });
    fb.className = 'fb'; fb.textContent = 'La flecha verde muestra la jugada. Hazla en el tablero.';
  };
}

// ---------- Practica tus errores ----------
function practiceItems() {
  const out = [];
  for (const g of sortedGames()) {
    const r = store.reports[g.id]; if (!r) continue;
    const evals = r.evals;
    let fens = null;
    r.moves.forEach((m, i) => {
      if (!['mistake', 'blunder'].includes(m.cls)) return;
      const isMine = (i % 2 === 0) === ((g.startFen ? g.startFen.split(' ')[1] : 'w') === g.myColor);
      if (!isMine || !evals[i][2]) return;
      const key = g.id + ':' + i;
      if (store.progress.mistakesSolved[key]) return;
      out.push({ g, i, key });
    });
  }
  return out;
}
function viewPractice(gid, plyStr) {
  let items = practiceItems();
  let item;
  if (gid != null && store.games[gid]) item = { g: store.games[gid], i: +plyStr, key: gid + ':' + plyStr };
  else item = items[0];
  if (!item) {
    view.innerHTML = `<a href="#/lecciones" class="small muted">‹ Lecciones</a><h1 style="margin-top:8px">Practica tus errores</h1><div class="card empty"><img src="pieces/wK.svg" alt=""><p>${Object.keys(store.reports).length ? '¡No tienes errores pendientes de practicar! Analiza más partidas para generar ejercicios nuevos.' : 'Cuando analice tus partidas, aquí aparecerán las posiciones donde te equivocaste para que encuentres la buena jugada.'}</p><a class="btn" href="#/partidas">Ir a mis partidas</a></div>`;
    return;
  }
  const { g, i } = item;
  const r = store.reports[g.id];
  const fens = positions(g);
  const fen = fens[i];
  const evals = unpackEvals(r);
  const best = evals[i].best;
  const played = g.uci[i];
  const c = new Chess(fen);
  const me = c.turn();
  const no = Math.floor((i + (fens[0].split(' ')[1] === 'b' ? 1 : 0)) / 2) + 1;
  view.innerHTML = `<a href="#/lecciones" class="small muted">‹ Lecciones</a><h1 style="margin-top:8px">Practica tus errores</h1>
  <p class="muted small">${items.length} pendiente${items.length === 1 ? '' : 's'} · Partida contra ${esc(g.opp.name)} (${fmtDate(g.end)}), jugada ${no}</p>
  <div class="card"><p class="prompt">Juegan ${me === 'w' ? 'blancas' : 'negras'}. En la partida jugaste ${esc(g.san[i])} y fue ${r.moves[i].cls === 'blunder' ? 'un error grave' : 'un error'}. ¿Qué era mejor?</p>
  <div id="pb"></div><div class="fb" id="fb"></div>
  <div class="row"><button class="btn ghost small" id="hint">Pista</button><button class="btn ghost small" id="sol">Ver solución</button><button class="btn ghost small" id="skip">Saltar</button></div></div>`;
  const fb = $('#fb');
  const board = createBoard($('#pb'), { orientation: me, interactive: true, onMove });
  board.set(fen, { arrows: [{ from: played.slice(0, 2), to: played.slice(2, 4), color: 'red' }] });
  let fails = 0;
  const bestWin = winFor(evals[i], me);
  const next = () => { location.hash = '#/practica'; if (gid == null) viewPractice(); };
  async function onMove(mv) {
    const uci = mv.from + mv.to + (mv.promotion || '');
    const t = new Chess(fen); try { t.move(mv); } catch { return; }
    board.set(t.fen(), { last: mv }); board.setInteractive(false);
    let ok = uci.slice(0, 4) === best.slice(0, 4) || t.isCheckmate();
    if (!ok && uci.slice(0, 4) !== played.slice(0, 4)) {
      fb.className = 'fb'; fb.textContent = 'Comprobando con Stockfish…';
      const res = await getEngine().analyse(t.fen(), { depth: 13, movetime: 1500 });
      const s = res.score || { type: 'cp', v: 0 };
      // puntuación desde el rival (le toca mover); la pasamos a mi punto de vista
      const myWin = s.type === 'mate' ? (s.v > 0 ? 0 : 100) : 100 - winPct(s.v);
      ok = myWin >= bestWin - 6;
    }
    if (ok) {
      board.set(t.fen(), { last: mv, marks: { [mv.to]: 'ok' } });
      fb.className = 'fb ok';
      fb.innerHTML = `${uci.slice(0, 4) === best.slice(0, 4) ? '¡Exacto! Esa es la mejor.' : '¡Bien! Esa también funciona.'} ${r.moves[i].text ? `<br><span style="font-weight:400">${esc(r.moves[i].text)}</span>` : ''}<br><button class="btn" style="margin-top:10px" id="cont">Siguiente</button>`;
      if (!store.progress.mistakesSolved[item.key]) { store.progress.mistakesSolved[item.key] = Date.now(); store.addXp(10); bumpDaily('errors'); }
      $('#cont').onclick = next;
    } else {
      fails++;
      board.set(t.fen(), { last: mv, marks: { [mv.to]: 'bad' } });
      fb.className = 'fb no'; fb.textContent = uci.slice(0, 4) === played.slice(0, 4) ? 'Esa es la que jugaste en la partida. ¡Busca otra!' : 'No es suficiente. Inténtalo otra vez.';
      setTimeout(() => { board.set(fen, { arrows: [{ from: played.slice(0, 2), to: played.slice(2, 4), color: 'red' }] }); board.setInteractive(true); }, 900);
    }
  }
  $('#hint').onclick = () => {
    const p = c.get(best.slice(0, 2));
    fb.className = 'fb'; fb.textContent = `Mueve ${{ p: 'un peón', n: 'un caballo', b: 'un alfil', r: 'una torre', q: 'la dama', k: 'el rey' }[p.type]}. ${new Chess(fen).move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: 'q' }).captured ? 'Hay una captura.' : ''}`;
  };
  $('#sol').onclick = () => {
    board.set(fen, { arrows: [{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'green' }] });
    fb.className = 'fb'; fb.textContent = (r.moves[i].text || '') + ' Hazla en el tablero para continuar.';
  };
  $('#skip').onclick = () => {
    if (gid == null) { items = items.filter(x => x.key !== item.key); const n = items[0]; if (n) location.hash = `#/practica/${encodeURIComponent(n.g.id)}/${n.i}`; else next(); }
    else next();
  };
}
const winFor = (e, color) => color === 'w' ? whiteWin(e) : 100 - whiteWin(e);

// ---------- Misiones ----------
function missionHtml(s) {
  const L = LESSONS.find(l => l.id === s.m.lesson);
  const pct = s.n / s.m.target * 100;
  return `<div class="mission ${s.state}">
    <div class="top2"><b>${esc(s.m.title)}</b><span class="cnt">${s.state === 'done' ? '✓ Cumplida' : s.state === 'locked' ? 'Bloqueada' : `${s.n}/${s.m.target}`}</span></div>
    <span class="small">${esc(s.m.desc)}</span>
    ${s.state === 'active' ? `<div class="progress"><i style="width:${pct}%"></i></div>` : ''}
    ${s.state === 'locked' && L ? `<span class="small muted">Se desbloquea con la lección <a href="#/leccion/${L.id}">${esc(L.title)}</a>.</span>` : ''}
  </div>`;
}
function viewMissions() {
  const ms = missionStatus(store);
  const by = st => ms.filter(x => x.state === st);
  view.innerHTML = `<h1>Misiones</h1>
  <p class="muted">Retos para aplicar lo aprendido. Se comprueban solos con tus partidas analizadas, jugadas después de activar la misión.</p>
  ${by('active').length ? `<h2>Activas</h2><div class="list">${by('active').map(missionHtml).join('')}</div>` : ''}
  ${by('locked').length ? `<h2 style="margin-top:22px">Por desbloquear</h2><div class="list">${by('locked').map(missionHtml).join('')}</div>` : ''}
  ${by('done').length ? `<h2 style="margin-top:22px">Cumplidas</h2><div class="list">${by('done').map(missionHtml).join('')}</div>` : ''}`;
}

// ---------- Ajustes ----------
function viewSettings() {
  const s = store.settings;
  view.innerHTML = `<h1>Ajustes</h1>
  <form class="card" id="f">
    <div class="field"><label for="u">Usuario de chess.com</label><input type="text" id="u" autocapitalize="none" spellcheck="false" value="${esc(s.username)}"></div>
    <div class="field"><label for="str">Profundidad del análisis</label>
      <select id="str"><option value="rapido">Rápido (menos preciso)</option><option value="normal">Normal</option><option value="profundo">Profundo (más lento)</option></select></div>
    <div class="field row"><input type="checkbox" id="auto" style="width:22px;height:22px" ${s.auto ? 'checked' : ''}><label for="auto" style="margin:0;font-weight:500">Analizar automáticamente las partidas nuevas</label></div>
    <button class="btn" type="submit">Guardar</button>
  </form>
  <div class="card"><h2>Copia de seguridad</h2>
    <p class="small muted">Tus datos se guardan solo en este dispositivo. Puedes exportarlos para pasarlos a otro.</p>
    <div class="row"><button class="btn ghost small" id="exp">Exportar datos</button><label class="btn ghost small" style="margin:0">Importar datos<input type="file" id="imp" accept=".json,application/json" hidden></label></div>
  </div>
  <div class="card"><h2>Borrar todo</h2><p class="small muted">Elimina partidas, análisis y progreso de este dispositivo.</p><button class="btn ghost small" id="reset">Borrar datos…</button><div id="confirm"></div></div>
  <footer class="credits">Análisis con <a href="https://stockfishchess.org" target="_blank" rel="noopener">Stockfish</a> (GPLv3, versión <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">stockfish.js</a>). Lógica de ajedrez: <a href="https://github.com/jhlywa/chess.js" target="_blank" rel="noopener">chess.js</a>. Piezas «cburnett» de Colin M.L. Burnett (CC BY-SA 3.0). Partidas desde la API pública de chess.com. Esta app no está afiliada a chess.com.</footer>`;
  $('#str').value = s.strength;
  $('#f').addEventListener('submit', e => {
    e.preventDefault();
    const nu = $('#u').value.trim();
    const changed = nu.toLowerCase() !== s.username.toLowerCase();
    s.username = nu; s.strength = $('#str').value; s.auto = $('#auto').checked; store.saveSettings();
    toast('Guardado');
    if (changed) { statsCache = null; refreshGames(); }
  });
  $('#exp').onclick = () => {
    const blob = new Blob([store.exportAll()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'peon-a-peon-copia.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { store.importAll(await f.text()); toast('Datos importados'); route(); } catch (err) { toast(err.message); }
  };
  $('#reset').onclick = () => {
    $('#confirm').innerHTML = `<p class="err">¿Seguro? No se puede deshacer.</p><button class="btn small" id="really">Sí, borrar todo</button>`;
    $('#really').onclick = () => store.reset();
  };
}

// ---------- Arranque ----------
async function start() {
  try { LESSONS = await (await fetch('data/lessons.json')).json(); } catch { LESSONS = []; }
  window.addEventListener('hashchange', route);
  route();
  if (store.settings.username) {
    refreshGames({ silent: true });
    // Retoma análisis pendientes de partidas que ya estaban descargadas
    if (store.settings.auto) queueUnanalysed(8);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && store.settings.username) refreshGames({ silent: true }); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Cuando se instala una versión nueva de la app, recarga una vez para usarla.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || sync.current) return;
      reloaded = true; location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { });
  }
}
start();
