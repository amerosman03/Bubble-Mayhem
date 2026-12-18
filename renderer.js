import { WIDTH, HEIGHT, R, GUN, STEP, DANGER, BOMB_RADIUS, POWERS, clamp } from './engine.js';

const inks = {
  b: ['#b3ffff', '#00dfff', '#007cff', '#1825b8'],
  p: ['#ffc6ef', '#ff59bf', '#ff1a72', '#a40672'],
  g: ['#eaff84', '#7cf52a', '#00ce68', '#008584'],
  y: ['#ffffcc', '#fff737', '#ffbe00', '#e67200'],
  v: ['#f5cbff', '#d477ff', '#9b2aff', '#5013ba'],
  o: ['#fff1a8', '#ffac43', '#ff5c09', '#c52530'],
  stone: ['#e8edff', '#9fa9d2', '#646d9c', '#22244a'],
  anchor: ['#ffe5ae', '#ffae47', '#ad501e', '#542048'],
  mystery: ['#cd9bff', '#8259ee', '#462395', '#22095b'],
  bomb: ['#ffbf96', '#ff5342', '#a40941', '#4d0c40'],
  lightning: ['#fff89e', '#ffcf00', '#ff8600', '#b63206'],
  sniper: ['#ffb8f0', '#ff4d92', '#cf1676', '#6e167e'],
  freeze: ['#efffff', '#85faff', '#10bfff', '#253ad6'],
  rainbow: ['#fffda6', '#fb9dfb', '#823edd', '#5019b8'],
  blast: ['#eee0ff', '#de73ff', '#9024ec', '#3d15a1'],
};

