import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, WIDTH, R, D, STEP, GUN, DANGER, MAX_ANGLE, POWERS, dist, aim } from '../engine.js';
import { levels } from '../levels.js';
import { Progress, summary } from '../progress.js';
import { play, seeded } from './playthrough.js';

function setup(entries) {
  const g = new Game('classic', 1, seeded(1));
  g.board.clear();
  for (const [key, value] of Object.entries(entries)) {
    g.board.set(Number(key), typeof value === 'string' ? { color: value, type: 'normal' } : value);
  }
  return g;
}
const shoot = (g, ammo, slot, hit, banks = 0) => g.resolve({ ammo, slot, hit, banks });
const near = (a, b) => assert(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('offset hex neighbors are symmetric, including after a row insertion', () => {
  const g = new Game('endless');
  for (let p = 0; p < 2; p++) {
    assert.equal(g.neighbors(13).length, 6);
    for (let r = 0; r < 15; r++)
      for (let col = 0; col < 10 - g.odd(r); col++) {
        const k = r * 10 + col;
        for (const n of g.neighbors(k)) {
          assert(g.neighbors(n).includes(k));
          near(dist(g.pos(n), g.pos(k)), D);
          assert(g.pos(n).x >= R && g.pos(n).x <= WIDTH - R);
        }
      }
    const before = g.pos(15);
    g.descend();
    assert.equal(g.pos(25).x, before.x);
    near(g.pos(25).y, before.y + STEP);
  }
});

test('circle impacts are continuous and snap to a vacant adjacent cell', () => {
  const g = setup({ 4: 'b', 5: 'p', 14: 'g' });
  const hit = g.trace(0);
  assert.equal(hit.hit, 14);
  near(hit.y, g.pos(14).y + D);
  assert([24, 25].includes(hit.slot));
  for (const level of [1, 5, 10, 15, 20, 25, 30]) {
    const board = new Game('classic', level);
    for (let i = -250; i <= 250; i++) {
      const path = board.trace((i * MAX_ANGLE) / 250);
      assert.notEqual(path.slot, null);
      assert(!board.board.has(path.slot));
      assert(dist(path, board.pos(path.slot)) < R * 1.15);
      if (path.hit === null) near(path.y, board.top + R);
      else {
        assert(board.neighbors(path.hit).includes(path.slot));
        near(dist(path, board.pos(path.hit)), D);
      }
      // The whole path must be clear up to its first point of impact.
      for (let j = 1; j < path.points.length; j++) {
        const a = path.points[j - 1],
          b = path.points[j];
        for (const key of board.board.keys()) {
          const c = board.pos(key),
            dx = b.x - a.x,
            dy = b.y - a.y;
          const t = Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy)));
          assert(dist(c, { x: a.x + t * dx, y: a.y + t * dy }) >= D - 1e-6);
        }
      }
    }
  }
});

