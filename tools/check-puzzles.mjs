// node tools/check-puzzles.mjs data/puzzles.json -> comprueba que todas las jugadas son legales
import { readFileSync } from 'fs';
import { Chess } from '../lib/chess.js';
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
let bad = 0;
for (const [id, fen, moves] of d.puzzles) {
  try { const c = new Chess(fen); for (const u of moves.split(' ')) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); }
  catch (e) { bad++; console.log('mal', id, e.message); }
}
console.log(d.puzzles.length, 'problemas,', bad, 'con errores');
