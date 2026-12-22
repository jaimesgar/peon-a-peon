// Misiones: retos que se cumplen jugando. Se comprueban solas con las partidas analizadas
// que terminan después de activarlas (al completar su lección). Las de estudio usan `check`.
import { bestStreak, puzzleRating } from './study.js';
export const missions = [
  { id: 'racha', lesson: null, title: 'Constancia', desc: 'Cumple el entrenamiento de hoy 3 días seguidos.', target: 3, check: () => bestStreak() },
  { id: 'racha-7', lesson: null, title: 'Una semana entera', desc: 'Cumple el entrenamiento de hoy 7 días seguidos.', target: 7, check: () => bestStreak() },
  { id: 'problemas-50', lesson: null, title: 'Táctico', desc: 'Resuelve 50 problemas a la primera.', target: 50, check: s => s.progress.puzzle?.solved || 0 },
  { id: 'rating-800', lesson: 'horquilla', title: 'Ojo de lince', desc: 'Llega a 800 de rating en problemas.', target: 800, check: () => puzzleRating() },
  { id: 'rating-1000', lesson: 'defensor', title: 'Calculador', desc: 'Llega a 1000 de rating en problemas.', target: 1000, check: () => puzzleRating() },
  { id: 'primera', lesson: null, title: 'Primer análisis', desc: 'Analiza una de tus partidas.', target: 1, test: () => true },
  { id: 'sin-regalos', lesson: 'colgadas', title: 'Sin regalos', desc: 'Juega 3 partidas (de 10 jugadas o más) sin dejar ninguna pieza colgada.', target: 3, test: s => s.plies >= 20 && s.hanging === 0 },
  { id: 'cobrador', lesson: 'colgadas', title: 'Cobrador', desc: 'Juega 3 partidas sin dejar pasar material gratis del rival.', target: 3, test: s => s.plies >= 20 && s.missedFree === 0 },
  { id: 'buenos-cambios', lesson: 'valor', title: 'Buenas cuentas', desc: 'Juega 2 partidas sin errores graves en tus primeras 15 jugadas.', target: 2, test: s => s.plies >= 30 && s.earlyBlunders === 0 },
  { id: 'al-centro', lesson: 'apertura', title: 'Al centro', desc: 'Empieza con un peón central (e4, d4, e5 o d5) en 5 partidas.', target: 5, test: s => s.centralStart },
  { id: 'desarrollo', lesson: 'apertura', title: 'Piezas fuera', desc: 'Saca 3 piezas menores antes de mover la dama, en 3 partidas.', target: 3, test: s => s.minorsBeforeQueen >= 3 },
  { id: 'enroque', lesson: 'rey', title: 'Rey a salvo', desc: 'Enroca antes de tu jugada 10 en 3 partidas.', target: 3, test: s => s.castleMove != null && s.castleMove <= 10 },
  { id: 'muralla', lesson: 'rey', title: 'Muralla', desc: 'Juega 3 partidas sin permitir ningún jaque mate.', target: 3, test: s => s.plies >= 20 && s.allowedMate === 0 },
  { id: 'castigo', lesson: 'horquilla', title: 'Ojo táctico', desc: 'Aprovecha 2 errores graves del rival (no le devuelvas la ventaja).', target: 2, test: s => s.punished, count: s => s.punished },
  { id: 'limpia', lesson: 'clavada', title: 'Partida limpia', desc: 'Termina 2 partidas de 15 jugadas o más con un error grave como mucho.', target: 2, test: s => s.plies >= 30 && s.blunders <= 1 },
  { id: 'mate', lesson: 'mates', title: '¡Jaque mate!', desc: 'Gana una partida dando jaque mate.', target: 1, test: s => s.wonByMate },
  { id: 'remate', lesson: 'finales', title: 'Remate', desc: 'Llega a un final con pocas piezas y gánalo.', target: 1, test: s => s.endgame && s.result === 'win' },
  { id: 'con-calma', lesson: 'reloj', title: 'Con calma', desc: 'Juega 3 partidas de 10 minutos o más.', target: 3, test: s => s.baseTime >= 600 },
  { id: 'reloj', lesson: 'reloj', title: 'Dueño del reloj', desc: 'Termina 3 partidas sin perder por tiempo y con más de 1 minuto en tu reloj.', target: 3, test: s => !s.lostOnTime && s.lastClock != null && s.lastClock >= 60 }
];

// Estado de cada misión: locked | active | done, con progreso y partidas que cuentan.
export function missionStatus(store) {
  const prog = store.progress;
  const analysed = Object.entries(store.reports).map(([id, r]) => ({ g: store.games[id], r })).filter(x => x.g && x.r.stats)
    .sort((a, b) => a.g.end - b.g.end);
  return missions.map(m => {
    const lessonDone = !m.lesson || prog.lessons[m.lesson]?.done;
    const rec = prog.missions[m.id];
    if (!lessonDone) return { m, state: 'locked', n: 0, games: [] };
    if (m.check) {
      const n = m.check(store);
      return { m, state: rec?.done || n >= m.target ? 'done' : 'active', n: Math.min(n, m.target), games: [] };
    }
    const start = m.lesson ? (rec?.start ?? prog.lessons[m.lesson].done) : 0;
    let n = 0; const games = [];
    for (const { g, r } of analysed) {
      if (g.end < start) continue;
      const ok = m.test(r.stats);
      if (ok) { n += m.count ? m.count(r.stats) : 1; games.push(g.id); }
    }
    const done = rec?.done || n >= m.target;
    return { m, state: done ? 'done' : 'active', n: Math.min(n, m.target), games, start };
  });
}
