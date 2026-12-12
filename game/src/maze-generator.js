// maze-generator.js — procedural bamboo maze: recursive backtracker, then "braiding"
// (knocking out extra walls at dead ends) so loops give real route choices.
// Sun shards hide in far dead ends, forcing exploration; oil flasks sit on detours.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Direction tables: 0 north, 1 east, 2 south, 3 west. Walls are stored per cell.
export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opposite: 2 },
  { dx: 1, dy: 0, wall: 1, opposite: 3 },
  { dx: 0, dy: 1, wall: 2, opposite: 0 },
  { dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function key(x, y) { return x + ',' + y; }
export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}
export function openNeighbors(maze, x, y) {
  const cell = cellAt(maze, x, y);
  const out = [];
  if (!cell) return out;
  for (const d of DIRS) {
    if (!cell.walls[d.wall]) {
      const nx = x + d.dx, ny = y + d.dy;
      if (cellAt(maze, nx, ny)) out.push({ x: nx, y: ny });
    }
  }
  return out;
}
export function canGo(maze, x, y, dirIndex) {
  const cell = cellAt(maze, x, y);
  if (!cell || cell.walls[dirIndex]) return false;
  const d = DIRS[dirIndex];
  return cellAt(maze, x + d.dx, y + d.dy) !== null;
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function carve(maze, x, y, dirIndex) {
  const d = DIRS[dirIndex];
  cellAt(maze, x, y).walls[d.wall] = false;
  cellAt(maze, x + d.dx, y + d.dy).walls[d.opposite] = false;
}

// Breadth-first distances from a cell, used to place shards/oil/sentries far away.
export function distancesFrom(maze, sx, sy) {
  const dist = new Map([[key(sx, sy), 0]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    const d0 = dist.get(key(c.x, c.y));
    for (const nb of openNeighbors(maze, c.x, c.y)) {
      if (!dist.has(key(nb.x, nb.y))) {
        dist.set(key(nb.x, nb.y), d0 + 1);
        queue.push(nb);
      }
    }
  }
  return dist;
}

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = level;
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const maze = { cols, rows, cells, seed };

  // Recursive backtracker (iterative): a perfect maze first.
  const start = { x: 0, y: rows - 1 };
  const stack = [start];
  cellAt(maze, start.x, start.y).visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const n = cellAt(maze, cur.x + d.dx, cur.y + d.dy);
      return n && !n.visited;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    carve(maze, cur.x, cur.y, d.wall);
    const next = { x: cur.x + d.dx, y: cur.y + d.dy };
    cellAt(maze, next.x, next.y).visited = true;
    stack.push(next);
  }

  // Braid: remove a share of dead-end walls so loops reward route planning
  // and give the player a way to slip past a sentry.
  const deadEnds = cells.filter((c) => c.walls.filter(Boolean).length === 3);
  for (const c of shuffled(deadEnds, rng)) {
    if (rng() > level.braid * 4) continue;
    const closed = DIRS.filter((d) => c.walls[d.wall] && cellAt(maze, c.x + d.dx, c.y + d.dy));
    if (closed.length > 0) carve(maze, c.x, c.y, closed[Math.floor(rng() * closed.length)].wall);
  }

  const exit = { x: cols - 1, y: 0 };
  const dist = distancesFrom(maze, start.x, start.y);
  const far = (a, b) => (dist.get(key(b.x, b.y)) || 0) - (dist.get(key(a.x, a.y)) || 0);
  const isSpecial = (c) =>
    (c.x === start.x && c.y === start.y) || (c.x === exit.x && c.y === exit.y);

  // Shards: the farthest remaining dead ends, kept apart so one detour never
  // collects two. Fall back to far cells if braiding ate the dead ends.
  const shardPool = shuffled(
    cells.filter((c) => !isSpecial(c) && c.walls.filter(Boolean).length === 3), rng,
  ).sort(far);
  const shards = [];
  const pickSpaced = (pool, count, minGap) => {
    const picked = [];
    for (const c of pool) {
      if (picked.length >= count) break;
      if (picked.every((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) >= minGap)) {
        picked.push({ x: c.x, y: c.y });
      }
    }
    return picked;
  };
  // One shard at mid-distance (an early reward), the rest in far dead ends.
  const mixedPool = shardPool.length > 2
    ? [shardPool[Math.floor(shardPool.length / 2)], shardPool[0], ...shardPool]
    : shardPool;
  shards.push(...pickSpaced(mixedPool, 3, Math.floor(cols / 3)));
  if (shards.length < 3) {
    const rest = shuffled(cells.filter((c) => !isSpecial(c)), rng).sort(far);
    for (const c of rest) {
      if (shards.length >= 3) break;
      if (!shards.some((s) => s.x === c.x && s.y === c.y)) shards.push({ x: c.x, y: c.y });
    }
  }

  // Oil flasks: mid-distance cells off the direct line, so topping up is a choice.
  const oilCount = 3 + level.n;
  const oilPool = shuffled(
    cells.filter((c) => !isSpecial(c) && !shards.some((s) => s.x === c.x && s.y === c.y)
      && (dist.get(key(c.x, c.y)) || 0) > cols * 0.35), rng,
  );
  const oils = pickSpaced(oilPool, oilCount, 4);

  // Sentry spawns: far from the start, spread out.
  const sentryPool = shuffled(
    cells.filter((c) => !isSpecial(c) && (dist.get(key(c.x, c.y)) || 0) > cols * 0.8), rng,
  ).sort(far);
  const sentrySpawns = pickSpaced(sentryPool, level.sentries, 6);

  return {
    ...maze,
    start, exit,
    shards: shards.map((s) => ({ ...s, taken: false })),
    oils: oils.map((o) => ({ ...o, taken: false })),
    sentrySpawns,
  };
}
