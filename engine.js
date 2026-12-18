import { levels, COLORS, tutorial } from './levels.js';

export const D = 42,
  R = D / 2,
  STEP = R * Math.sqrt(3),
  WIDTH = D * 10;
export const HEIGHT = 698,
  DANGER = 552,
  GUN = { x: WIDTH / 2, y: 632 };
export const MAX_ANGLE = 1.29;
export const BOMB_RADIUS = D * 2;
export const STAR_RATIOS = [0, 35, 72];
export const POWERS = {
  bomb: ['Bomb', 'Blast a wide circle around the point of impact.'],
  lightning: ['Lightning', 'Zap the entire row you hit.'],
  rainbow: ['Rainbow', 'Pop every color group touching your shot.'],
  sniper: ['Sniper', 'Pierce up to five bubbles in a straight line.'],
  freeze: ['Freeze', 'Hit one bubble and stop the ceiling for six shots.'],
  blast: ['Color Blast', 'Clear all ordinary bubbles of the color you hit.'],
};
export const OBSTACLES = {
  stone: ['Stone', 'Immune to matching. Cut it loose or use a power.'],
  armor: ['Armor', 'Match twice. The first hit cracks the shield.'],
  mystery: ['Mystery', 'Land beside it to reveal the hidden color.'],
  anchor: ['Anchor', 'Supports floating clusters. Pop a neighbor or hit it with a power.'],
};
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const row = (k) => Math.floor(k / 10);
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const aim = (x, y) => clamp(Math.atan2(x - GUN.x, Math.max(1, GUN.y - y)), -MAX_ANGLE, MAX_ANGLE);

function cell(ch, hidden) {
  if (ch === '#') return { type: 'stone' };
  if (ch === '@') return { type: 'anchor' };
  if (ch === '?') return { type: 'mystery', color: hidden };
  return { type: ch === ch.toUpperCase() ? 'armor' : 'normal', color: ch.toLowerCase() };
}

export class Game {
  constructor(mode = 'classic', level = 1, random = Math.random) {
    this.mode = mode;
    this.level = level;
    this.random = random;
    this.config = mode === 'tutorial' ? tutorial : levels[level - 1];
    this.board = new Map();
    this.score = this.shots = this.combo = this.maxCombo = this.drops = 0;
    this.banks = this.frozen = this.depth = this.parity = this.pressure = 0;
    this.seconds = 120;
    this.wave = 1;
    this.interval = this.config.interval;
    this.powers = [];
    this.over = null;
    if (this.arcade) {
      this.refill();
    } else {
      const { rows, palette } = this.config;
      rows.forEach((line, r) =>
        [...line].forEach((ch, c) => {
          if (ch !== '.') this.board.set(r * 10 + c, cell(ch, palette[(c + r + level) % palette.length]));
        }),
      );
    }
    this.initialCount = this.board.size;
    this.specialAt = mode === 'classic' ? 5 + (level % 3) : 6;
    this.ammoCount = 0;
    if (mode === 'tutorial') {
      this.current = 'b';
      this.next = 'g';
    } else {
      this.current = this.draw();
      this.next = this.draw(this.current);
    }
  }

  get arcade() {
    return this.mode === 'endless' || this.mode === 'time';
  }
  get top() {
    return this.depth * STEP;
  }
  get difficulty() {
    return Math.floor(this.shots / 15) + this.wave - 1;
  }
  get stars() {
    if (this.over !== 'won') return 0;
    const ratio = this.score / this.initialCount;
    return 1 + Number(ratio >= STAR_RATIOS[1]) + Number(ratio >= STAR_RATIOS[2]);
  }

  pick(items) {
    return items[Math.floor(this.random() * items.length)];
  }
  odd(r) {
    return (r + this.parity) & 1;
  }
  pos(k) {
    const r = row(k);
    return { x: R + (k % 10) * D + this.odd(r) * R, y: this.top + R + r * STEP };
  }

  neighbors(k) {
    const r = row(k),
      c = k % 10,
      shift = this.odd(r);
    const keys = [];
    if (c > 0) keys.push(k - 1);
    if (c < 9 - shift) keys.push(k + 1);
    for (const dr of [-1, 1]) {
      if (r + dr < 0) continue;
      for (const col of [c - 1 + shift, c + shift]) {
        if (col >= 0 && col < 9 + shift) keys.push((r + dr) * 10 + col);
      }
    }
    return keys;
  }

  flood(seeds, accepts) {
    const seen = new Set(seeds);
    for (const k of seen) {
      for (const n of this.neighbors(k)) {
        const b = this.board.get(n);
        if (b && !seen.has(n) && accepts(b)) seen.add(n);
      }
    }
    return seen;
  }

  cluster(k) {
    const color = this.board.get(k).color;
    return this.flood([k], (b) => b.type !== 'mystery' && b.color === color);
  }

  loose() {
    const roots = [];
    for (const [k, b] of this.board) if (k < 10 || b.type === 'anchor') roots.push(k);
    const supported = this.flood(roots, () => true);
    return [...this.board.keys()].filter((k) => !supported.has(k));
  }