const shapes = {
  b: 'M0 -10L9 0 0 10 -9 0Z',
  g: 'M0 -10L10 7H-10Z',
  p: 'M0 9C-21 -4 -7 -15 0 -6C7 -15 21 -4 0 9',
  v: 'M-8 -8H8V8H-8Z',
  o: 'M-3 -10H3V-3H10V3H3V10H-3V3H-10V-3H-3Z',
  y: 'M0 -11L3 -4 11 -3 5 2 7 10 0 6 -7 10 -5 2 -11 -3 -3 -4Z',
  lightning: 'M1 -13H10L3 -2H9L-6 14 -2 3H-9Z',
  stone: 'M-14 -3L-8 -12 4 -15 13 -8 15 4 7 14 -5 14 -14 7Z',
};
const TAU = 2 * Math.PI;
function circle(ctx, x, y, r, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function line(ctx, path, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(path));
}
function fill(ctx, path, color) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(path));
}
function stops(g, list) {
  list.forEach((color, i) => g.addColorStop(i / (list.length - 1), color));
  return g;
}
function label(ctx, text, x, y, size, color = '#fff', border = '#100946') {
  ctx.font = `${size}px Lilita, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, size * 0.18);
  ctx.strokeStyle = border;
  ctx.strokeText(text, x, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function symbol(ctx, type, c) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const light = '#fff',
    dark = c[3];
  switch (type) {
    case 'bomb':
      line(ctx, 'M0 -6Q0 -13 7 -10', light, 2.4);
      circle(ctx, -1, 2, 9.3, '#21123f', light, 1.4);
      line(ctx, 'M-6 0Q-5 -3 -2 -3', light, 1.8);
      ctx.save();
      ctx.translate(8, -10);
      ctx.scale(0.43, 0.43);
      fill(ctx, shapes.y, '#ffec36');
      ctx.restore();
      break;
    case 'sniper':
      circle(ctx, 0, 0, 9, null, light, 2.4);
      circle(ctx, 0, 0, 2.2, light);
      line(ctx, 'M-13 0H-6 M13 0H6 M0 -13V-6 M0 13V6', light, 2.4);
      break;
    case 'freeze':
      for (let i = 0; i < 6; i++) {
        line(ctx, 'M0 0V-13M-3 -10L0 -7 3 -10', light, 2.4);
        ctx.rotate(TAU / 6);
      }
      break;
    case 'rainbow':
      ctx.save();
      for (let i = 0; i < 6; i++) {
        circle(ctx, 0, -7, 5.5, inks['poygbv'[i]][1], light, 1.2);
        ctx.rotate(TAU / 6);
      }
      ctx.restore();
      circle(ctx, 0, 0, 4.5, light);
      break;
    case 'blast':
      for (let i = 0; i < 8; i++) {
        line(ctx, 'M0 -9V-13', light, 2);
        ctx.rotate(TAU / 8);
      }
      circle(ctx, 0, 0, 6.8, '#ff61b0', light, 2.5);
      break;
    case 'anchor':
      circle(ctx, 0, -8, 3, null, light, 2.5);
      line(ctx, 'M0 -5V10M-6 -2H6M-10 4Q0 17 10 4M-10 7V2L-6 4M10 7V2L6 4', light, 2.8);
      break;
    case 'mystery':
      line(ctx, 'M-6 -5C-6 -14 7 -14 7 -6C7 -1 0 -2 0 4', light, 4.5);
      circle(ctx, 0, 10, 2.5, light);
      break;
    case 'stone':
      fill(ctx, shapes.stone, '#424578');
      fill(ctx, 'M-12 -3L-7 -11 3 -14 10 -8 6 2 -4 7Z', '#979ccc');
      fill(ctx, 'M-12 -3L-7 -11 3 -14 1 -7Z', '#ced1e6');
      fill(ctx, 'M6 2L10 -8 13 -5 14 3 6 12Z', '#7177aa');
      break;
    default:
      ctx.save();
      if (type !== 'lightning') {
        ctx.scale(0.76, 0.76);
        ctx.globalAlpha = 0.83;
      }
      line(ctx, shapes[type], dark + '80', 2.6);
      fill(ctx, shapes[type], light);
      ctx.restore();
  }
}

const sprites = new Map();
function sprite(type, color, symbols) {
  const kind = type === 'normal' || type === 'armor' ? color : type;
  const key = kind + type + symbols;
  if (sprites.has(key)) return sprites.get(key);
  const c = inks[kind];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  const ctx = canvas.getContext('2d');
  ctx.scale(3, 3);
  ctx.translate(24, 24);
  circle(ctx, 0, 1, 21, '#080436a0');
  const body = stops(ctx.createRadialGradient(-5, -9, 0, 0, 0, 21), c);
  circle(ctx, 0, 0, 20.3, body, c[2], 1.1);
  const shine = stops(ctx.createRadialGradient(1, 16, 0, 0, 13, 17), [c[0] + 'd9', c[1] + '77', c[2] + '00']);
  circle(ctx, 0, 0, 19.7, shine);
  circle(ctx, 0, 0, 19.6, null, c[0] + 'a8', 1.2);
  fill(
    ctx,
    'M-16 -8Q-9 -23 8 -16Q16 -11 14 -5Q-1 -9 -15 0Z',
    stops(ctx.createLinearGradient(0, -18, 0, 0), ['#ffffffad', '#ffffff00']),
  );
  if (symbols || type !== 'normal') symbol(ctx, kind, c);
  ctx.lineCap = 'round';
  line(ctx, 'M-14 -8Q-12 -13 -6 -15', '#fffffff5', 3.7);
  circle(ctx, -15, -3, 1.35, '#ffffffcc');
  line(ctx, 'M9 15Q15 12 16 6', '#ffffff99', 1.5);
  if (type === 'armor') {
    const steel = stops(ctx.createLinearGradient(0, -20, 0, 20), [
      '#fff',
      '#c3cff7',
      '#687bad',
      '#d5eaff',
      '#647293',
    ]);
    circle(ctx, 0, 0, 17.6, null, '#2c3164', 5);
    circle(ctx, 0, 0, 17.6, null, steel, 3.5);
    for (let i = 0; i < 6; i++) {
      circle(ctx, 17.5, 0, 2.1, steel, '#242954');
      ctx.rotate(TAU / 6);
    }
  }
  sprites.set(key, canvas);
  return canvas;
}

export function badge(type) {
  const canvas = sprite(type, 'b', true);
  return canvas.toDataURL();
}
function bubble(ctx, b, x, y, symbols, scale = 1) {
  const s = 24 * scale;
  const img =
    typeof b === 'string' ? sprite(POWERS[b] ? b : 'normal', b, symbols) : sprite(b.type, b.color, symbols);
  ctx.drawImage(img, x - s, y - s, s * 2, s * 2);
}
function along(path, t) {
  const points = path.points;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    if (t <= b.length) {
      const f = (t - a.length) / (b.length - a.length || 1);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
  }
  return points.at(-1);
}
function metal(ctx, colors) {
  return stops(ctx.createLinearGradient(-24, -16, 24, 20), colors);
}

function launcher(ctx, angle, ammo, next, combo, symbols, kick) {
  ctx.save();
  ctx.translate(GUN.x, GUN.y + kick);
  const steel = metal(ctx, ['#fff', '#a9dcff', '#7670eb', '#4131ae', '#8564ff']);
  const blue = metal(ctx, ['#767bff', '#383bb4', '#24116e']);
  circle(ctx, 0, 0, 41, '#14104f', '#644afa', 2);
  circle(ctx, 0, 0, 36, blue, '#aaaaff', 2);
  // Split barrel follows the exact angle used in the simulation.
  ctx.save();
  ctx.rotate(angle);
  for (const sign of [1, -1]) {
    ctx.save();
    ctx.scale(sign, 1);
    const wing = 'M20 -18L18 -46Q23 -51 28 -45L34 -18 29 -7Z';
    line(ctx, wing, '#100a44', 4);
    fill(ctx, wing, steel);
    line(ctx, 'M24 -41L27 -25', '#96ffff', 3);
    ctx.restore();
  }
  fill(ctx, 'M-8 -37L0 -47 8 -37Z', '#baffff');
  ctx.restore();
  circle(ctx, 0, 0, 30, '#100e46', '#00e7ff', 2.5);
  if (ammo) bubble(ctx, ammo, 0, 0, symbols, 1.18);
  ctx.restore();

  ctx.save();
  ctx.translate(65, 631);
  circle(ctx, 0, 1, 33, '#2c247f', '#7667de', 1.8);
  circle(ctx, 0, 0, 29, '#14104b');
  bubble(ctx, next, 0, 0, symbols, 0.94);
  for (let i = 0; i < 2; i++) {
    line(ctx, 'M-26 -3Q-20 -31 7 -25', '#c1ffff', 2.8);
    fill(ctx, 'M6 -31L15 -22 3 -20Z', '#c1ffff');
    ctx.rotate(Math.PI);
  }
  ctx.restore();
  label(ctx, POWERS[next]?.[0].toUpperCase() || 'NEXT', 65, 679, 14.5, '#bbdeff');
  label(ctx, POWERS[ammo]?.[0].toUpperCase() || '', 210, 683, 16, '#fff593');
  label(ctx, '×' + Math.max(1, combo), 355, 634, combo > 1 ? 36 : 31, combo > 1 ? '#ffde36' : '#e7dcff');
  label(ctx, 'COMBO', 355, 679, 14.5, '#bbdeff');
}

export class Renderer {
  constructor(canvas, rack, settings) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rack = rack.getContext('2d');
    this.settings = settings;
    this.reset();
  }
  reset() {
    this.time = 0;
    this.fx = [];
    this.shake = 0;
    this.slide = 0;
    this.recoil = 0;
    this.cache = null;
    this.boardShot = -1;
    this.idleSince = null;
  }
  resize() {
    const scale = Math.min(3, Math.max(1, (this.canvas.clientWidth / WIDTH) * devicePixelRatio));
    for (const ctx of [this.rack, this.ctx]) {
      ctx.canvas.width = Math.round(WIDTH * scale);
      ctx.canvas.height = Math.round(HEIGHT * scale);
      ctx.setTransform(ctx.canvas.width / WIDTH, 0, 0, ctx.canvas.height / HEIGHT, 0, 0);
    }
    this.boardShot = -1;
  }

  burst(e) {
    const { shot } = e;
    const { x, y } = e.center || shot;
    const motion = !this.settings.reduce;
    const push = (type, point, life, extra) =>
      this.fx.push({ type, x: point.x, y: point.y, t: 0, life, ...extra });
    for (const b of e.removed) {
      const color = inks[b.color || b.type][1];
      push('ring', b, 0.27, { color });
      if (motion)
        for (let i = 0; i < (e.removed.length > 15 ? 4 : 9); i++) {
          const a = Math.random() * TAU,
            v = 55 + Math.random() * 150;
          push('bit', b, 0.32 + Math.random() * 0.26, {
            vx: Math.sin(a) * v,
            vy: Math.cos(a) * v - 60,
            color: i % 3 ? color : '#fff',
            r: 2 + Math.random() * 3,
          });
        }
    }
    for (const b of e.changed) push('ring', b, 0.35, { color: '#fff' });
    for (const b of e.fallen)
      push('fall', b, motion ? 1.12 : 0.18, { b, vx: Math.random() * 180 - 90, vy: -70 - Math.random() * 220 });
    if (POWERS[shot.ammo]) {
      if (motion) this.shake = shot.ammo === 'bomb' ? 7 : 2.8;
      if (shot.ammo === 'lightning') push('bolt', { x, y }, 0.38);
      else if (shot.ammo === 'sniper') push('ray', shot, 0.32, { shot });
      else push('ring', { x, y }, 0.46, { color: inks[shot.ammo][1], big: true });
    }
    if (e.points) {
      const text = [e.banked ? 'BANK!' : '', e.fallen.length ? 'DROP ×' + e.fallen.length : '']
        .filter(Boolean)
        .join('  ');
      push('points', { x: clamp(shot.x, 88, WIDTH - 88), y: clamp(shot.y + 40, 106, DANGER - 3) }, 0.94, {
        text,
        value: e.points,
      });
    }
    if (e.descended) this.slide = 1;
  }

  effects(dt) {
    const ctx = this.ctx,
      reduced = this.settings.reduce;
    for (const f of this.fx) {
      f.t += dt;
      const p = clamp(f.t / f.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      switch (f.type) {
        case 'ring':
          circle(
            ctx,
            f.x,
            f.y,
            reduced ? 20 : 12 + p * (f.big ? 98 : 21),
            f.color + '35',
            f.color,
            f.big ? 6 : 3,
          );
          break;
        case 'bit':
          circle(ctx, f.x + f.t * f.vx, f.y + f.t * f.vy + 240 * f.t ** 2, f.r * (1 - p / 2), f.color);
          break;
        case 'fall':
          ctx.globalAlpha = reduced ? 1 - p : 1 - p ** 4;
          bubble(
            ctx,
            f.b,
            f.x + (reduced ? 0 : f.vx * f.t),
            f.y + (reduced ? 0 : f.vy * f.t + 950 * f.t ** 2),
            this.settings.symbols,
            1 - p * 0.25,
          );
          break;
        case 'points': {
          ctx.globalAlpha = Math.min(1, (1 - p) * 4);
          const y = f.y - (reduced ? 0 : 56 * p);
          label(ctx, '+' + f.value, f.x, y, 28, '#fff882');
          if (f.text) label(ctx, f.text, f.x, y + 23, 16, '#89ffff');
          break;
        }
        case 'bolt':
          ctx.shadowColor = '#ffce00';
          ctx.shadowBlur = 22;
          line(ctx, `M0 ${f.y} l70 -8 12 10 65 -9 13 15 71 -14 40 12 46 -14 16 13 87 -4`, '#fff', 6);
          break;
        case 'ray':
          ctx.shadowColor = '#ff4a9e';
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.moveTo(GUN.x, GUN.y);
          for (const q of f.shot.points) ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = '#ffcefb';
          ctx.lineWidth = 7;
          ctx.stroke();
          break;
      }
      ctx.restore();
    }
    if (this.fx.length) this.fx = this.fx.filter((f) => f.t < f.life);
  }

  trajectory(game, angle) {
    const ctx = this.ctx;
    if (this.cache?.angle !== angle || this.cache.shots !== game.shots || this.cache.ammo !== game.current) {
      const path = game.trace(angle);
      const ammo = game.current;
      // Mystery colors must stay hidden until impact.
      const preview =
        ['sniper', 'lightning', 'blast'].includes(ammo) &&
        !(ammo === 'blast' && game.board.get(path.hit)?.type === 'mystery')
          ? game.powerTargets(path).map((k) => game.pos(k))
          : [];
      this.cache = { angle, shots: game.shots, ammo, path, preview };
    }
    const path = this.cache.path;
    const shade = inks[game.current][1];
    const start = 54 + (this.settings.reduce ? 0 : (this.time * 35) % 16);
    const length = this.settings.guide ? path.length : Math.min(154, path.length);
    for (let t = start; t < length; t += 16) {
      const q = along(path, t);
      circle(ctx, q.x, q.y, 3, '#ffffffcf', shade, 1);
    }
    if (!this.settings.guide) return;
    for (const p of path.points.slice(1, -1)) circle(ctx, p.x, p.y, 5, '#fff', shade, 2);
    const powers = POWERS[game.current];
    const target =
      game.current === 'bomb' ? path.target : powers && game.current !== 'rainbow' ? path.hit : path.slot;
    for (const q of this.cache.preview) {
      circle(ctx, q.x, q.y, R - 2, shade + '33', '#ffffffcc', 2.2);
    }
    if (target !== null) {
      const q = game.pos(target);
      ctx.save();
      ctx.setLineDash([5, 4]);
      if (game.current === 'bomb') circle(ctx, q.x, q.y, BOMB_RADIUS, shade + '26', '#ffdea5', 2);
      circle(ctx, q.x, q.y, R - 1, shade + '42', '#ffffffcc', 2);
      ctx.restore();
    }
  }
  drawBoard(game, offsetX, offsetY) {
    const ctx = this.rack,
      reduced = this.settings.reduce;
    this.boardShot = game.shots;
    this.boardSymbols = this.settings.symbols;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    ctx.translate(offsetX, offsetY);
    const warning = [...game.board.keys()].some((k) => game.pos(k).y > DANGER - 2.5 * R);
    const danger = warning ? '#ff4069' : '#ff6ba6ac';
    ctx.fillStyle = stops(ctx.createLinearGradient(0, DANGER, 0, HEIGHT), [
      '#ff315516',
      '#130e4c55',
      '#160e51a3',
    ]);
    ctx.fillRect(0, DANGER, WIDTH, HEIGHT - DANGER);
    ctx.setLineDash([8, 7]);
    line(ctx, 'M0 ' + DANGER + 'H420', danger, 1.8);
    ctx.setLineDash([]);
    for (const x of [12, 408]) {
      ctx.save();
      ctx.translate(x, DANGER);
      fill(ctx, 'M-10 7L0 -10 10 7Z', danger);
      label(ctx, '!', 0, 1, 12, '#160932', danger);
      ctx.restore();
    }

    ctx.save();
    const dy = reduced ? 0 : -this.slide * this.slide * STEP;
    ctx.translate(0, dy);
    if (game.top > 0 || game.arcade) {
      ctx.fillStyle = '#221864';
      ctx.fillRect(0, 0, WIDTH, game.top);
      for (let r = 0; r < game.depth; r++) {
        const i = r * STEP;
        line(ctx, `M0 ${i}H420`, '#6554bd', 2);
        for (let j = 0; j < 10; j++) circle(ctx, 21 + j * 42, i + 17, 4, '#140e44', '#433289');
      }
      line(ctx, 'M0 ' + game.top + 'H420', game.frozen ? '#92ffff' : '#9886ff', 5);
    }
    for (const [k, b] of game.board) {
      const q = game.pos(k);
      bubble(ctx, b, q.x, q.y, this.settings.symbols);
    }
    ctx.restore();
    ctx.restore();
  }

  draw(game, angle, flight, dt) {
    const ctx = this.ctx,
      reduced = this.settings.reduce;
    this.time += dt;
    const moving = this.slide > 0 || this.shake > 0;
    this.slide = Math.max(0, this.slide - dt * 5);
    this.shake = Math.max(0, this.shake - dt * 28);
    this.recoil = Math.max(0, this.recoil - dt * 44);
    const offsetX = reduced ? 0 : Math.sin(this.time * 86) * this.shake;
    const offsetY = reduced ? 0 : Math.cos(this.time * 134) * this.shake;
    // Stationary bubbles stay on their own layer while the aim and particles animate.
    const dirty = this.boardShot !== game.shots || this.boardSymbols !== this.settings.symbols;
    if (dirty || moving) this.drawBoard(game, offsetX, offsetY);
    const idle = !flight && !moving && !this.fx.length && !this.recoil && !game.over;
    if (
      idle &&
      !dirty &&
      this.idleSince !== null &&
      this.cache?.angle === angle &&
      this.cache.ammo === game.current &&
      this.guide === this.settings.guide &&
      this.reduced === reduced &&
      (reduced || this.time - this.idleSince < 1 / 30)
    )
      return;
    this.idleSince = idle ? this.time : null;
    this.guide = this.settings.guide;
    this.reduced = reduced;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    ctx.translate(offsetX, offsetY);
    if (game.frozen) label(ctx, 'FROZEN ×' + game.frozen, 210, DANGER + 17, 16, '#98fcff');
    if (!flight && !game.over) this.trajectory(game, angle);
    launcher(
      ctx,
      angle,
      flight ? null : game.current,
      game.next,
      game.combo,
      this.settings.symbols,
      reduced ? 0 : this.recoil,
    );
    if (flight) {
      const q = along(flight.shot, flight.travel);
      if (!reduced)
        for (let i = 1; i <= 4; i++) {
          const a = along(flight.shot, Math.max(0, flight.travel - i * 9));
          circle(ctx, a.x, a.y, 19 - i * 3, inks[game.current][1] + '52');
        }
      bubble(ctx, game.current, q.x, q.y, this.settings.symbols);
    }
    this.effects(dt);
    ctx.restore();
  }
}