test('left and right bank angles reflect symmetrically across multiple walls', () => {
  const g = setup({});
  for (const a of [0.6, -0.6, 1.25, -1.25]) {
    const path = g.trace(a);
    assert(path.banks >= (Math.abs(a) > 1 ? 4 : 1));
    near(path.length, (GUN.y - R) / Math.cos(a));
    for (let i = 1; i <= path.banks; i++) {
      const [before, wall, after] = path.points.slice(i - 1, i + 2);
      assert([R, WIDTH - R].includes(Math.round(wall.x)));
      near((before.x - wall.x) / (wall.y - before.y), (after.x - wall.x) / (after.y - wall.y));
    }
  }
  near(aim(GUN.x + 10, GUN.y - 10), Math.PI / 4);
});
test('pops, drops, bank and combo bonuses score independently and reset on a miss', () => {
  const g = setup({ 0: 'p', 1: 'p', 2: 'p', 10: 'g', 20: 'b', 6: 'b', 7: 'b', 9: 'g' });
  const first = shoot(g, 'p', 3, 2, 1);
  assert.equal(first.removed.length, 4);
  assert.equal(first.fallen.length, 2);
  assert.equal(first.points, Math.round((40 + 5 + 50) * 1.5));
  assert.equal(g.banks, 1);
  const second = shoot(g, 'b', 16, 6);
  assert.equal(second.points, 60);
  assert.equal(g.combo, 2);
  assert.equal(g.score, first.points + 60);
  shoot(g, 'g', 18, 9);
  assert.equal(g.combo, 0);
});
test('isolated colors do not link, and a shot can bridge two matching clusters', () => {
  const g = setup({ 0: 'b', 2: 'b', 3: 'p', 4: 'b', 9: 'b' });
  assert.deepEqual([...g.cluster(0)], [0]);
  const e = shoot(g, 'b', 1, 0);
  assert.equal(e.removed.length, 3);
  assert(g.board.has(4) && g.board.has(9));
});
test('stone falls, armor needs two matches, and mystery reveals on contact', () => {
  const g = setup({
    0: 'g',
    1: { color: 'g', type: 'armor' },
    10: { type: 'stone' },
    9: { type: 'mystery', color: 'b' },
  });
  const first = shoot(g, 'g', 2, 1);
  assert.equal(g.board.get(1).type, 'normal');
  assert(!first.fallen.length && g.board.has(10));
  shoot(g, 'p', 18, 9);
  assert.equal(g.board.get(9).type, 'normal');
  shoot(g, 'g', 0, 1);
  const last = shoot(g, 'g', 2, 1);
  assert.equal(last.fallen[0].type, 'stone');
  assert(!g.board.has(1));
});
test('an anchor supports a detached group until a neighboring match', () => {
  const g = setup({ 0: 'g', 33: { type: 'anchor' }, 34: 'b', 35: 'b', 43: 'p', 53: 'p' });
  assert.deepEqual(g.loose(), []);
  const e = shoot(g, 'b', 24, 34);
  assert.equal(e.removed.length, 4);
  assert.equal(e.fallen.length, 2);
  assert.deepEqual([...g.board.keys()], [0]);
});
test('bomb radius, lightning row and color blast have distinct targets', () => {
  const base = {
    0: 'p',
    1: { type: 'stone' },
    2: 'g',
    3: 'p',
    4: 'g',
    5: { type: 'armor', color: 'p' },
    6: { type: 'mystery', color: 'p' },
    10: 'b',
    11: 'g',
    12: 'p',
  };
  const bomb = setup(base);
  shoot(bomb, 'bomb', 20, 10);
  assert(!bomb.board.has(1) && !bomb.board.has(0) && bomb.board.has(3));
  const bolt = setup(base);
  assert.equal(shoot(bolt, 'lightning', 21, 11).removed.length, 3);
  assert.equal(bolt.board.size, 7);
  const blast = setup(base);
  assert.equal(shoot(blast, 'blast', 22, 12).removed.length, 3);
  assert(blast.board.has(5) && blast.board.has(6) && blast.board.has(1));
});
test('a rainbow joins all adjacent colors, but leaves distant groups alone', () => {
  const g = setup({ 0: 'p', 1: 'p', 2: 'g', 3: 'g', 4: 'g', 9: 'p' });
  const e = shoot(g, 'rainbow', 11, 1);
  assert.equal(e.removed.length, 5);
  assert.deepEqual([...g.board.keys()], [9]);
});
test('sniper takes first five in ray order, ignoring even intervening stone', () => {
  const g = setup({ 4: 'p', 14: 'b', 24: { type: 'stone' }, 34: 'p', 44: 'g', 54: 'p' });
  const path = g.trace(0, 'sniper');
  assert.deepEqual(path.pierced, [54, 44, 34, 24, 14]);
  g.resolve(path);
  assert.deepEqual([...g.board.keys()], [4]);
});
test('freeze suspends a pending descent for six more shots', () => {
  const g = setup({ 0: 'b', 1: 'p', 2: 'b', 3: 'p', 4: 'b', 5: 'p', 6: 'b', 7: 'p', 8: 'b', 9: 'p' });
  g.pressure = g.interval - 1;
  shoot(g, 'freeze', 10, 0);
  for (let i = 0; i < 6; i++) shoot(g, i % 2 ? 'v' : 'g', 10 + i, 1 + i);
  assert.equal(g.frozen, 0);
  assert.equal(g.depth, 0);
  shoot(g, 'b', 16, 7);
  assert.equal(g.depth, 1);
});
test('pressure loses only when a bubble edge actually reaches the danger line', () => {
  const g = setup({ 0: 'g', 1: 'p' });
  g.depth = 14;
  g.pressure = g.interval - 1;
  assert(g.pos(0).y + R < DANGER);
  shoot(g, 'b', 2, 1);
  assert(g.pos(0).y + R >= DANGER);
  assert.equal(g.over, 'lost');
});
test('time attack lasts 120 active seconds, arcade clears refill and endless speeds up', () => {
  const g = new Game('time');
  g.tick(119.5);
  assert.equal(g.over, null);
  g.board = setup({ 0: 'p', 1: 'p' }).board;
  shoot(g, 'p', 10, 0);
  assert.equal(g.wave, 2);
  assert(g.board.size > 30);
  g.tick(0.6);
  assert.equal(g.seconds, 0);
  assert.equal(g.over, 'timeout');
  const endless = new Game('endless');
  endless.tick(300);
  assert(!endless.over);
  const start = endless.interval;
  endless.shots = 100;
  endless.descend();
  assert(endless.interval < start);
});
test('ammo stays on palette, swaps reversibly, and cycles all powers once per bag', () => {
  const g = new Game('classic', 1, seeded(20));
  const pair = [g.current, g.next];
  g.swap();
  assert.deepEqual([g.next, g.current], pair);
  g.swap();
  assert.deepEqual([g.current, g.next], pair);
  const bag = [];
  for (let i = 0; i < 100; i++) {
    const ammo = g.draw();
    if (POWERS[ammo]) bag.push(ammo);
    else assert(g.colors().all.has(ammo));
  }
  assert(bag.length >= 12 && bag.length <= 17);
  assert.equal(new Set(bag.slice(0, 6)).size, 6);
  const single = setup({ 0: 'g', 1: 'g', 5: 'p' });
  single.next = 'g';
  shoot(single, 'g', 10, 0);
  assert.equal(single.current, 'p');
  assert.equal(single.next, 'p');
});
test('guided tutorial teaches two matches, swapping and suspended drops', () => {
  const g = new Game('tutorial');
  g.resolve(g.trace(0));
  assert.equal(g.current, 'g');
  g.swap();
  assert.equal(g.current, 'p');
  const e = g.resolve(g.trace(0.16));
  assert.equal(e.fallen.length, 2);
  assert.equal(g.over, 'won');
});
test('30 connected layouts, including six challenges, can all be cleared by aimed shots', () => {
  assert.equal(levels.length, 30);
  assert.equal(new Set(levels.map((l) => l.rows.join(''))).size, 30);
  for (const [i, config] of levels.entries()) {
    assert.equal(config.challenge, (i + 1) % 5 === 0);
    config.rows.forEach((s, r) => assert.equal(s.length, 10 - (r % 2)));
    const g = new Game('classic', i + 1);
    assert.deepEqual(g.loose(), [], config.name);
    for (const seed of [i + 1, 2026]) {
      const completed = play(i + 1, seed);
      assert.equal(completed.over, 'won', config.name + ' with seed ' + seed);
      assert(completed.stars >= 1 && completed.stars <= 3);
      assert.equal(completed.board.size, 0);
    }
  }
});
test('stars, scores, settings and achievements persist and a replay never downgrades them', () => {
  let stored;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => stored || null,
      setItem: (_, value) => {
        stored = value;
      },
    },
  });
  const p = new Progress(),
    g = setup({ 0: 'b', 1: 'b' });
  g.initialCount = 2;
  const event = shoot(g, 'b', 10, 0, 1);
  g.score = 200;
  p.settings.sound = false;
  p.record(g, event);
  g.score = 10;
  p.record(g, event);
  const restored = new Progress();
  assert.equal(restored.stars[0], 3);
  assert.equal(restored.scores.classic, 200);
  assert.equal(restored.unlocked, 2);
  assert(restored.earned.includes('bank'));
  assert.equal(restored.settings.sound, false);
  assert.match(summary(g), /Bubble Mayhem · Classic\nLevel 1/);
  delete globalThis.localStorage;
});
test('every level has an attainable three-star route', () => {
  for (let level = 1; level <= levels.length; level++) {
    let best = 0;
    for (let seed = 213; seed < 223 && best < 3; seed++) best = Math.max(best, play(level, seed).stars);
    assert.equal(best, 3, 'Level ' + level);
  }
});

