// main.js — Lentera Senja game loop and wiring: state, input (keyboard + click
// A*), oil/shard/sentry rules, win flow, and a demo autopilot (?demo=1) that
// plays the game by itself so screenshots show real mid-run gameplay.

import { LEVELS, SHARDS_NEEDED, CATCH_PENALTY_SECONDS, defaultSeed } from './levels.js';
import { generateMaze, makeRng, key, distancesFrom } from './maze-generator.js';
import { findPath, pathLength } from './pathfinding.js';
import { createPlayer, resetPlayer, setPath, cancelPath, updatePlayer } from './player-controller.js';
import { createSentry, updateSentry } from './sentry-ai.js';
import { render, screenToCell } from './renderer.js';
import { drawMinimap } from './minimap.js';
import { Hud } from './hud.js';
import { AudioSynth } from './audio-synth.js';

const params = new URLSearchParams(location.search);
const DEMO = params.get('demo') === '1';
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');
const minimapCtx = document.getElementById('minimap').getContext('2d');
const hud = new Hud();
const audio = new AudioSynth();

const state = {
  mode: 'start', // start | playing | won
  levelIndex: 0,
  level: LEVELS[0],
  maze: null,
  player: null,
  sentries: [],
  explored: new Set(),
  shardsHeld: 0,
  oil: 100,
  elapsed: 0,
  steps: 0,
  flash: 0,
  invulnerable: 0,
  camera: { x: 0, y: 0 },
  fireflies: [],
  rng: makeRng(7),
  demoTarget: null,
};

function loadLevel(index, seed) {
  state.levelIndex = Math.min(Math.max(index, 0), LEVELS.length - 1);
  state.level = LEVELS[state.levelIndex];
  state.maze = generateMaze(state.level, seed ?? defaultSeed(state.levelIndex));
  state.rng = makeRng(state.maze.seed * 31 + 7);
  state.player = createPlayer(state.maze.start);
  state.sentries = state.maze.sentrySpawns.map((s) => createSentry(s, state.rng));
  state.explored = new Set();
  state.shardsHeld = 0;
  state.oil = 100;
  state.elapsed = 0;
  state.steps = 0;
  state.flash = 0;
  state.invulnerable = 0;
  state.demoTarget = null;
  state.fireflies = Array.from({ length: 42 }, () => ({
    x: state.rng() * state.maze.cols,
    y: state.rng() * state.maze.rows,
    phase: state.rng() * Math.PI * 2,
    speed: 0.25 + state.rng() * 0.5,
  }));
  revealAround(state.player.cell);
  document.querySelectorAll('#level-buttons button').forEach((btn, i) => {
    btn.classList.toggle('active', i === state.levelIndex);
  });
  hud.update(state);
}

function revealAround(cell) {
  const radius = state.oil > 0 ? 2.35 : 1.3;
  const r = Math.ceil(radius);
  for (let y = cell.y - r; y <= cell.y + r; y++) {
    for (let x = cell.x - r; x <= cell.x + r; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      if (Math.hypot(x - cell.x, y - cell.y) <= radius) state.explored.add(key(x, y));
    }
  }
  // The gate cell is always on the map: the way out is marked.
  state.explored.add(key(state.maze.exit.x, state.maze.exit.y));
}

function startPlaying() {
  state.mode = 'playing';
  hud.showStart(false);
  hud.showWin(false);
  audio.ensure();
  audio.click();
}

function winLevel() {
  state.mode = 'won';
  cancelPath(state.player);
  const par = state.level.par;
  const stars = state.elapsed <= par ? 3 : state.elapsed <= par * 1.6 ? 2 : 1;
  hud.fillWin(state, stars);
  hud.showWin(true);
  audio.win();
}

function onEnterCell(cell) {
  state.steps++;
  revealAround(cell);
  const sprinting = keys.has('shift');
  audio.step(sprinting);

  for (const shard of state.maze.shards) {
    if (!shard.taken && shard.x === cell.x && shard.y === cell.y) {
      shard.taken = true;
      state.shardsHeld++;
      audio.shard();
      if (state.shardsHeld >= SHARDS_NEEDED) {
        hud.toast('◆ Pecahan lengkap — Gerbang Fajar terbuka! ◆', 3);
        audio.unlock();
      } else {
        hud.toast(`◆ Pecahan matahari ${state.shardsHeld}/3 terkumpul`, 2.2);
      }
    }
  }
  for (const oil of state.maze.oils) {
    if (!oil.taken && oil.x === cell.x && oil.y === cell.y) {
      oil.taken = true;
      const wasDark = state.oil <= 0;
      state.oil = Math.min(100, state.oil + 38);
      audio.oil();
      hud.toast(wasDark ? '🔥 Lentera menyala lagi!' : '🫙 Minyak +38', 1.8);
      revealAround(cell);
    }
  }
  if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) {
    if (state.shardsHeld >= SHARDS_NEEDED) {
      winLevel();
    } else {
      hud.toast(`🔒 Gerbang terkunci — butuh ${SHARDS_NEEDED - state.shardsHeld} pecahan lagi`, 2.4);
      audio.locked();
    }
  }
}

