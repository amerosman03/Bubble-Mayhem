import { Game, MAX_ANGLE, POWERS } from '../engine.js';

// Deterministic player. Only fires through the public aim and shot API.
// Evaluate one move ahead, prefer pops, then building a pair on the edge.
export function seeded(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function choose(game, allowSwap = true) {
  let best = -Infinity,
    move;
  const ammo = allowSwap ? new Set([game.current, game.next]) : [game.current];
  for (const color of ammo) {
    const seen = new Set();
    for (let i = -70; i <= 70; i++) {
      const angle = (i * MAX_ANGLE) / 70;
      const path = game.trace(angle, color);
      const id =
        color === 'sniper'
          ? path.pierced.join(',')
          : POWERS[color] && color !== 'rainbow'
            ? path.hit
            : path.slot;
      if (seen.has(id)) continue;
      seen.add(id);
      const copy = Object.assign(Object.create(Game.prototype), game, {
        board: new Map([...game.board].map(([k, b]) => [k, { ...b }])),
        powers: game.powers.slice(),
        random: () => 0.4,
      });
      if (color !== game.current) copy.swap();
      const event = copy.resolve(path);
      const paired = copy.board.has(path.slot) && !POWERS[color] && copy.cluster(path.slot).size >= 2;
      const value =
        (copy.over === 'lost' ? -1000 : 0) +
        (game.board.size - copy.board.size) * 10 +
        event.changed.length * 3 +
        (paired ? 4 : 0) -
        path.y / 250 -
        path.banks * 0.4 +
        (color === 'freeze' ? 6 : 0);
      if (value > best) {
        best = value;
        move = { swap: color !== game.current, angle };
      }
    }
  }
  return move;
}

export function play(level, seed, allowSwap = true) {
  const game = new Game('classic', level, seeded(seed));
  while (!game.over && game.shots < 100) {
    const { angle, swap } = choose(game, allowSwap);
    if (swap) game.swap();
    game.resolve(game.trace(angle));
  }
  return game;
}
