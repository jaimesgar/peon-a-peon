// Lectura de partidas: API pública de chess.com (sin contraseña) y PGN pegado a mano.
import { Chess } from '../lib/chess.js';

const API = 'https://api.chess.com/pub/player/';

async function getJSON(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (r.status === 404) throw new Error('No existe ese usuario en chess.com.');
  if (!r.ok) throw new Error('chess.com respondió con un error (' + r.status + '). Inténtalo en un rato.');
  return r.json();
}

export async function fetchStats(user) {
  return getJSON(API + encodeURIComponent(user.toLowerCase()) + '/stats');
}

// Descarga las partidas de los últimos `months` meses con partidas.
export async function fetchRecentGames(user, months = 2) {
  const u = user.toLowerCase();
  const { archives = [] } = await getJSON(API + encodeURIComponent(u) + '/games/archives');
  const urls = archives.slice(-months).reverse();
  const games = [];
  for (const url of urls) {
    const { games: gs = [] } = await getJSON(url);
    for (const g of gs) {
      if (g.rules !== 'chess' || !g.pgn) continue;
      try { games.push(fromChessCom(g, u)); } catch (e) { console.warn('Partida no leída', g.url, e); }
    }
  }
  return games.sort((a, b) => b.end - a.end);
}

const LOSS_REASON = { checkmated: 'mate', resigned: 'abandono', timeout: 'tiempo', abandoned: 'abandono' };
const DRAW = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];

function fromChessCom(g, u) {
  const myColor = g.white.username.toLowerCase() === u ? 'w' : 'b';
  const me = myColor === 'w' ? g.white : g.black;
  const opp = myColor === 'w' ? g.black : g.white;
  const parsed = parsePgn(g.pgn);
  let result = me.result === 'win' ? 'win' : DRAW.includes(me.result) ? 'draw' : 'loss';
  const reason = result === 'win' ? (opp.result === 'checkmated' ? 'mate' : opp.result === 'timeout' ? 'tiempo' : opp.result === 'resigned' || opp.result === 'abandoned' ? 'abandono' : opp.result)
    : result === 'loss' ? (LOSS_REASON[me.result] || me.result) : me.result;
  return {
    id: (g.uuid || g.url.split('/').pop()),
    url: g.url, end: g.end_time * 1000, timeClass: g.time_class, timeControl: g.time_control,
    baseTime: parseInt(String(g.time_control).split(/[+/]/)[0], 10) || 0,
    rated: g.rated, myColor, result, reason, rawResult: me.result,
    me: { name: me.username, rating: me.rating }, opp: { name: opp.username, rating: opp.rating },
    ...parsed
  };
}

// Devuelve { uci:[], san:[], clocks:[] (segundos o null), startFen }
export function parsePgn(pgn) {
  const headers = {};
  pgn.replace(/^\[(\w+)\s+"([^"]*)"\]/gm, (_, k, v) => { headers[k] = v; return ''; });
  const body = pgn.replace(/^\[.*\]\s*$/gm, '').replace(/\r/g, '');
  const startFen = headers.SetUp === '1' && headers.FEN ? headers.FEN : undefined;
  const c = new Chess(startFen);
  const uci = [], san = [], clocks = [];
  // Quita variantes entre paréntesis (sin anidar profundamente)
  let txt = body; for (let i = 0; i < 5; i++) txt = txt.replace(/\([^()]*\)/g, ' ');
  const re = /\{([^}]*)\}|;[^\n]*|(\S+)/g; let m;
  while ((m = re.exec(txt))) {
    if (m[1] !== undefined) {
      const clk = m[1].match(/%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (clk && clocks.length) clocks[clocks.length - 1] = +clk[1] * 3600 + +clk[2] * 60 + +clk[3];
      continue;
    }
    let t = m[2]; if (!t) continue;
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) break;
    t = t.replace(/^\d+\.(\.\.)?/, '').replace(/[!?]+$/, '').replace(/^\$\d+$/, '');
    if (!t) continue;
    const mv = c.move(t, { strict: false });
    uci.push(mv.from + mv.to + (mv.promotion || '')); san.push(mv.san); clocks.push(null);
  }
  if (!uci.length) throw new Error('No he encontrado jugadas en el PGN.');
  return { uci, san, clocks, startFen, headers };
}

// Partida importada a mano desde un PGN.
export function fromPgnText(pgn, username) {
  const p = parsePgn(pgn);
  const h = p.headers; const u = (username || '').toLowerCase();
  const myColor = (h.Black || '').toLowerCase() === u ? 'b' : 'w';
  const res = h.Result || '*';
  const result = res === '1/2-1/2' ? 'draw' : res === '*' ? 'draw' : ((res === '1-0') === (myColor === 'w') ? 'win' : 'loss');
  const term = (h.Termination || '').toLowerCase();
  const reason = /time|tiempo/.test(term) ? 'tiempo' : /checkmate|jaque mate/.test(term) ? 'mate' : /resign|abandon/.test(term) ? 'abandono' : '';
  const tc = h.TimeControl || '';
  let end = Date.now();
  if (h.EndDate || h.UTCDate || h.Date) { const d = (h.EndDate || h.UTCDate || h.Date).replace(/\./g, '-'); const t = Date.parse(d + 'T' + (h.EndTime || h.UTCTime || '12:00:00').replace(/ .*/, '') + 'Z'); if (!isNaN(t)) end = t; }
  return {
    id: 'pgn-' + hash(pgn), url: h.Link || '', end, timeClass: '', timeControl: tc, baseTime: parseInt(tc, 10) || 0, rated: false,
    myColor, result, reason, rawResult: '',
    me: { name: (myColor === 'w' ? h.White : h.Black) || 'Yo', rating: +(myColor === 'w' ? h.WhiteElo : h.BlackElo) || null },
    opp: { name: (myColor === 'w' ? h.Black : h.White) || 'Rival', rating: +(myColor === 'w' ? h.BlackElo : h.WhiteElo) || null },
    uci: p.uci, san: p.san, clocks: p.clocks, startFen: p.startFen, imported: true
  };
}
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
