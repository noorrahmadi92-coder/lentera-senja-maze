// sentry-ai.js — shadow sentries patrol the grove on A* routes between far
// waypoints. If the keeper strays close, a sentry gives chase for a few cells;
// being caught sends the keeper back to the start with a time penalty.

import { findPath } from './pathfinding.js';
import { distancesFrom, key } from './maze-generator.js';

export function createSentry(spawn, rng) {
  return {
    cell: { x: spawn.x, y: spawn.y },
    pos: { x: spawn.x, y: spawn.y },
    target: null,
    path: [],
    wait: rng() * 1.5,
    chasing: false,
    phase: rng() * Math.PI * 2,
  };
}

function pickWaypoint(maze, sentry, rng) {
  const dist = distancesFrom(maze, sentry.cell.x, sentry.cell.y);
  const far = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if ((dist.get(key(x, y)) || 0) >= 8) far.push({ x, y });
    }
  }
  if (far.length === 0) return null;
  return far[Math.floor(rng() * far.length)];
}

// Returns true when the sentry catches the keeper this frame.
export function updateSentry(sentry, maze, dt, playerPos, playerCell, rng, speed) {
  sentry.phase += dt * 3;

  const distToPlayer = Math.hypot(sentry.pos.x - playerPos.x, sentry.pos.y - playerPos.y);
  sentry.chasing = distToPlayer < 3.2;
  if (distToPlayer < 0.45) return true;

  if (!sentry.target) {
    if (sentry.path.length === 0) {
      if (sentry.wait > 0 && !sentry.chasing) { sentry.wait -= dt; return false; }
      const goal = sentry.chasing ? playerCell : pickWaypoint(maze, sentry, rng);
      if (!goal) return false;
      sentry.path = findPath(maze, sentry.cell, goal) || [];
      sentry.wait = 0.6 + rng() * 1.2;
      if (sentry.path.length === 0) return false;
    }
    // While chasing, replan often so the shadow cuts corners like it means it.
    if (sentry.chasing && rng() < 0.25) {
      const replanned = findPath(maze, sentry.cell, playerCell);
      if (replanned && replanned.length > 0) sentry.path = replanned;
    }
    sentry.target = sentry.path.shift();
  }

  const dx = sentry.target.x - sentry.pos.x;
  const dy = sentry.target.y - sentry.pos.y;
  const dist = Math.hypot(dx, dy);
  const step = (sentry.chasing ? speed * 1.22 : speed) * dt;
  if (step >= dist) {
    sentry.pos = { x: sentry.target.x, y: sentry.target.y };
    sentry.cell = { x: sentry.target.x, y: sentry.target.y };
    sentry.target = null;
  } else {
    sentry.pos.x += (dx / dist) * step;
    sentry.pos.y += (dy / dist) * step;
  }
  return Math.hypot(sentry.pos.x - playerPos.x, sentry.pos.y - playerPos.y) < 0.45;
}
