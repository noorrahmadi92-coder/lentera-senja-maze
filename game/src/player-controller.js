// player-controller.js — smooth cell-to-cell movement for the lantern keeper.
// Keyboard input queues a direction (with turn buffering at junctions);
// click-to-walk follows an A* path. Either way the keeper glides between
// cell centres, and every cell entered counts as one step.

import { canGo, DIRS } from './maze-generator.js';

export function createPlayer(start) {
  return {
    cell: { x: start.x, y: start.y },   // cell we are leaving / standing in
    pos: { x: start.x, y: start.y },    // float position in cell units
    target: null,                        // cell we are gliding toward
    facing: 1,                           // DIRS index, for the lantern swing
    path: [],                            // remaining A* cells (click-to-walk)
    pathGoal: null,
    trail: [],                           // recent cells, drawn as footprints
    walkPhase: 0,                        // bobbing animation clock
  };
}

export function resetPlayer(player, start) {
  player.cell = { x: start.x, y: start.y };
  player.pos = { x: start.x, y: start.y };
  player.target = null;
  player.path = [];
  player.pathGoal = null;
  player.trail = [];
}

export function setPath(player, path, goal) {
  player.path = path ? path.slice() : [];
  player.pathGoal = goal || null;
}

export function cancelPath(player) {
  player.path = [];
  player.pathGoal = null;
}

// Advance the keeper by dt seconds. `heldDir` is a DIRS index or -1.
// Returns the cell entered this frame, or null.
export function updatePlayer(player, maze, dt, heldDir, speed) {
  let entered = null;

  if (!player.target) {
    let next = null;
    if (player.path.length > 0) {
      next = player.path.shift();
      if (player.path.length === 0) player.pathGoal = null;
    } else if (heldDir >= 0 && canGo(maze, player.cell.x, player.cell.y, heldDir)) {
      const d = DIRS[heldDir];
      next = { x: player.cell.x + d.dx, y: player.cell.y + d.dy };
    }
    if (next) {
      player.facing = DIRS.findIndex(
        (d) => player.cell.x + d.dx === next.x && player.cell.y + d.dy === next.y,
      );
      player.target = next;
    }
  }

  if (player.target) {
    const dx = player.target.x - player.pos.x;
    const dy = player.target.y - player.pos.y;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    player.walkPhase += dt * speed * 2.4;
    if (step >= dist) {
      player.pos = { x: player.target.x, y: player.target.y };
      player.cell = { x: player.target.x, y: player.target.y };
      entered = { ...player.cell };
      player.trail.push({ x: player.cell.x, y: player.cell.y, age: 0 });
      if (player.trail.length > 26) player.trail.shift();
      player.target = null;
    } else {
      player.pos.x += (dx / dist) * step;
      player.pos.y += (dy / dist) * step;
    }
  }

  for (const t of player.trail) t.age += dt;
  player.trail = player.trail.filter((t) => t.age < 6);
  return entered;
}
