// Análisis de una partida: evaluación de cada posición, clasificación de jugadas,
// explicaciones sencillas y estadísticas para las misiones.
import { Chess } from '../lib/chess.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const ART = { p: 'el', n: 'el', b: 'el', r: 'la', q: 'la', k: 'el' };
export const CLS = {
  best: { label: 'Mejor jugada', sym: '★' },
  good: { label: 'Buena', sym: '' },
  inaccuracy: { label: 'Imprecisión', sym: '?!' },
  mistake: { label: 'Error', sym: '?' },
  blunder: { label: 'Error grave', sym: '??' }
};

export const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
// Valor en centipeones desde las blancas; el mate se representa como ±(10000 - jugadas)
export const whiteCp = e => e.mate != null ? (e.mate > 0 ? 10000 - e.mate : -10000 - e.mate) : e.cp;
export const whiteWin = e => e.mate != null ? (e.mate > 0 ? 100 : 0) : winPct(e.cp);

export function positions(game) {
  const c = new Chess(game.startFen);
  const fens = [c.fen()];
  for (const u of game.uci) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); fens.push(c.fen()); }
  return fens;
}

const speeds = { rapido: { depth: 10, movetime: 800 }, normal: { depth: 13, movetime: 1500 }, profundo: { depth: 16, movetime: 3000 } };

export async function analyseGame(game, engine, { strength = 'normal', onProgress } = {}) {
  const fens = positions(game);
  const evals = [];
  for (let i = 0; i < fens.length; i++) {
    const c = new Chess(fens[i]);
    const turn = c.turn();
    let e;
    if (c.isCheckmate()) e = { cp: null, mate: turn === 'w' ? -0.5 : 0.5, best: null, pv: [] };
    else if (c.isDraw() || c.isStalemate()) e = { cp: 0, mate: null, best: null, pv: [] };
    else {
      const r = await engine.analyse(fens[i], speeds[strength] || speeds.normal);
      const s = r.score || { type: 'cp', v: 0 };
      const sign = turn === 'w' ? 1 : -1;
      e = s.type === 'mate' ? { cp: null, mate: sign * (s.v === 0 ? -0.5 : s.v), best: r.best, pv: r.pv }
                            : { cp: sign * s.v, mate: null, best: r.best, pv: r.pv };
    }
    evals.push(e);
    onProgress?.((i + 1) / fens.length);
  }
  return buildReport(game, fens, evals);
}

function material(c, color) {
  let s = 0; for (const row of c.board()) for (const p of row) if (p && p.color === color) s += VAL[p.type];
  return s;
}
const balance = (c, color) => material(c, color) - material(c, color === 'w' ? 'b' : 'w');
const applyUci = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
function sanLine(fen, pv, n) {
  const c = new Chess(fen); const out = [];
  for (const u of pv.slice(0, n)) { try { out.push(applyUci(c, u).san); } catch { break; } }
  return out;
}
// Cambio de material (para `color`) jugando `pv` desde `fen`. Se mide tras pares completos
// de jugadas, para no contar a mitad de un cambio de piezas.
function materialSwing(fen, pv, color, plies) {
  const c = new Chess(fen); const b0 = balance(c, color); const t0 = c.turn();
  let val = 0, firstCap = null, k = 0;
  for (const u of pv.slice(0, plies)) {
    let mv; try { mv = applyUci(c, u); } catch { break; }
    if (k++ === 0 && mv.captured) firstCap = mv;
    if (c.turn() === t0) val = balance(c, color) - b0;
  }
  return { end: val, firstCap };
}

export function buildReport(game, fens, evals) {
  const moves = [];
  for (let i = 0; i < game.uci.length; i++) {
    const mover = fens[i].split(' ')[1];
    const sign = mover === 'w' ? 1 : -1;
    const before = mover === 'w' ? whiteWin(evals[i]) : 100 - whiteWin(evals[i]);
    const after = mover === 'w' ? whiteWin(evals[i + 1]) : 100 - whiteWin(evals[i + 1]);
    const drop = Math.max(0, before - after);
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
    const best = evals[i].best;
    const isBest = best && game.uci[i] === best;
    let cls = isBest ? 'best' : drop >= 30 ? 'blunder' : drop >= 20 ? 'mistake' : drop >= 10 ? 'inaccuracy' : 'good';
    const mateBefore = evals[i].mate != null && Math.sign(evals[i].mate) === sign ? Math.abs(evals[i].mate) : null;
    const mateAfterMe = evals[i + 1].mate != null && Math.sign(evals[i + 1].mate) === sign;
    const mateAgainst = evals[i + 1].mate != null && Math.sign(evals[i + 1].mate) === -sign ? Math.abs(evals[i + 1].mate) : null;
    const tags = [];
    let text = '';
    if (!isBest && mateBefore && mateBefore <= 3 && !mateAfterMe && evals[i + 1].mate !== sign * 0.5) {
      if (cls === 'good' || cls === 'inaccuracy') cls = 'mistake';
    }
    if (cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder') {
      const bestSan = best ? sanLine(fens[i], [best], 1)[0] : null;
      const reply = evals[i + 1].pv || [];
      const lost = reply.length ? materialSwing(fens[i + 1], reply, mover, 4) : { end: 0 };
      const missed = evals[i].pv?.length ? materialSwing(fens[i], evals[i].pv, mover, 5) : { end: 0 };
      const playedTo = game.uci[i].slice(2, 4);
      if (mateBefore && !mateAfterMe) {
        tags.push('missedMate');
        text = `¡Había jaque mate en ${mateBefore}! Empezaba con ${bestSan}.`;
      } else if (mateAgainst) {
        tags.push('allowsMate');
        const line = sanLine(fens[i + 1], reply, Math.min(mateAgainst * 2 - 1, 5)).join(' ');
        text = mateAgainst === 1 ? `Permite jaque mate inmediato: ${line}.` : `Permite un jaque mate en ${mateAgainst}: ${line}…`;
      } else if (lost.end <= -2) {
        const r1 = sanLine(fens[i + 1], reply, 1)[0];
        const cap = lost.firstCap;
        if (cap && cap.to === playedTo) {
          tags.push('hanging');
          text = `${cap1(ART[cap.captured])} ${NAME[cap.captured]} que acabas de mover queda sin defensa: el rival responde ${r1} y gana material.`;
        } else if (cap) {
          tags.push('hanging');
          text = `Dejas sin defensa ${ART[cap.captured]} ${NAME[cap.captured]} de ${cap.to}: el rival puede jugar ${r1}.`;
        } else {
          tags.push('tactic');
          text = `El rival tiene una táctica que gana material: ${sanLine(fens[i + 1], reply, 3).join(' ')}.`;
        }
      } else if (missed.end >= 2) {
        tags.push('missedWin');
        const c = new Chess(fens[i]); const mv = applyUci(c, best);
        text = mv.captured ? `Podías capturar ${ART[mv.captured]} ${NAME[mv.captured]} con ${bestSan} y ganar material.`
                           : `Te perdiste ${bestSan}, que ganaba material.`;
      } else {
        text = bestSan ? `Era mejor ${bestSan}.` : '';
      }
      if (bestSan && !text.includes(bestSan)) text += ` Mejor era ${bestSan}.`;
    }
    moves.push({ cls, drop: Math.round(drop * 10) / 10, acc: Math.round(acc), tags, text });
  }
  const report = {
    v: 2, at: Date.now(),
    evals: evals.map(e => [e.cp, e.mate, e.best, (e.pv || []).slice(0, 4).join(' ')]),
    moves
  };
  report.stats = computeStats(game, fens, report);
  return report;
}
const cap1 = s => s[0].toUpperCase() + s.slice(1);