test('mixed-angle play never strands a bubble, skips an available socket or supplies a missing color', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const random = seeded(seed * 101);
    const g = new Game(seed % 2 ? 'classic' : 'endless', 1 + (seed % 30), seeded(seed));
    while (!g.over && g.shots < 160) {
      if (random() < 0.24) g.swap();
      const t = g.trace((random() * 2 - 1) * MAX_ANGLE);
      if (!POWERS[g.current]) {
        assert(g.colors().all.has(g.current));
        assert.notEqual(t.slot, null);
        assert(dist(t, g.pos(t.slot)) < R * 1.15);
      }
      g.resolve(t);
      assert.deepEqual(g.loose(), []);
    }
  }
});

test('a sniper bounce only pays when a bubble is actually hit after reflection', () => {
  for (const [angle, expected] of [
    [0.4, 10],
    [0.8, 15],
  ]) {
    const g = setup({ 107: { type: 'anchor' } });
    const path = g.trace(angle, 'sniper');
    assert(path.banks > 0);
    assert.deepEqual(path.pierced, [107]);
    assert.equal(g.resolve(path).points, expected);
    assert.equal(g.banks, Number(expected === 15));
  }
});

test('power previews are read-only and the explosion is centered on the selected cell', () => {
  for (const ammo of Object.keys(POWERS)) {
    const g = setup({ 3: 'g', 4: 'p', 5: 'b', 6: 'p', 14: 'g' });
    const path = g.trace(0, ammo);
    const original = JSON.stringify([...g.board]);
    const targets = g.powerTargets(path);
    assert.equal(JSON.stringify([...g.board]), original);
    assert.equal(g.frozen, 0);
    const event = g.resolve(path);
    assert.equal(event.removed.length, targets.length);
    if (ammo === 'bomb') {
      assert.deepEqual(event.center, g.pos(14));
      assert.notEqual(event.center.x, event.removed[0].x);
    }
  }
});

