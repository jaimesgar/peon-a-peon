// Service worker: guarda la app (y el motor) para que abra rápido y funcione sin conexión.
const VERSION = 'pap-v4';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/analysis.js', 'js/board.js', 'js/chesscom.js', 'js/engine.js', 'js/missions.js', 'js/store.js', 'js/study.js', 'data/puzzles.json',
  'lib/chess.js', 'data/lessons.json', 'icons/icon.svg', 'icons/icon-192.png',
  'engine/stockfish-18-lite-single.js', 'engine/stockfish-18-lite-single.wasm',
  ...['w', 'b'].flatMap(c => ['K', 'Q', 'R', 'B', 'N', 'P'].map(p => `pieces/${c}${p}.svg`))
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) {
    // Fuentes: caché primero. API de chess.com: siempre red.
    if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname))
      e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; })));
    return;
  }
  // Archivos de la app: red primero (para recibir actualizaciones), caché si no hay conexión.
  e.respondWith(
    // no-cache: siempre pregunta al servidor si hay versión nueva (evita la caché HTTP de 10 min de GitHub Pages)
    fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