export function unpackEvals(report) {
  return report.evals.map(([cp, mate, best, pv]) => ({ cp, mate, best, pv: pv ? pv.split(' ') : [] }));
}

function gameAccuracy(list) {
  if (!list.length) return null;
  const mean = list.reduce((a, b) => a + b, 0) / list.length;
  const harm = list.length / list.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
  return Math.round((mean + harm) / 2);
}

export function computeStats(game, fens, report) {
  const my = game.myColor;
  const mine = [], theirs = [];
  report.moves.forEach((m, i) => (fens[i].split(' ')[1] === my ? mine : theirs).push({ ...m, i }));
  const count = (arr, c) => arr.filter(m => m.cls === c).length;
  const s = {
    plies: game.uci.length,
    accuracy: gameAccuracy(mine.map(m => m.acc)), oppAccuracy: gameAccuracy(theirs.map(m => m.acc)),
    blunders: count(mine, 'blunder'), mistakes: count(mine, 'mistake'), inaccuracies: count(mine, 'inaccuracy'),
    oppBlunders: count(theirs, 'blunder'), oppMistakes: count(theirs, 'mistake'), oppInaccuracies: count(theirs, 'inaccuracy'),
    hanging: mine.filter(m => m.tags.includes('hanging') && m.cls !== 'inaccuracy').length,
    allowedMate: mine.filter(m => m.tags.includes('allowsMate')).length,
    missedMate: mine.filter(m => m.tags.includes('missedMate')).length,
    missedFree: mine.filter(m => m.tags.includes('missedWin')).length,
    earlyBlunders: mine.filter(m => m.i < 30 && m.cls === 'blunder').length,
    result: game.result, reason: game.reason, baseTime: game.baseTime,
    wonByMate: game.result === 'win' && (game.reason === 'mate' || new Chess(fens[fens.length - 1]).isCheckmate()),
  };
  // Castigó errores graves del rival: tras su error grave, mi jugada no devuelve la ventaja
  s.punished = theirs.filter(m => m.cls === 'blunder' && report.moves[m.i + 1] && report.moves[m.i + 1].drop < 8).length;
  // Apertura
  const firstMine = game.san[my === 'w' ? 0 : 1] || '';
  s.centralStart = /^(e4|d4|e5|d5)$/.test(firstMine);
  const homes = my === 'w' ? ['b1', 'g1', 'c1', 'f1'] : ['b8', 'g8', 'c8', 'f8'];
  const developed = new Set(); let queenMoved = false; s.castleMove = null;
  for (let i = 0; i < game.uci.length; i++) {
    if (fens[i].split(' ')[1] !== my) continue;
    const san = game.san[i], from = game.uci[i].slice(0, 2), moveNo = Math.floor(i / 2) + 1;
    if (s.castleMove == null && /^O-O/.test(san)) s.castleMove = moveNo;
    if (!queenMoved && san[0] === 'Q') queenMoved = true;
    if (!queenMoved && homes.includes(from) && /^[NB]/.test(san)) developed.add(from);
    if (moveNo > 20) break;
  }
  s.minorsBeforeQueen = developed.size;
  // Final: en algún momento quedan pocas piezas (sin contar peones ni reyes)
  s.endgame = fens.some(f => { const c = new Chess(f); let n = 0; for (const row of c.board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') n += VAL[p.type]; return n <= 13; });
  // Reloj
  const myClocks = game.clocks.filter((_, i) => fens[i].split(' ')[1] === my && game.clocks[i] != null);
  s.lastClock = myClocks.length ? myClocks[myClocks.length - 1] : null;
  s.lostOnTime = game.result === 'loss' && game.reason === 'tiempo';
  return s;
}