function caughtBySentry() {
  state.elapsed += CATCH_PENALTY_SECONDS;
  state.flash = 1;
  state.invulnerable = 2.5;
  resetPlayer(state.player, state.maze.start);
  state.sentries = state.maze.sentrySpawns.map((s) => createSentry(s, state.rng));
  state.demoTarget = null;
  revealAround(state.maze.start);
  hud.toast(`👁 Tertangkap penjaga bayangan! Kembali ke start, +${CATCH_PENALTY_SECONDS} detik`, 3);
  audio.caught();
}

// Demo autopilot: a legitimate in-game feature (?demo=1) that walks the keeper
// to the nearest remaining shard, detouring for oil when the lantern runs low,
// then to the gate. Screenshots use it to show genuine mid-run gameplay.
function demoThink() {
  const p = state.player;
  if (p.path.length > 0 || p.target) return;
  // Slip away when a shadow sentry closes in, like a careful player would.
  const threat = state.sentries.some(
    (s) => Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y) < 3.0,
  );
  if (threat) {
    const dist = distancesFrom(state.maze, p.cell.x, p.cell.y);
    let best = null;
    let bestScore = -Infinity;
    for (let y = 0; y < state.maze.rows; y++) {
      for (let x = 0; x < state.maze.cols; x++) {
        const d = dist.get(key(x, y)) || 0;
        if (d < 4 || d > 8) continue;
        const safety = Math.min(...state.sentries.map(
          (s) => Math.hypot(s.pos.x - x, s.pos.y - y),
        ));
        const score = safety - d * 0.35;
        if (score > bestScore) { bestScore = score; best = { x, y }; }
      }
    }
    if (best) {
      const flee = findPath(state.maze, p.cell, best);
      if (flee && flee.length > 0) { setPath(p, flee, best); return; }
    }
  }
  let goal = null;
  if (state.oil < 30) {
    const oils = state.maze.oils.filter((o) => !o.taken);
    oils.sort((a, b) => pathLength(state.maze, p.cell, a) - pathLength(state.maze, p.cell, b));
    goal = oils[0] || null;
  }
  if (!goal && state.shardsHeld < SHARDS_NEEDED) {
    const shards = state.maze.shards.filter((s) => !s.taken);
    shards.sort((a, b) => pathLength(state.maze, p.cell, a) - pathLength(state.maze, p.cell, b));
    goal = shards[0] || null;
  }
  if (!goal) goal = state.maze.exit;
  const path = findPath(state.maze, p.cell, goal);
  if (path && path.length > 0) setPath(p, path, goal);
}

// ---- input ----
const keys = new Set();
const KEY_DIRS = {
  arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3,
};
let heldDir = -1;

function refreshHeldDir() {
  heldDir = -1;
  for (const k of keys) if (k in KEY_DIRS) heldDir = KEY_DIRS[k];
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  if (k === 'shift') keys.add('shift');
  else keys.add(k);
  refreshHeldDir();
  if (heldDir >= 0) cancelPath(state.player); // manual control takes over
  if (state.mode === 'start' && (k === 'enter' || k === ' ')) startPlaying();
  if (k === 'r' && state.mode !== 'start') { loadLevel(state.levelIndex); startPlaying(); }
  if (k === 'm') toggleMute();
  if (k === 'escape') cancelPath(state.player);
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k === 'shift' ? 'shift' : k);
  refreshHeldDir();
});

stage.addEventListener('click', (e) => {
  if (state.mode !== 'playing') return;
  // Clicking again while an auto-route runs cancels it.
  if (state.player.path.length > 0 || state.player.pathGoal) {
    cancelPath(state.player);
    hud.toast('Rute otomatis dibatalkan', 1.2);
    return;
  }
  const rect = stage.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (stage.width / rect.width);
  const sy = (e.clientY - rect.top) * (stage.height / rect.height);
  const cell = screenToCell(state, state.camera, sx, sy);
  if (cell.x < 0 || cell.y < 0 || cell.x >= state.maze.cols || cell.y >= state.maze.rows) return;
  const path = findPath(state.maze, state.player.cell, cell);
  if (path && path.length > 0) {
    setPath(state.player, path, cell);
    audio.click();
  }
});

