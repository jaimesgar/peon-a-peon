// Envoltorio de Stockfish (WASM) en un Web Worker. Las peticiones se encolan.
export class Engine {
  constructor(path = 'engine/stockfish-18-lite-single.js') {
    this.w = new Worker(path);
    this.subs = new Set();
    this.queue = Promise.resolve();
    this.w.onmessage = e => { if (typeof e.data === 'string') for (const f of [...this.subs]) f(e.data); };
    this.ready = this.#send('uci', /^uciok/).then(() => this.#send('isready', /^readyok/));
  }
  #send(cmd, until) {
    return new Promise(res => {
      const lines = [];
      const f = l => { lines.push(l); if (until.test(l)) { this.subs.delete(f); res(lines); } };
      this.subs.add(f); this.w.postMessage(cmd);
    });
  }
  // Devuelve {score:{type:'cp'|'mate', v}, best, pv[]}; puntuación desde el bando que mueve.
  analyse(fen, { depth = 12, movetime = 2000 } = {}) {
    const job = this.queue.then(async () => {
      await this.ready;
      this.w.postMessage('position fen ' + fen);
      const lines = await this.#send(`go depth ${depth} movetime ${movetime}`, /^bestmove/);
      let info = null;
      for (const l of lines) if (/ score /.test(l) && / pv /.test(l) && !/ multipv [2-9]/.test(l)) info = l;
      const best = lines[lines.length - 1].split(' ')[1];
      if (!info) return { score: null, best: best === '(none)' ? null : best, pv: [] };
      const m = info.match(/score (cp|mate) (-?\d+)/);
      const pv = info.split(' pv ')[1].trim().split(' ');
      return { score: { type: m[1], v: +m[2] }, best: pv[0] || best, pv: pv.slice(0, 8) };
    });
    this.queue = job.catch(() => {});
    return job;
  }
  terminate() { this.w.terminate(); }
}

let shared = null;
export const getEngine = () => (shared ??= new Engine());
