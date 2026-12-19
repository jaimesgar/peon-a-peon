// Tablero ligero: dibuja una posición, flechas y marcas; opcionalmente acepta jugadas por toque.
import { Chess } from '../lib/chess.js';

const FILES = 'abcdefgh';
const sqXY = (sq, flip) => { const f = FILES.indexOf(sq[0]), r = +sq[1] - 1; return flip ? [7 - f, r] : [f, 7 - r]; };

export function createBoard(host, { orientation = 'w', interactive = false, onMove } = {}) {
  host.classList.add('board-wrap');
  host.innerHTML = '<div class="board" role="grid" aria-label="Tablero"></div><svg class="arrows" viewBox="0 0 8 8" aria-hidden="true"></svg>';
  const el = host.querySelector('.board'), svg = host.querySelector('.arrows');
  let state = { fen: new Chess().fen(), last: null, arrows: [], marks: {}, badge: null };
  let sel = null, flip = orientation === 'b', canMove = interactive;

  function render() {
    const c = new Chess(state.fen);
    const targets = sel ? c.moves({ square: sel, verbose: true }).map(m => m.to) : [];
    let html = '';
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const f = flip ? 7 - col : col, r = flip ? row : 7 - row;
      const sq = FILES[f] + (r + 1);
      const p = c.get(sq);
      const cls = ['sq', (f + r) % 2 ? 'l' : 'd'];
      if (state.last && (state.last.from === sq || state.last.to === sq)) cls.push('last');
      if (sel === sq) cls.push('sel');
      if (state.marks[sq]) cls.push('m-' + state.marks[sq]);
      if (p && p.type === 'k' && c.inCheck() && p.color === c.turn()) cls.push('check');
      const t = targets.includes(sq) ? (p ? '<i class="cap"></i>' : '<i class="dot"></i>') : '';
      const coordF = row === 7 ? `<b class="cf">${FILES[f]}</b>` : '';
      const coordR = col === 0 ? `<b class="cr">${r + 1}</b>` : '';
      const img = p ? `<img src="pieces/${p.color}${p.type.toUpperCase()}.svg" alt="${p.color === 'w' ? 'blanca' : 'negra'} ${p.type}" draggable="false">` : '';
      const badge = state.badge && state.badge.sq === sq ? `<span class="badge c-${state.badge.cls}">${state.badge.sym}</span>` : '';
      html += `<div class="${cls.join(' ')}" data-sq="${sq}">${coordF}${coordR}${img}${t}${badge}</div>`;
    }
    el.innerHTML = html;
    svg.innerHTML = state.arrows.map(a => {
      const [x1, y1] = sqXY(a.from, flip), [x2, y2] = sqXY(a.to, flip);
      const ax = x1 + .5, ay = y1 + .5, bx = x2 + .5, by = y2 + .5;
      const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len;
      const ex = bx - ux * .32, ey = by - uy * .32;
      const px = -uy * .22, py = ux * .22;
      return `<g class="ar ar-${a.color}"><line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke-width=".17" stroke-linecap="round"/>` +
        `<polygon points="${bx},${by} ${ex + px},${ey + py} ${ex - px},${ey - py}"/></g>`;
    }).join('');
  }

  el.addEventListener('click', e => {
    if (!canMove) return;
    const sqEl = e.target.closest('.sq'); if (!sqEl) return;
    const sq = sqEl.dataset.sq; const c = new Chess(state.fen); const p = c.get(sq);
    if (sel && sel !== sq) {
      const mv = c.moves({ square: sel, verbose: true }).find(m => m.to === sq);
      if (mv) { const from = sel; sel = null; render(); onMove?.({ from, to: sq, promotion: mv.promotion ? 'q' : undefined }); return; }
    }
    sel = p && p.color === c.turn() && sel !== sq ? sq : null;
    render();
  });

  render();
  return {
    set(fen, opts = {}) { state = { fen, last: opts.last || null, arrows: opts.arrows || [], marks: opts.marks || {}, badge: opts.badge || null }; sel = null; render(); },
    setInteractive(v) { canMove = v; sel = null; render(); },
    flip(v) { flip = v ?? !flip; render(); },
    get fen() { return state.fen; }
  };
}