  // Favor exposed colors, with enough variation to make a swap worthwhile.
  colors() {
    const all = new Set(),
      exposed = new Set();
    for (const [k, b] of this.board) {
      if (!b.color) continue;
      all.add(b.color);
      if (b.type !== 'mystery' && this.neighbors(k).some((n) => n > k && !this.board.has(n))) {
        exposed.add(b.color);
      }
    }
    return { all, exposed };
  }

  normal(exclude) {
    const { all, exposed } = this.colors();
    const pool = [...(exposed.size && this.random() < 0.82 ? exposed : all)];
    if (!pool.length) return 'bomb';
    if (pool.length > 1 && pool.includes(exclude) && this.random() < 0.72)
      pool.splice(pool.indexOf(exclude), 1);
    return this.pick(pool);
  }

  draw(exclude) {
    if (++this.ammoCount === this.specialAt && this.mode !== 'tutorial') {
      this.specialAt += 6 + Math.floor(this.random() * 3);
      if (!this.powers.length) {
        this.powers = Object.keys(POWERS);
        const index =
          this.mode === 'classic' && this.ammoCount <= 7
            ? this.level % 10 === 0
              ? 3
              : (this.level - 1) % 6
            : Math.floor(this.random() * 6);
        return this.powers.splice(index, 1)[0];
      }
      return this.powers.splice(Math.floor(this.random() * this.powers.length), 1)[0];
    }
    return this.normal(exclude);
  }
  swap() {
    [this.next, this.current] = [this.current, this.next];
  }

  addRow(r) {
    const palette = COLORS.slice(0, Math.min(6, 4 + Math.floor(this.difficulty / 2)));
    let color;
    for (let c = 0; c < 10 - this.odd(r); c++) {
      if (!color || this.random() < 0.53) color = this.pick(palette);
      const roll = this.random();
      let ch = color;
      if (this.difficulty >= 2 && roll < 0.05) ch = color.toUpperCase();
      else if (this.difficulty >= 3 && roll < 0.09) ch = '?';
      else if (r > 0 && this.difficulty >= 1 && roll > 0.94) ch = '#';
      this.board.set(r * 10 + c, cell(ch, color));
    }
  }
  refill() {
    this.parity = this.pressure = 0;
    const rows = this.mode === 'time' ? 5 : Math.min(8, 5 + Math.floor(this.difficulty / 2));
    for (let r = 0; r < rows; r++) this.addRow(r);
    this.interval = Math.max(3, 6 - Math.floor(this.difficulty / 2));
  }
  descend() {
    this.pressure = 0;
    if (this.arcade) {
      this.parity ^= 1;
      this.board = new Map([...this.board].map(([k, b]) => [k + 10, b]));
      this.interval = Math.max(3, 6 - Math.floor(this.difficulty / 2));
      this.addRow(0);
    } else this.depth++;
  }

  // Ray against expanded circles (moving radius + stationary radius).
  // The same segments drive the reticle, animation, bank bonus and impact.
  trace(angle, ammo = this.current) {
    angle = clamp(angle, -MAX_ANGLE, MAX_ANGLE);
    let dx = Math.sin(angle);
    const dy = -Math.cos(angle);
    let x = GUN.x,
      y = GUN.y,
      length = 0,
      banks = 0,
      lastPierceBank = 0;
    const points = [{ x, y, length }],
      pierced = new Set();
    const sniper = ammo === 'sniper';
    const targets = [...this.board.keys()].map((k) => ({ k, ...this.pos(k) }));
    while (true) {
      const toWall = dx ? ((dx > 0 ? WIDTH - R : R) - x) / dx : Infinity;
      const toRoof = (this.top + R - y) / dy;
      let t = Math.min(toWall, toRoof);
      let hit = null;
      const passes = [];
      for (const b of targets) {
        if (pierced.has(b.k)) continue;
        const ax = b.x - x,
          ay = b.y - y;
        const projection = ax * dx + ay * dy;
        const offset = ax * dy - ay * dx;
        if (projection < 0 || Math.abs(offset) >= D - 1e-7) continue;
        const entry = Math.max(0, projection - Math.sqrt(D * D - offset * offset));
        if (entry > t) continue;
        if (sniper) passes.push({ key: b.k, entry });
        else {
          hit = b.k;
          t = entry;
        }
      }
      for (const p of passes.sort((a, b) => a.entry - b.entry)) {
        pierced.add(p.key);
        lastPierceBank = banks;
        if (pierced.size === 5) {
          hit = p.key;
          t = p.entry;
          break;
        }
      }
      x += dx * t;
      y += dy * t;
      length += t;
      points.push({ x, y, length });
      if (hit !== null || toRoof <= toWall) {
        const slot = this.snap(x, y, hit);
        const target = hit ?? slot;
        // A bounce after the last sniper hit cannot earn a bank bonus.
        const banked = (sniper ? lastPierceBank : banks) > 0;
        return { ammo, points, length, x, y, banks, banked, hit, slot, target, pierced: [...pierced] };
      }
      banks++;
      dx = -dx;
    }
  }

