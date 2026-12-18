import { mountSky } from './scene.js';
import {
  Game,
  GUN,
  WIDTH,
  HEIGHT,
  MAX_ANGLE,
  STAR_RATIOS,
  POWERS,
  OBSTACLES,
  aim,
  clamp,
  dist,
} from './engine.js';
import { levels } from './levels.js';
import { Renderer, badge } from './renderer.js';
import { Sound } from './sound.js';
import { Progress, modes, awards, fmt, summary, storageKey } from './progress.js';

mountSky();
const $ = (selector) => document.querySelector(selector);
const menu = $('#menu'),
  arena = $('#arena'),
  dialog = $('#dialog'),
  panel = $('.panel'),
  canvas = $('#game');
const progress = new Progress(),
  settings = progress.settings;
const renderer = new Renderer(canvas, $('#rack'), settings),
  sound = new Sound(settings);
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const action = (id, name, style = 'flat') =>
  `<button class="${style}" data-act="${id}"><span>${name}</span></button>`;
const primary = (id, name) => action(id, name, 'jelly lime');
const stars = (count) =>
  `<span class="rating" aria-label="${count} stars">${[1, 2, 3].map((i) => `<svg class="${i <= count ? 'lit' : ''}"><use href="#star"/></svg>`).join('')}</span>`;
const smallScreen = matchMedia('(pointer:coarse)');
let game,
  scene = 'menu',
  overlay = '',
  flight,
  angle = 0,
  input = null,
  keyDir = 0,
  cooldown = 0;
let last = 0,
  raf = 0,
  endDelay = 0,
  highBefore = 0,
  step = 0,
  tipTime = 0;
let toastTimer;

