// Estudio: niveles, problemas tácticos con rating, prácticas contra el motor,
// líneas de apertura y el plan de entrenamiento diario.
import { Chess } from '../lib/chess.js';
import { store } from './store.js';
import { createBoard } from './board.js';
import { getEngine } from './engine.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uciMove = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

export const LEVELS = [
  { n: 1, name: 'Cimientos', range: '400–600', target: 600, about: 'No regalar piezas, cobrar las que te regalan y dar los mates básicos.' },
  { n: 2, name: 'Táctica básica', range: '600–800', target: 800, about: 'Horquillas, clavadas, enfiladas y ataques descubiertos.' },
  { n: 3, name: 'Ver más lejos', range: '800–1000', target: 1000, about: 'Combinaciones de dos jugadas, finales básicos y un repertorio.' },
  { n: 4, name: 'Jugar con un plan', range: '1000–1200', target: 1200, about: 'Calcular, colocar bien las piezas y ganar los finales.' }
];

export const THEME_NAME = {
  hangingPiece: 'Piezas colgadas', fork: 'Horquilla', pin: 'Clavada', skewer: 'Enfilada', discoveredAttack: 'Ataque descubierto',
  doubleCheck: 'Jaque doble', backRankMate: 'Mate del pasillo', mateIn1: 'Mate en 1', mateIn2: 'Mate en 2', mateIn3: 'Mate en 3',
  attackingF2F7: 'Ataque a f7/f2', capturingDefender: 'Eliminar al defensor', deflection: 'Desviación', attraction: 'Atracción',
  trappedPiece: 'Pieza atrapada', pawnEndgame: 'Finales de peones', promotion: 'Coronación', rookEndgame: 'Finales de torres',
  advancedPawn: 'Peón avanzado', sacrifice: 'Sacrificio'
};

// ---------- Progreso de estudio ----------
const P = () => {
  const p = store.progress;
  p.puzzle ||= { rating: 600, games: 0, solved: 0, seen: {} };
  p.daily ||= {};
  return p;
};
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function bumpDaily(key, n = 1) {
  const p = P(); const d = (p.daily[today()] ||= {});
  d[key] = (d[key] || 0) + n; store.saveProgress();
}
export const puzzleRating = () => Math.round(P().puzzle.rating);

// ---------- Plan del día y racha ----------
export function dailyTasks(practicePending) {
  const d = P().daily[today()] || {};
  const playedToday = Object.values(store.games).some(g => g.baseTime >= 600 && new Date(g.end).toDateString() === new Date().toDateString());
  return [
    { id: 'puzzles', label: 'Resuelve 10 problemas', n: Math.min(d.puzzles || 0, 10), target: 10, href: '#/tactica' },
    { id: 'ex', label: 'Haz ejercicios de una lección', n: Math.min(d.ex || 0, 3), target: 3, href: '#/lecciones' },
    practicePending
      ? { id: 'errors', label: 'Repasa 3 errores de tus partidas', n: Math.min(d.errors || 0, 3), target: 3, href: '#/practica' }
      : { id: 'drill', label: 'Completa una práctica de finales', n: Math.min(d.drill || 0, 1), target: 1, href: '#/finales' },
    { id: 'game', label: 'Juega una partida de 10 minutos o más', n: playedToday ? 1 : 0, target: 1, href: '#/partidas' }
  ];
}
const dayDone = d => !!d && [(d.puzzles || 0) >= 10, (d.ex || 0) >= 3, (d.errors || 0) >= 3 || (d.drill || 0) >= 1].filter(Boolean).length >= 2;
export function streak() {
  const daily = P().daily; let n = 0; const d = new Date();
  if (!dayDone(daily[today()])) d.setDate(d.getDate() - 1); // hoy aún no cuenta, pero no rompe la racha
  for (;;) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!dayDone(daily[k])) break; n++; d.setDate(d.getDate() - 1);
  }
  return n;
}
export function bestStreak() {
  const keys = Object.keys(P().daily).filter(k => dayDone(P().daily[k])).sort();
  let best = 0, cur = 0, prev = null;
  for (const k of keys) { const t = Date.parse(k + 'T12:00:00'); cur = prev && t - prev < 1.5 * 864e5 ? cur + 1 : 1; best = Math.max(best, cur); prev = t; }
  return best;
}

// ---------- Nivel actual ----------
export function currentLevel(lessons) {
  for (const L of LEVELS) {
    const ls = lessons.filter(l => l.level === L.n);
    const done = ls.filter(l => store.progress.lessons[l.id]?.done).length;
    if (done < ls.length || puzzleRating() < L.target) return { ...L, done, total: ls.length };
  }
  const L = LEVELS[LEVELS.length - 1]; const ls = lessons.filter(l => l.level === L.n);
  return { ...L, done: ls.length, total: ls.length, complete: true };
}

