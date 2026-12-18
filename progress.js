import { levels } from './levels.js';
import { POWERS } from './engine.js';

export const modes = { classic: 'Classic', endless: 'Endless', time: 'Time Attack', tutorial: 'Tutorial' };
export const awards = {
  first: ['First pop', 'Make your first match.'],
  bank: ['Off the wall', 'Score with a bank shot.'],
  drop: ['Free fall', 'Drop 10 bubbles in one shot.'],
  combo: ['On fire', 'Reach a ×5 combo.'],
  powers: ['Full arsenal', 'Fire all six power bubbles.'],
  challenge: ['Supernova', 'Beat a challenge level.'],
  perfect: ['All-star', 'Earn three stars on one level.'],
  endless: ['Marathon', 'Survive 100 shots in Endless.'],
  time: ['Speed demon', 'Score 10,000 in Time Attack.'],
  crown: ['Cosmic champion', 'Clear all 30 Classic levels.'],
};
export const storageKey = 'bubble-mayhem.v1';

function readProfile() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    // A truncated save should not block future writes.
    return null;
  }
}

export class Progress {
  constructor() {
    this.scores = { classic: 0, endless: 0, time: 0 };
    this.settings = {
      sound: true,
      symbols: true,
      guide: true,
      reduce: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false,
    };
    this.stars = Array(levels.length).fill(0);
    this.best = Array(levels.length).fill(0);
    this.used = [];
    this.earned = [];
    this.persistent = true;
    this.refresh();
  }
  // Scores, medals and unlocks are monotonic. A stale tab may add records,
  // but must never undo a better run saved in another tab.
  refresh(keepSettings = false) {
    try {
      const data = readProfile();
      if (!data) return;
      if (!keepSettings) {
        for (const k in this.settings)
          if (typeof data.settings?.[k] === 'boolean') this.settings[k] = data.settings[k];
      }
      const read = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
      for (const k in this.scores) this.scores[k] = Math.max(this.scores[k], read(data.scores?.[k]));
      this.stars = this.stars.map((v, i) => Math.max(v, Math.min(3, read(data.stars?.[i]))));
      this.best = this.best.map((v, i) => Math.max(v, read(data.best?.[i])));
      for (const [key, options] of [
        ['earned', awards],
        ['used', POWERS],
      ]) {
        if (!Array.isArray(data[key])) continue;
        for (const id of Object.keys(options)) {
          if (data[key].includes(id) && !this[key].includes(id)) this[key].push(id);
        }
      }
    } catch {
      this.persistent = false;
    }
  }
  get unlocked() {
    const i = this.stars.indexOf(0);
    return i < 0 ? levels.length : i + 1;
  }
  save() {
    try {
      this.refresh(true);
      const { scores, settings, stars, best, earned, used } = this;
      localStorage.setItem(storageKey, JSON.stringify({ scores, settings, stars, best, earned, used }));
      this.persistent = true;
    } catch {
      this.persistent = false;
    }
  }
  record(g, e) {
    if (g.mode === 'tutorial') return [];
    const before = this.earned.length;
    const newPower = POWERS[e.shot.ammo] && !this.used.includes(e.shot.ammo);
    const best = g.mode === 'classic' ? this.best[g.level - 1] : this.scores[g.mode];
    const improved = g.score > best || g.stars > this.stars[g.level - 1];
    const award = (id, passed) => {
      if (passed && !this.earned.includes(id)) this.earned.push(id);
    };
    this.scores[g.mode] = Math.max(this.scores[g.mode], g.score);
    if (g.mode === 'classic') {
      this.best[g.level - 1] = Math.max(this.best[g.level - 1], g.score);
      this.stars[g.level - 1] = Math.max(this.stars[g.level - 1], g.stars);
    }
    if (newPower) this.used.push(e.shot.ammo);
    award('first', !POWERS[e.shot.ammo] && e.removed.length > 0);
    award('bank', g.banks);
    award('drop', e.fallen.length >= 10);
    award('combo', g.maxCombo === 5);
    award('powers', this.used.length === 6);
    award('perfect', g.stars === 3);
    award('challenge', g.stars && g.config.challenge);
    award('endless', g.mode === 'endless' && g.shots >= 100);
    award('time', g.mode === 'time' && g.score >= 10000);
    award('crown', this.stars.every(Boolean));
    const earned = this.earned.slice(before);
    if (earned.length || improved || newPower) this.save();
    return earned;
  }
}
export const fmt = (value) => value.toLocaleString('en-US');
export function summary(g) {
  const stage =
    g.mode === 'classic' ? `Level ${g.level} · ${g.config.name} ${'★'.repeat(g.stars)}` : `Wave ${g.wave}`;
  return `Bubble Mayhem · ${modes[g.mode]}\n${stage.trim()}\n${fmt(g.score)} points · ${g.shots} shots · Best combo ×${g.maxCombo} · ${g.drops} dropped\nCan you beat my score?`;
}