test('wave transitions respect freeze duration and the combo cap', () => {
  const g = new Game('endless', 1, () => 0.3);
  g.frozen = 6;
  for (let i = 1; i <= 6; i++) {
    if (POWERS[g.current]) g.swap();
    const e = g.resolve(g.trace(0));
    assert.equal(e.wave, i + 1);
    assert.equal(g.frozen, 6 - i);
    assert.equal(g.combo, Math.min(i, 5));
  }
  assert.equal(g.maxCombo, 5);
});

test('stale tabs cannot erase unlocked levels or high scores, even when toggling sound', () => {
  let stored;
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => stored || null,
      setItem: (_, value) => {
        stored = value;
        writes++;
      },
    },
  });
  try {
    const a = new Progress(),
      b = new Progress();
    const g = setup({ 0: 'b', 1: 'b' });
    const e = shoot(g, 'b', 10, 0, 1);
    a.record(g, e);
    a.record(g, e);
    assert.equal(writes, 1, 'unchanged records do not need synchronous writes');
    b.settings.sound = false;
    b.scores.endless = 350;
    b.save();
    const p = new Progress();
    assert.equal(p.unlocked, 2);
    assert.equal(p.scores.classic, 45);
    assert.equal(p.scores.endless, 350);
    assert.equal(p.settings.sound, false);
    assert(p.earned.includes('bank'));
    stored = '{incomplete';
    const recovered = new Progress();
    recovered.save();
    assert.equal(JSON.parse(stored).stars[0], 0);
  } finally {
    delete globalThis.localStorage;
  }
});

test('blocked storage keeps scores and unlocks available in memory', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked');
    },
  });
  try {
    const p = new Progress(),
      g = setup({ 0: 'b', 1: 'b' });
    const e = shoot(g, 'b', 10, 0);
    p.record(g, e);
    assert.equal(p.persistent, false);
    assert.equal(p.unlocked, 2);
    assert.equal(p.scores.classic, 30);
  } finally {
    delete globalThis.localStorage;
  }
});
