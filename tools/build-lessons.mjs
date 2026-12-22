// node tools/build-lessons.mjs  -> verifica ejercicios con Stockfish y escribe data/lessons.json
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
import { Chess } from '../lib/chess.js';
import { lessons } from './lessons-src.mjs';
const require = createRequire(import.meta.url);
const SF = process.env.SF_PKG; // ruta a node_modules/stockfish (npm pack stockfish)
const init = require(SF + '/index.js');
const eng = await init('lite-single');
let buf = [], waiters = [];
eng.listener = l => { buf.push(l); waiters.forEach(w => w()); };
const waitFor = re => new Promise(r => { const chk = () => { const i = buf.findIndex(l => re.test(l)); if (i >= 0) { const out = buf.splice(0, i + 1); waiters = waiters.filter(w => w !== chk); r(out); } }; waiters.push(chk); chk(); });
async function analyse(fen, depth = 18, mpv = 5) {
  buf = []; eng.sendCommand('setoption name MultiPV value ' + mpv); eng.sendCommand('position fen ' + fen); eng.sendCommand('go depth ' + depth);
  const out = await waitFor(/^bestmove/); const res = {};
  for (const l of out) { const m = l.match(/ depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/); if (m) res[m[2]] = { move: m[5], score: m[3] === 'mate' ? (+m[4] > 0 ? 100000 - +m[4] : -100000 - +m[4]) : +m[4], raw: m[3] + ' ' + m[4] }; }
  return Object.values(res).sort((a, b) => b.score - a.score);
}
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
let errors = 0;
const out = [];
for (const L of lessons) {
  const exs = [];
  for (const [i, ex] of L.exercises.entries()) {
    const tag = `${L.id}#${i + 1}`;
    if (ex.type === 'quiz') { exs.push(ex); continue; }
    if (ex.type === 'line') {
      // Cada jugada propia de la línea debe ser buena (a menos de 60 cp de la mejor)
      const c = new Chess();
      for (const [k, m] of ex.moves.entries()) {
        const mine = (k % 2 === 0) === (ex.side === 'w');
        if (mine) {
          const res = await analyse(c.fen(), 16, 8);
          const r = res.find(x => x.move === m);
          if (!r || r.score < res[0].score - 60) { console.log(`!! ${tag} jugada ${k + 1} ${m} floja (${r?.raw ?? 'fuera del top'}; mejor ${res[0].move} ${res[0].raw})`); errors++; }
        }
        play(c, m);
      }
      console.log(tag, 'línea OK', ex.moves.length, 'jugadas');
      exs.push(ex); continue;
    }
    if (ex.type === 'drill') {
      const res = await analyse(ex.fen, 24, 1);
      const r = res[0];
      const ok = ex.goal === 'mate' ? (r.score > 90000 ? (100000 - r.score) <= ex.maxMoves : r.score > 5000) : r.score > 500;
      console.log(tag, 'práctica', ex.goal, r.raw, ok ? 'OK' : '');
      if (!ok) { console.log(`!! ${tag} la práctica no es ganable dentro del límite`); errors++; }
      exs.push(ex); continue;
    }
    const c = new Chess(ex.fen || undefined);
    if (ex.moves) for (const m of ex.moves) play(c, m);
    const fen = c.fen();
    { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; try { if (new Chess(f.join(' ')).isCheck()) { console.log('!! '+tag+' posición ilegal: el rey que no mueve está en jaque'); errors++; } } catch {} }
    const o = { type: ex.type, fen, prompt: ex.prompt, hint: ex.hint, steps: [] };
    if (ex.type === 'good') {
      const legal = c.moves({ verbose: true }).length;
      const res = await analyse(fen, 16, Math.min(legal, 40));
      const best = res[0].score;
      const okSet = res.filter(r => r.score >= best - 60).map(r => r.move);
      let accept = ex.accept === 'engine' ? okSet : ex.accept;
      for (const a of accept) if (!okSet.includes(a)) { console.log(`!! ${tag} ${a} no está entre las buenas (${res.find(r => r.move === a)?.raw})`); errors++; }
      if (ex.accept === 'engine') { console.log(tag, 'aceptadas:', accept.join(' '), '| mejor', res[0].raw); if (accept.length > 8 && !ex.many) { console.log('!! demasiadas aceptadas'); errors++; } }
      o.steps.push({ accept, main: accept[0], reply: null });
    } else {
      const sol = ex.sol.filter(m => m !== '*');
      for (let k = 0; k < sol.length; k++) {
        const res = await analyse(c.fen(), 20, 5);
        const best = res[0].score;
        const solR = res.find(r => r.move === sol[k] || r.move === sol[k].slice(0, 4) + 'q');
        if (!solR || solR.score < best - 30) { console.log(`!! ${tag} paso ${k + 1}: ${sol[k]} no es la mejor (mejor ${res[0].move} ${res[0].raw}, sol ${solR?.raw})`); errors++; }
        const ref = solR?.score ?? best;
        const accept = res.filter(r => ref > 90000 ? r.score >= ref : (r.score >= ref - 30 && r.score < 90000)).map(r => r.move);
        if (!accept.includes(sol[k])) accept.unshift(sol[k]);
        const second = res.find(r => !accept.includes(r.move));
        const margin = second ? (solR?.score ?? best) - second.score : 9999;
        if (k === 0 && ref < 90000 && margin < (ex.minMargin || 150)) { console.log(`!! ${tag} margen pequeño ${margin} (2ª ${second?.move} ${second?.raw})`); errors++; }
        console.log(tag, 'paso', k + 1, sol[k], solR?.raw, 'acepta', accept.join(' '), 'margen', margin);
        play(c, sol[k]);
        let reply = null;
        if (k < sol.length - 1) { const r2 = await analyse(c.fen(), 18, 1); reply = r2[0].move; play(c, reply); }
        o.steps.push({ accept, main: sol[k], reply });
      }
      if (/mate en/i.test(ex.prompt) && !c.isCheckmate()) { console.log(`!! ${tag} se esperaba mate al final`); errors++; }
    }
    exs.push(o);
  }
  if (L.bank) exs.push({ type: 'bank', themes: L.bank, count: 5, prompt: 'Ahora, problemas de partidas reales sobre este tema.' });
  if (!exs.length) { console.log('!! ' + L.id + ' no tiene ejercicios'); errors++; }
  out.push({ ...L, exercises: exs });
}
out.sort((a, b) => a.level - b.level);
writeFileSync(new URL('../data/lessons.json', import.meta.url), JSON.stringify(out));
console.log(errors ? `\n${errors} problemas` : '\nTodo verificado');
process.exit(errors ? 1 : 0);