// ---- buttons ----
function toggleMute() {
  audio.muted = !audio.muted;
  document.getElementById('btn-mute').textContent = audio.muted ? '🔇 Bisu' : '🔊 Suara';
}
document.getElementById('btn-start').addEventListener('click', startPlaying);
document.getElementById('btn-next').addEventListener('click', () => {
  loadLevel(state.levelIndex >= LEVELS.length - 1 ? 0 : state.levelIndex + 1);
  startPlaying();
  hud.toast(`Level ${state.level.n} — ${state.level.name}`, 2.4);
});
document.getElementById('btn-replay').addEventListener('click', () => {
  loadLevel(state.levelIndex);
  startPlaying();
});
document.getElementById('btn-new').addEventListener('click', () => {
  loadLevel(state.levelIndex, Math.floor(Math.random() * 1e9));
  startPlaying();
  hud.toast('⟳ Labirin baru digambar ulang', 2);
});
document.getElementById('btn-mute').addEventListener('click', toggleMute);

const levelButtons = document.getElementById('level-buttons');
LEVELS.forEach((level, i) => {
  const btn = document.createElement('button');
  btn.textContent = String(level.n);
  btn.title = level.name;
  btn.addEventListener('click', () => {
    loadLevel(i);
    startPlaying();
    hud.toast(`Level ${level.n} — ${level.name}`, 2.4);
  });
  levelButtons.appendChild(btn);
});

// ---- simulation step (shared by the live loop and the demo fast-forward) ----
function simulate(dt) {
  if (state.mode === 'playing') {
    state.elapsed += dt;
    const sprinting = keys.has('shift') && state.oil > 0;
    state.oil = Math.max(0, state.oil - state.level.oilDrain * dt * (sprinting ? 3.2 : 1));
    if (state.oil <= 0 && !state.warnedDark) {
      state.warnedDark = true;
      hud.toast('🌑 Minyak habis — lentera padam! Cari botol minyak', 3);
    }
    if (state.oil > 5) state.warnedDark = false;

    if (DEMO) {
      const danger = state.sentries.some(
        (s) => Math.hypot(s.pos.x - state.player.pos.x, s.pos.y - state.player.pos.y) < 2.3,
      );
      if (danger && state.player.path.length > 0) cancelPath(state.player);
      demoThink();
    }
    const baseSpeed = DEMO ? 7.2 : 5.4;
    const speed = (sprinting ? baseSpeed * 1.55 : baseSpeed) * (state.oil > 0 ? 1 : 0.72);
    const entered = updatePlayer(state.player, state.maze, dt, DEMO ? -1 : heldDir, speed);
    if (entered && state.mode === 'playing') onEnterCell(entered);
    revealAround(state.player.cell);

    if (state.invulnerable > 0) state.invulnerable -= dt;
    for (const sentry of state.sentries) {
      const caught = updateSentry(
        sentry, state.maze, dt, state.player.pos, state.player.cell, state.rng, 3.1,
      );
      if (caught && state.invulnerable <= 0 && state.mode === 'playing') {
        caughtBySentry();
        break;
      }
    }
  }

  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);
  hud.tickToast(dt);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const time = now / 1000;
  simulate(dt);
  hud.update(state);
  render(ctx, state, time);
  drawMinimap(minimapCtx, state, time);
  requestAnimationFrame(frame);
}

// ---- boot: ?level=2&seed=123 picks a grove; ?demo=1 plays itself ----
const startLevel = Math.min(Math.max(parseInt(params.get('level') || '1', 10) || 1, 1), 5) - 1;
const seedParam = params.get('seed');
loadLevel(startLevel, seedParam ? parseInt(seedParam, 10) : undefined);
if (DEMO) {
  audio.muted = true;
  startPlaying();
  // Fast-forward the autopilot (e.g. ?demo=1&t=35) so a screenshot can show
  // genuine mid-run gameplay: map half filled, shards partly gathered.
  const demoSeconds = parseFloat(params.get('t') || '0') || 0;
  let guard = 0;
  while (state.mode === 'playing' && state.elapsed < demoSeconds && guard++ < 30000) {
    simulate(1 / 30);
  }
} else {
  hud.showStart(true);
}
requestAnimationFrame(frame);
