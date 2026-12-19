// Datos guardados en este dispositivo (localStorage).
const K = { settings: 'pap.settings', games: 'pap.games', reports: 'pap.reports', progress: 'pap.progress' };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn('No se pudo guardar', e); return false; } };

export const store = {
  settings: read(K.settings, { username: '', strength: 'normal', auto: true }),
  games: read(K.games, {}),       // id -> partida
  reports: read(K.reports, {}),   // id -> análisis
  progress: read(K.progress, { xp: 0, lessons: {}, missions: {}, mistakesSolved: {} }),
  saveSettings() { write(K.settings, this.settings); },
  saveProgress() { write(K.progress, this.progress); },
  saveGames() {
    // Conserva como mucho 250 partidas (las más recientes y las analizadas)
    const ids = Object.keys(this.games).sort((a, b) => this.games[b].end - this.games[a].end);
    for (const id of ids.slice(250)) if (!this.reports[id]) delete this.games[id];
    write(K.games, this.games);
  },
  saveReports() {
    if (!write(K.reports, this.reports)) {
      const ids = Object.keys(this.reports).sort((a, b) => (this.games[a]?.end || 0) - (this.games[b]?.end || 0));
      for (const id of ids.slice(0, Math.ceil(ids.length / 4))) delete this.reports[id];
      write(K.reports, this.reports);
    }
  },
  addXp(n) { this.progress.xp = (this.progress.xp || 0) + n; this.saveProgress(); },
  exportAll() { return JSON.stringify({ app: 'peon-a-peon', v: 1, settings: this.settings, games: this.games, reports: this.reports, progress: this.progress }); },
  importAll(json) {
    const d = JSON.parse(json); if (d.app !== 'peon-a-peon') throw new Error('Ese archivo no es una copia de Peón a Peón.');
    Object.assign(this, { settings: d.settings, games: d.games, reports: d.reports, progress: d.progress });
    this.saveSettings(); this.saveGames(); this.saveReports(); this.saveProgress();
  },
  reset() { for (const k of Object.values(K)) localStorage.removeItem(k); location.reload(); }
};
export const level = xp => { let lv = 1, need = 100, left = xp; while (left >= need) { left -= need; lv++; need = 100 + (lv - 1) * 50; } return { lv, into: left, need }; };