// ---------- Banco de problemas ----------
let bank = null;
export async function loadPuzzles() {
  if (bank) return bank;
  const d = await (await fetch('data/puzzles.json')).json();
  bank = d.puzzles.filter(([, , mv]) => !/[rbn]\b/.test(mv.split(' ').map(u => u.slice(4)).join(' '))).map(([id, fen, moves, rating, th]) => ({ id, fen, moves: moves.split(' '), rating, themes: th.map(i => d.themes[i]) }));
  return bank;
}
export async function pickPuzzle(themes) {
  const all = await loadPuzzles(); const p = P().puzzle; const r = p.rating;
  const pool = themes?.length ? all.filter(x => x.themes.some(t => themes.includes(t))) : all;
  for (const w of [100, 200, 350, 600, 2000]) {
    const c = pool.filter(x => !p.seen[x.id] && Math.abs(x.rating - r) <= w);
    if (c.length) return c[Math.floor(Math.random() * c.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)]; // ya los ha visto todos: repite
}
function ratePuzzle(pz, win) {
  const p = P().puzzle;
  const k = p.games < 15 ? 60 : p.games < 50 ? 32 : 20;
  const exp = 1 / (1 + 10 ** ((pz.rating - p.rating) / 400));
  const delta = Math.round(k * ((win ? 1 : 0) - exp));
  p.rating = Math.max(100, p.rating + delta); p.games++; if (win) p.solved++;
  p.seen[pz.id] = win ? 1 : 2;
  store.saveProgress(); bumpDaily('puzzles');
  return delta;
}

// Muestra un problema de Lichess. La primera jugada es del rival; el resto alterna.
// onEnd({ win, delta }) se llama al terminar (resuelto o fallado).
export function runPuzzle(host, pz, onEnd, { rated = true } = {}) {
  const c = new Chess(pz.fen);
  const me = c.turn() === 'w' ? 'b' : 'w';
  host.innerHTML = `<p class="prompt" id="pp">Juegan ${me === 'w' ? 'blancas' : 'negras'}: encuentra la mejor jugada.</p>
    <div id="pzb"></div><div class="fb" id="pfb"></div>
    <div class="row" id="pbtn"><button class="btn ghost small" id="phint">Pista</button><button class="btn ghost small" id="psol">Ver solución</button></div>`;
  const fb = $('#pfb', host);
  let step = 1, failed = false, finished = false;
  const board = createBoard($('#pzb', host), { orientation: me, interactive: false, onMove });
  board.set(c.fen());
  setTimeout(() => { const m = c.move(uciMove(pz.moves[0])); board.set(c.fen(), { last: m }); board.setInteractive(true); }, 600);
  function end(win) {
    if (finished) return; finished = true;
    const delta = rated ? ratePuzzle(pz, win) : 0;
    board.setInteractive(false);
    $('#pbtn', host).hidden = true;
    onEnd?.({ win, delta });
  }
  function onMove(mv) {
    if (finished) return;
    const want = pz.moves[step];
    const t = new Chess(c.fen()); let played; try { played = t.move(mv); } catch { return; }
    const uci = played.from + played.to + (played.promotion || '');
    const last = step === pz.moves.length - 1;
    const ok = uci === want || uci.slice(0, 4) === want.slice(0, 4) && !want[4] || (last && t.isCheckmate());
    if (!ok) {
      failed = true;
      board.set(t.fen(), { last: played, marks: { [played.to]: 'bad' } });
      fb.className = 'fb no'; fb.textContent = 'No es esa. Vuelve a intentarlo (este problema ya cuenta como fallado).';
      setTimeout(() => board.set(c.fen()), 800);
      return;
    }
    c.move(played); step++;
    board.set(c.fen(), { last: played, marks: { [played.to]: 'ok' } });
    if (step >= pz.moves.length) {
      fb.className = failed ? 'fb' : 'fb ok';
      fb.textContent = failed ? 'Resuelto, pero al segundo intento.' : (c.isCheckmate() ? '¡Jaque mate! Correcto.' : '¡Correcto!');
      return end(!failed);
    }
    board.setInteractive(false);
    fb.className = 'fb ok'; fb.textContent = '¡Bien! Sigue…';
    setTimeout(() => { const r = c.move(uciMove(pz.moves[step])); step++; board.set(c.fen(), { last: r }); board.setInteractive(true); }, 500);
  }
  $('#phint', host).onclick = () => {
    failed = true;
    const want = pz.moves[step]; const p = c.get(want.slice(0, 2));
    fb.className = 'fb'; fb.textContent = `Pista: mueve ${{ p: 'un peón', n: 'un caballo', b: 'un alfil', r: 'una torre', q: 'la dama', k: 'el rey' }[p.type]}. (Con pista, el problema cuenta como fallado.)`;
    board.set(c.fen(), { marks: { [want.slice(0, 2)]: 'ok' }, last: null });
  };
  $('#psol', host).onclick = async () => {
    failed = true; board.setInteractive(false);
    fb.className = 'fb'; fb.textContent = 'Solución:';
    while (step < pz.moves.length) {
      const u = pz.moves[step];
      board.set(c.fen(), { arrows: [{ from: u.slice(0, 2), to: u.slice(2, 4), color: 'green' }] });
      await new Promise(r => setTimeout(r, 900));
      const m = c.move(uciMove(u)); step++; board.set(c.fen(), { last: m });
      await new Promise(r => setTimeout(r, 500));
    }
    end(false);
  };
  return { theme: pz.themes };
}

// ---------- Práctica contra el motor (finales) ----------
export function runDrill(host, ex, onDone) {
  let c, moves, busy, over;
  const me = new Chess(ex.fen).turn();
  host.innerHTML = `<p class="prompt">${esc(ex.prompt)}</p><p class="small muted" id="dcount"></p><div id="db"></div><div class="fb" id="dfb"></div>
    <div class="row"><button class="btn ghost small" id="dhint">Pista</button><button class="btn ghost small" id="dreset">Empezar de nuevo</button></div>`;
  const fb = $('#dfb', host);
  const board = createBoard($('#db', host), { orientation: me, interactive: true, onMove });
  const count = () => { $('#dcount', host).textContent = `Jugadas: ${moves} de ${ex.maxMoves}`; };
  function reset() { c = new Chess(ex.fen); moves = 0; busy = false; over = false; board.set(c.fen()); board.setInteractive(true); fb.className = 'fb'; fb.textContent = ''; count(); }
  function fail(msg) { over = true; board.setInteractive(false); fb.className = 'fb no'; fb.textContent = msg + ' Pulsa «Empezar de nuevo».'; }
  async function onMove(mv) {
    if (busy || over) return;
    const m = c.move(mv); moves++; count();
    board.set(c.fen(), { last: m });
    if (c.isCheckmate()) return win('¡Jaque mate!');
    if (ex.goal === 'promote' && m.promotion) return win('¡Has coronado!');
    if (c.isStalemate()) return fail('Ahogado: es tablas. Deja siempre una casilla libre al rey rival.');
    if (c.isDraw()) return fail('La partida es tablas.');
    if (moves >= ex.maxMoves) return fail(`Se acabaron las ${ex.maxMoves} jugadas.`);
    busy = true; board.setInteractive(false);
    const r = await getEngine().analyse(c.fen(), { depth: 12, movetime: 600 });
    if (over) return;
    const rm = c.move(uciMove(r.best)); board.set(c.fen(), { last: rm });
    busy = false; board.setInteractive(true);
    if (ex.goal === 'promote' && !c.board().flat().some(p => p && p.type === 'p' && p.color === me)) return fail('Has perdido el peón.');
    if (c.isDraw()) return fail('La partida es tablas.');
    if (rm.captured && ex.goal === 'mate') return fail('Te han capturado una pieza.');
  }
  function win(msg) {
    over = true; board.setInteractive(false);
    fb.className = 'fb ok'; fb.innerHTML = `${msg} En ${moves} jugadas.<br><button class="btn" style="margin-top:10px" id="dcont">Continuar</button>`;
    bumpDaily('drill');
    $('#dcont', host).onclick = onDone;
  }
  $('#dhint', host).onclick = () => { fb.className = 'fb'; fb.textContent = ex.hint || ''; };
  $('#dreset', host).onclick = reset;
  reset();
}

// ---------- Líneas de apertura ----------
export function runLine(host, ex, onDone) {
  const c = new Chess(); let k = 0, fails = 0;
  host.innerHTML = `<p class="prompt">${esc(ex.prompt)}</p><div id="lb"></div><div class="fb" id="lfb"></div><div class="row"><button class="btn ghost small" id="lsol">Ver jugada</button></div>`;
  const fb = $('#lfb', host);
  const board = createBoard($('#lb', host), { orientation: ex.side, interactive: false, onMove });
  board.set(c.fen());
  const mine = () => (k % 2 === 0) === (ex.side === 'w');
  function advance() {
    if (k >= ex.moves.length) {
      board.setInteractive(false);
      fb.className = 'fb ok'; fb.innerHTML = `¡Línea completada! Ya tienes una posición sana, con piezas desarrolladas y el rey enrocado.<br><button class="btn" style="margin-top:10px" id="lcont">Continuar</button>`;
      $('#lcont', host).onclick = onDone; $('#lsol', host).hidden = true; return;
    }
    if (mine()) { board.setInteractive(true); return; }
    board.setInteractive(false);
    setTimeout(() => { const m = c.move(uciMove(ex.moves[k])); k++; board.set(c.fen(), { last: m }); advance(); }, 450);
  }
  function onMove(mv) {
    const want = ex.moves[k]; const t = new Chess(c.fen()); let m; try { m = t.move(mv); } catch { return; }
    if (m.from + m.to !== want.slice(0, 4)) {
      fails++; fb.className = 'fb no';
      fb.textContent = 'Es una jugada posible, pero no la de tu repertorio. Prueba otra vez.';
      board.set(c.fen()); if (fails >= 2) $('#lsol', host).hidden = false;
      return;
    }
    const mm = c.move(mv); k++; fails = 0; fb.className = 'fb ok'; fb.textContent = mm.san;
    board.set(c.fen(), { last: mm }); advance();
  }
  $('#lsol', host).hidden = true;
  $('#lsol', host).onclick = () => { const w = ex.moves[k]; board.set(c.fen(), { arrows: [{ from: w.slice(0, 2), to: w.slice(2, 4), color: 'green' }] }); };
  advance();
}