function applySettings() {
  document.body.classList.toggle('reduce', settings.reduce);
  for (const b of document.querySelectorAll('[data-act="sound"]')) {
    b.innerHTML = icon(settings.sound ? 'sound' : 'muted');
    b.setAttribute('aria-label', settings.sound ? 'Mute sound' : 'Unmute sound');
  }
}
function toast(message) {
  clearTimeout(toastTimer);
  const el = $('#toast');
  el.textContent = message;
  el.classList.toggle('show', !!message);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
function home() {
  close();
  cancelAnimationFrame(raf);
  scene = 'menu';
  game = null;
  arena.hidden = true;
  menu.hidden = false;
  document.body.classList.remove('playing');
  $('#best').textContent = fmt(Math.max(...Object.values(progress.scores)));
  toast(progress.persistent ? '' : 'Storage unavailable. Progress lasts for this session.');
}
function close() {
  dialog.close();
  overlay = '';
}
function modal(name, title, body, canClose = true) {
  overlay = name;
  panel.dataset.page = name;
  panel.innerHTML = `<div class="panel-head"><h2 id="heading">${title}</h2>${canClose ? `<button class="round glass dismiss" data-act="back" aria-label="Close">${icon('close')}</button>` : ''}</div>
    <div class="panel-content">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  panel.querySelector('.panel-content').scrollTop = 0;
  dialog.focus({ preventScroll: true });
}
function back() {
  if (overlay === 'result') return;
  if (overlay === 'pause') return resume();
  if (scene === 'paused') return showPause();
  if (scene === 'result') return result();
  close();
}
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  back();
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog && overlay !== 'result' && overlay !== 'pause') back();
});

function showLevels() {
  const total = progress.stars.reduce((a, b) => a + b, 0);
  modal(
    'levels',
    'Select Level',
    `
    <div class="center-line"><span class="star-total">${icon('star')} ${total} / 90</span> <span>Gold tiles are challenges</span></div>
    <div class="level-grid">${levels
      .map(
        (l, i) => `
      <button data-act="level" data-level="${i + 1}" class="tile ${l.challenge ? 'challenge' : ''} ${progress.unlocked === i + 1 ? 'latest' : ''}" ${i >= progress.unlocked ? 'disabled' : ''}
        title="${l.name} · Best ${fmt(progress.best[i])}" aria-label="Level ${i + 1}, ${l.name}, ${progress.stars[i]} stars">
        ${i + 1}${i >= progress.unlocked ? icon('lock') : stars(progress.stars[i])}
      </button>`,
      )
      .join('')}</div>`,
  );
}
function records() {
  modal(
    'records',
    'High Scores',
    `<p class="sub">Your personal best in each mode</p>
    ${Object.entries(progress.scores)
      .map(
        ([k, v], i) => `
      <div class="list-row record">${icon(['play', 'infinity', 'timer'][i])}<b>${modes[k]}</b><strong>${fmt(v)}</strong></div>`,
      )
      .join('')}
    <p class="foot">${progress.stars.filter(Boolean).length} of 30 levels complete</p>
    ${primary('levels', 'Select level')}`,
  );
}
function achievements() {
  modal(
    'achievements',
    'Achievements',
    `
    <p class="sub">${progress.earned.length} of ${Object.keys(awards).length} unlocked</p>
    ${Object.entries(awards)
      .sort(([a], [b]) => Number(progress.earned.includes(b)) - Number(progress.earned.includes(a)))
      .map(([k, [title, desc]]) => {
        const won = progress.earned.includes(k);
        return `<div class="list-row award ${won ? 'earned' : ''}">${icon(won ? 'medal' : 'lock')}<div><b>${title}</b><p>${desc}</p></div></div>`;
      })
      .join('')}`,
  );
}
function showSettings() {
  const switches = [
    ['sound', 'Sound effects'],
    ['symbols', 'Bubble symbols'],
    ['guide', 'Full aiming line'],
    ['reduce', 'Reduced motion'],
  ];
  modal(
    'settings',
    'Settings',
    `
    ${switches.map(([key, name]) => `<button class="list-row" role="switch" aria-checked="${settings[key]}" data-act="toggle" data-key="${key}">${name}<i></i></button>`).join('')}
    <p class="foot">${progress.persistent ? 'Saved on this device' : 'Storage unavailable'}</p>
    ${primary('back', 'Done')}`,
  );
}
const guideIconCache = {};
function guide() {
  const list = (data) =>
    Object.entries(data)
      .map(
        ([key, [name, desc]]) => `
    <div class="list-row"><img width="48" height="48" alt="" src="${(guideIconCache[key] ??= badge(key))}"><div><b>${name}</b><p>${desc}</p></div></div>`,
      )
      .join('');
  modal(
    'help',
    'How to Play',
    `
    ${scene === 'menu' ? primary('tutorial', 'Try tutorial') : ''}
    <h3>Aim & shoot</h3>
    <p>Click to fire, or drag and release on a touchscreen. Bounce off walls for 50% more points. Tap the next bubble to swap.</p>
    <div class="keys"><kbd>←</kbd> <kbd>→</kbd> Aim <kbd>Enter</kbd> Fire <kbd>Space</kbd> Swap <kbd>P</kbd> Pause</div>
    <h3>Match & drop</h3>
    <p>Connect at least three of the same color. Each hit is worth 10 points, plus 5 for every pop beyond three. Cut clusters loose for 25 points per bubble. Score on consecutive shots to build a combo up to ×5.</p>
    <h3>Watch the ceiling</h3>
    <p>Each shot fills a segment at the top. A full meter pushes the board down. Keep bubbles above the pink danger line.</p>
    <h3>Game modes</h3>
    <p>Clear 30 Classic levels and score higher to earn more stars. Endless adds tougher rows as you go. Time Attack gives you 120 seconds to rack up points. Clear a wave for a fresh board.</p>
    <h3>Power bubbles</h3>${list(POWERS)}
    <h3>Obstacles</h3>${list(OBSTACLES)}
    ${action('back', 'Got it')}`,
  );
}

function showPause() {
  const goal = STAR_RATIOS.slice(1)
    .map((n) => n * game.initialCount)
    .find((n) => n > game.score);
  const best = game.mode === 'classic' ? progress.best[game.level - 1] : progress.scores[game.mode];
  const target =
    game.mode === 'classic'
      ? goal
        ? ` · ${fmt(goal)} for ${goal === STAR_RATIOS[1] * game.initialCount ? 2 : 3} stars`
        : ' · 3-star target met'
      : '';
  modal(
    'pause',
    'Paused',
    `
    <p class="sub">${stageName()} · ${fmt(game.score)} points</p>
    ${game.mode === 'tutorial' ? '' : `<p class="pause-best">Best ${fmt(best)}${target}</p>`}
    ${primary('resume', 'Resume')}
    ${action('retry', 'Restart')}${action('help', 'How to Play')}${action('settings', 'Settings')}${action('home', 'Main Menu')}`,
  );
}
function pause() {
  if (scene !== 'play' || game.over) return;
  scene = 'paused';
  input = null;
  keyDir = 0;
  cancelAnimationFrame(raf);
  showPause();
}
function resume() {
  close();
  canvas.focus({ preventScroll: true });
  scene = 'play';
  sound.unlock();
  last = performance.now();
  raf = requestAnimationFrame(tick);
}
function stageName() {
  if (game.mode === 'classic') return `Level ${game.level} · ${game.config.name}`;
  return modes[game.mode];
}
function result() {
  scene = 'result';
  const { mode, level, over, score, stars: rating } = game;
  if (mode === 'tutorial') {
    modal(
      'result',
      'Ready to Pop!',
      `<p class="sub">You matched, swapped and dropped a cluster. Try bouncing off a wall for bonus points.</p>${primary('classic', 'Play Classic')}${action('home', 'Main Menu')}`,
      false,
    );
    return;
  }
  const won = over === 'won',
    finale = won && level === levels.length;
  const heading = finale
    ? 'Crown Cleared!'
    : won
      ? 'Level Clear!'
      : over === 'timeout'
        ? 'Time’s Up!'
        : 'Game Over';
  const message = won
    ? finale
      ? 'All 30 levels complete!'
      : stageName()
    : over === 'lost'
      ? 'Bubbles crossed the danger line.'
      : `Wave ${game.wave} · Time Attack`;
  const advance = won && !finale;
  const goal = rating < 3 ? STAR_RATIOS[rating] * game.initialCount : null;
  modal(
    'result',
    heading,
    `
    <p class="sub">${message}</p>
    ${won ? stars(rating) : ''}
    <div class="final-score"><span>${score > highBefore ? 'New best!' : 'Score'}</span>${fmt(score)}</div>
    ${won && rating < 3 ? `<p class="goal">${fmt(goal)} points for ${rating + 1} stars</p>` : ''}
    <div class="stats"><span><b>${game.shots}</b>Shots</span><span><b>${game.drops}</b>Dropped</span><span><b>×${game.maxCombo}</b>Best combo</span></div>
    ${primary(advance ? 'advance' : 'retry', advance ? 'Next Level' : won ? 'Replay' : 'Try Again')}
    <div class="result-links">${won ? action('levels', 'Levels') : ''}${action('copy', icon('copy') + ' Copy Score')}${action('home', 'Menu')}</div>
    <textarea hidden readonly rows="4" aria-label="Score summary"></textarea>`,
    false,
  );
}
async function copyScore(button) {
  const text = summary(game);
  const area = panel.querySelector('textarea');
  const done = () => {
    button.querySelector('span').textContent = 'Copied!';
  };
  try {
    await navigator.clipboard.writeText(text);
    done();
  } catch {
    area.hidden = false;
    area.value = text;
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    let copied = false;
    try {
      copied = document.execCommand?.('copy');
    } catch {
      /* Keep the text selected. */
    }
    if (copied) {
      area.hidden = true;
      done();
    } else button.querySelector('span').textContent = 'Select & copy';
  }
}

function tip(text, seconds = 1.65) {
  if (text) {
    const lowest = Math.max(...[...game.board.keys()].map((k) => game.pos(k).y));
    $('#tip').style.top = clamp(((lowest + 70) / HEIGHT) * 100, 47, 67) + '%';
  }
  $('#tip').textContent = text;
  $('#tip').classList.toggle('visible', !!text);
  tipTime = seconds;
}
function teach() {
  const instructions = [
    settings.symbols
      ? '1 / 3   Shoot the blue diamonds to match three or more.'
      : '1 / 3   Shoot the blue group to make a match.',
    '2 / 3   Tap NEXT or press Space to load pink.',
    settings.symbols
      ? '3 / 3   Shoot the pink hearts to drop the green pair.'
      : '3 / 3   Shoot the pink group to drop the green pair.',
  ];
  tip(instructions[step], Infinity);
}
function clock() {
  const t = Math.ceil(game.seconds);
  $('#progress').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  $('#progress').classList.toggle('urgent', t <= 15);
}
function hud() {
  const { mode, level, score, wave, pressure, interval, frozen } = game;
  $('#mode').textContent = modes[mode];
  $('#progress').classList.remove('urgent');
  if (mode === 'time') clock();
  else
    $('#progress').textContent =
      mode === 'classic' ? 'Level ' + level : mode === 'tutorial' ? 'Step ' + (step + 1) : 'Wave ' + wave;
  const total = $('#score');
  total.classList.toggle('compact', score >= 1000000);
  if (score && total.textContent !== fmt(score) && !settings.reduce) {
    total.animate([{ transform: 'scale(1.18)', color: '#fff' }, { transform: 'scale(1)' }], {
      duration: 280,
      easing: 'ease-out',
    });
  }
  total.textContent = fmt(score);
  const bar = $('#pressure');
  bar.className = frozen ? 'frozen' : pressure + 1 === interval ? 'danger' : '';
  bar.innerHTML = Array.from(
    { length: interval },
    (_, i) => `<i class="${i < pressure ? 'lit' : ''}"></i>`,
  ).join('');
  bar.setAttribute(
    'aria-label',
    frozen ? `Frozen for ${frozen} shots` : `${interval - pressure} shots until descent`,
  );
  $('#swap').disabled = !!(game.over || flight || cooldown);
  $('#controls').innerHTML = smallScreen.matches
    ? '<span>Drag to aim · Release to fire · Tap next to swap</span>'
    : '<span>Click to shoot</span><span><kbd>Space</kbd> Swap</span><span><kbd>P</kbd> Pause</span>';
}
function start(mode, level = 1) {
  cancelAnimationFrame(raf);
  close();
  toast('');
  game = new Game(mode, level);
  highBefore = progress.scores[mode];
  menu.hidden = true;
  arena.hidden = false;
  document.body.classList.add('playing');
  input = flight = null;
  keyDir = angle = cooldown = endDelay = step = 0;
  renderer.reset();
  renderer.resize();
  hud();
  if (mode === 'tutorial') teach();
  else if (mode === 'classic') tip((game.config.challenge ? 'Challenge  ·  ' : '') + stageName());
  else tip(mode === 'time' ? 'Score as much as you can in 120 seconds!' : 'Survive the rising difficulty');
  resume();
}
function canPlay() {
  return scene === 'play' && !game.over && !flight && !cooldown;
}
function powerHint() {
  if (POWERS[game.current]) tip(POWERS[game.current].join(' · '), 2.4);
  else tip('');
}
function swap() {
  if (!canPlay()) return;
  if (game.mode === 'tutorial') {
    if (step !== 1) {
      teach();
      return;
    }
    step = 2;
    angle = 0.16;
    teach();
  }
  game.swap();
  sound.play('swap');
  if (game.mode !== 'tutorial') powerHint();
  hud();
}
function fire() {
  if (!canPlay()) return;
  const shot = game.trace(angle);
  if (game.mode === 'tutorial') {
    if (step === 1) {
      teach();
      return;
    }
    if (
      shot.slot === null ||
      !game.neighbors(shot.slot).some((k) => game.board.get(k)?.color === game.current)
    ) {
      tip(step === 0 ? 'Aim the dotted line at blue.' : 'Aim just left of the green pair.', Infinity);
      return;
    }
  }
  tip('');
  flight = { shot, travel: 0, banks: 0 };
  $('#swap').disabled = true;
  renderer.recoil = 6;
  sound.play('fire');
}
function impact() {
  const e = game.resolve(flight.shot);
  flight = null;
  renderer.burst(e);
  cooldown = e.descended ? 0.18 : e.points ? 0.11 : 0.055;
  sound.play(e.points ? 'pop' : 'land', game.combo);
  if (POWERS[e.shot.ammo]) sound.play(e.shot.ammo);
  if (e.fallen.length) sound.play('fall');
  if (e.descended) sound.play('drop');
  const hadStorage = progress.persistent;
  const earned = progress.record(game, e);
  if (hadStorage && !progress.persistent) toast('Couldn’t save. Progress is in this tab only.');
  else if (earned.length) toast('Achievement · ' + awards[earned[0]][0]);
  if (game.mode === 'tutorial' && !game.over) {
    step = 1;
    teach();
  } else if (!game.over) {
    if (e.wave) tip('Wave ' + game.wave + '  ·  Board cleared!');
    else if (POWERS[game.current]) powerHint();
    else if (e.descended && game.shots <= game.interval) tip('Full meter! The ceiling moved down.', 1.4);
  }
  hud();
}

function tick(now) {
  if (scene !== 'play') return;
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.06, elapsed);
  last = now;
  if (!game.over) {
    if (game.mode === 'time') {
      const prev = Math.ceil(game.seconds);
      game.tick(elapsed);
      if (Math.ceil(game.seconds) !== prev) clock();
      if (game.over) flight = null;
    }
    if (cooldown) {
      cooldown = Math.max(0, cooldown - dt);
      if (!cooldown && !game.over) $('#swap').disabled = false;
    }
    if (keyDir && !flight) angle = clamp(angle + keyDir * dt * 1.42, -MAX_ANGLE, MAX_ANGLE);
    if (flight) {
      flight.travel += dt * 1460;
      const { points, length } = flight.shot;
      if (flight.banks < points.length - 2 && flight.travel >= points[flight.banks + 1].length) {
        sound.play('bounce');
        flight.banks++;
      }
      if (flight.travel >= length) impact();
    }
  }
  renderer.draw(game, angle, flight, dt);
  if (tipTime > 0 && (tipTime -= dt) <= 0) tip('');
  if (game.over) {
    if (!endDelay) {
      sound.play(game.over);
      tip('');
    }
    endDelay += dt;
    if (endDelay >= 0.85) {
      result();
      return;
    }
  }
  raf = requestAnimationFrame(tick);
}

function coords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) * WIDTH) / rect.width,
    y: ((e.clientY - rect.top) * HEIGHT) / rect.height,
  };
}
canvas.addEventListener('pointerdown', (e) => {
  if (!canPlay() || !e.isPrimary || e.button !== 0) return;
  sound.unlock();
  canvas.setPointerCapture(e.pointerId);
  const q = coords(e);
  if (game.mode !== 'tutorial') tip('');
  input = { id: e.pointerId, gun: dist(q, GUN) < 39, point: q };
  if (!input.gun) angle = aim(q.x, q.y);
});
canvas.addEventListener('pointermove', (e) => {
  if (scene !== 'play' || flight || !e.isPrimary) return;
  const q = coords(e);
  if (input && input.id === e.pointerId) {
    if (input.gun && dist(q, input.point) < 10) return;
    input.gun = false;
    angle = aim(q.x, q.y);
  } else if (e.pointerType === 'mouse' && q.y < GUN.y - 30) angle = aim(q.x, q.y);
});
canvas.addEventListener('pointerup', (e) => {
  if (input?.id !== e.pointerId) return;
  // Safari grants transient audio activation at touch release.
  sound.unlock();
  const q = coords(e),
    gun = input.gun;
  input = null;
  if (gun && dist(q, GUN) < 43) return swap();
  if (q.y >= GUN.y || q.y < -60 || q.x < -80 || q.x > WIDTH + 80) return;
  angle = aim(q.x, q.y);
  fire();
});
function cancelAim(e) {
  if (input?.id === e.pointerId) input = null;
}
canvas.addEventListener('pointercancel', cancelAim);
canvas.addEventListener('lostpointercapture', cancelAim);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
arena.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
window.addEventListener('pagehide', pause);
window.addEventListener('storage', (e) => {
  if (e.key !== storageKey || !e.newValue) return;
  progress.refresh();
  applySettings();
  $('#best').textContent = fmt(Math.max(...Object.values(progress.scores)));
  if (overlay === 'levels') showLevels();
  if (overlay === 'records') records();
  if (overlay === 'achievements') achievements();
  if (overlay === 'settings') showSettings();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('blur', () => {
  keyDir = 0;
  input = null;
});
window.addEventListener('resize', () => {
  if (!game) return;
  input = null;
  renderer.resize();
  renderer.draw(game, angle, flight, 0);
});
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  if (scene === 'paused' && overlay === 'pause' && e.code === 'KeyP' && !e.repeat) {
    resume();
    return;
  }
  if (
    scene !== 'play' ||
    !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Enter', 'Space', 'KeyP', 'Escape', 'KeyM'].includes(e.code)
  )
    return;
  if (
    (e.code === 'Enter' || e.code === 'Space') &&
    e.target instanceof HTMLButtonElement &&
    e.target.matches(':focus-visible')
  )
    return;
  e.preventDefault();
  sound.unlock();
  if (e.repeat) return;
  switch (e.code) {
    case 'ArrowLeft':
    case 'ArrowRight':
      keyDir = e.code === 'ArrowLeft' ? -1 : 1;
      angle = clamp(angle + keyDir * 0.014, -MAX_ANGLE, MAX_ANGLE);
      break;
    case 'ArrowUp':
    case 'Enter':
      fire();
      break;
    case 'Space':
      swap();
      break;
    case 'KeyM':
      toggle('sound');
      break;
    case 'KeyP':
    case 'Escape':
      pause();
      break;
  }
});
document.addEventListener('keyup', (e) => {
  if (['ArrowLeft', 'ArrowRight'].includes(e.code)) keyDir = 0;
});
function toggle(key) {
  settings[key] = !settings[key];
  progress.save();
  applySettings();
  if (key === 'sound' && settings.sound) {
    sound.unlock();
    sound.play('tap');
  }
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-act]');
  if (!button || button.disabled) return;
  sound.unlock();
  const id = button.dataset.act;
  if (!['sound', 'swap', 'toggle'].includes(id)) sound.play('tap');
  if (scene === 'play') button.blur();
  switch (id) {
    case 'classic':
      start('classic', progress.unlocked);
      break;
    case 'endless':
    case 'time':
    case 'tutorial':
      start(id);
      break;
    case 'level':
      start('classic', Number(button.dataset.level));
      break;
    case 'advance':
      start('classic', game.level + 1);
      break;
    case 'retry':
      start(game.mode, game.level);
      break;
    case 'sound':
      toggle('sound');
      break;
    case 'toggle':
      toggle(button.dataset.key);
      button.setAttribute('aria-checked', settings[button.dataset.key]);
      break;
    case 'home':
      home();
      break;
    case 'records':
      records();
      break;
    case 'levels':
      showLevels();
      break;
    case 'settings':
      showSettings();
      break;
    case 'help':
      guide();
      break;
    case 'achievements':
      achievements();
      break;
    case 'back':
      back();
      break;
    case 'pause':
      pause();
      break;
    case 'resume':
      resume();
      break;
    case 'swap':
      swap();
      break;
    case 'copy':
      copyScore(button);
      break;
  }
});
applySettings();
home();
