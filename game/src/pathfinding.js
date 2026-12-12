// pathfinding.js — A* over the maze grid. Powers click-to-walk for the player,
// patrol routes for sentries, and the demo autopilot.

import { key, openNeighbors } from './maze-generator.js';

export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const open = [{ x: from.x, y: from.y, g: 0, f: 0 }];
  const cameFrom = new Map();
  const gScore = new Map([[key(from.x, from.y), 0]]);
  const closed = new Set();
  const heuristic = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);

  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
    const cur = open.splice(best, 1)[0];
    const curKey = key(cur.x, cur.y);
    if (cur.x === to.x && cur.y === to.y) {
      const path = [{ x: cur.x, y: cur.y }];
      let k = curKey;
      while (cameFrom.has(k)) {
        const prev = cameFrom.get(k);
        path.unshift({ x: prev.x, y: prev.y });
        k = key(prev.x, prev.y);
      }
      path.shift(); // drop the start cell; callers walk the rest
      return path;
    }
    if (closed.has(curKey)) continue;
    closed.add(curKey);
    for (const nb of openNeighbors(maze, cur.x, cur.y)) {
      const g = cur.g + 1;
      const nk = key(nb.x, nb.y);
      if (g < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, g);
        cameFrom.set(nk, { x: cur.x, y: cur.y });
        open.push({ x: nb.x, y: nb.y, g, f: g + heuristic(nb.x, nb.y) });
      }
    }
  }
  return null; // unreachable (should not happen in a connected maze)
}

export function pathLength(maze, from, to) {
  const p = findPath(maze, from, to);
  return p === null ? Infinity : p.length;
}