  snap(x, y, hit) {
    const candidates =
      hit === null ? Array.from({ length: 10 - this.parity }, (_, i) => i) : this.neighbors(hit);
    let nearest = null,
      best = Infinity;
    for (const k of candidates) {
      if (this.board.has(k)) continue;
      const d = dist({ x, y }, this.pos(k));
      if (d < best) {
        best = d;
        nearest = k;
      }
    }
    return nearest;
  }

  // Read-only so the reticle can preview the same cells that impact resolves.
  powerTargets(shot) {
    const { ammo, slot, hit, pierced } = shot;
    const keys = [...this.board.keys()];
    const center = hit ?? slot;
    switch (ammo) {
      case 'bomb':
        return keys.filter((k) => dist(this.pos(k), this.pos(center)) <= BOMB_RADIUS + 1e-7);
      case 'lightning':
        return keys.filter((k) => row(k) === row(center));
      case 'sniper':
        return pierced;
      case 'blast': {
        const color = this.board.get(hit)?.color;
        return keys.filter(
          (k) =>
            k === hit || (color && this.board.get(k).type === 'normal' && this.board.get(k).color === color),
        );
      }
      case 'freeze':
        return hit === null ? [] : [hit];
      case 'rainbow': {
        const found = new Set();
        for (const n of this.neighbors(slot)) {
          if (this.board.get(n)?.color) for (const k of this.cluster(n)) found.add(k);
        }
        return [...found];
      }
    }
  }

  resolve(shot) {
    if (this.over) throw new Error('Round ended');
    const { ammo, slot, hit, banks } = shot;
    const power = POWERS[ammo];
    const banked = shot.banked ?? banks > 0;
    const event = { shot, banked, removed: [], fallen: [], changed: [], points: 0, descended: false };
    this.shots++;
    if (slot === null && (!power || ammo === 'rainbow')) {
      this.over = 'lost';
      return event;
    }
    event.center = this.pos(hit ?? slot);
    const record = (k) => ({ ...this.pos(k), ...this.board.get(k) });
    const reveal = (k) => {
      if (this.board.get(k)?.type === 'mystery') {
        this.board.get(k).type = 'normal';
        event.changed.push(record(k));
      }
    };
    if (!power || ammo === 'rainbow') this.neighbors(slot).forEach(reveal);
    reveal(hit);
    let targets;
    if (power) {
      targets = new Set(this.powerTargets(shot));
    } else {
      this.board.set(slot, cell(ammo));
      targets = this.cluster(slot);
      if (targets.size < 3) targets.clear();
    }
    // Adjacent pops break anchor fields. Cracking a shell alone isn't a pop.
    for (const k of targets) {
      if (this.board.get(k).type === 'armor') continue;
      for (const n of this.neighbors(k)) if (this.board.get(n)?.type === 'anchor') targets.add(n);
    }
    for (const k of targets) {
      const b = this.board.get(k);
      if (b.type === 'armor') {
        b.type = 'normal';
        event.changed.push(record(k));
      } else {
        event.removed.push(record(k));
        this.board.delete(k);
      }
    }
    for (const k of this.loose()) {
      event.fallen.push(record(k));
      this.board.delete(k);
    }
    const pops = event.removed.length,
      drops = event.fallen.length;
    this.drops += drops;
    this.combo = targets.size ? Math.min(5, this.combo + 1) : 0;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (this.combo && banked) this.banks++;
    const base = 10 * targets.size + 5 * Math.max(0, pops - 3) + 25 * drops;
    event.points = Math.round(base * (this.combo || 1) * (banked ? 1.5 : 1));
    this.score += event.points;

    // A wave-clearing shot counts toward the six-shot freeze too.
    const hold = ammo === 'freeze' || this.frozen > 0;
    if (ammo === 'freeze') this.frozen = 6;
    else if (this.frozen > 0) this.frozen--;
    if (this.board.size === 0) {
      if (this.arcade) {
        this.wave++;
        event.wave = this.wave;
        this.refill();
      } else {
        this.over = 'won';
        return event;
      }
    } else if (!hold && ++this.pressure >= this.interval) {
      event.descended = true;
      this.descend();
    }
    if ([...this.board.keys()].some((k) => this.pos(k).y + R >= DANGER)) {
      this.over = 'lost';
      return event;
    }
    const { all } = this.colors();
    this.current = POWERS[this.next] || all.has(this.next) ? this.next : this.normal();
    this.next = this.mode === 'tutorial' && this.shots === 1 ? 'p' : this.draw(this.current);
    return event;
  }

  tick(seconds) {
    if (this.mode !== 'time' || this.over) return;
    this.seconds = Math.max(0, this.seconds - seconds);
    if (!this.seconds) this.over = 'timeout';
  }
}
