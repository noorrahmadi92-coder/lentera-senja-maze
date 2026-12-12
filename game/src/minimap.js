// minimap.js — the map that fills as you go: explored cells light up in sand,
// unexplored stay night-blue. The keeper, the Dawn Gate, known shards and
// sentries are marked so the screenshot reads at a glance.

import { key } from './maze-generator.js';

export function drawMinimap(ctx, state, time) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const { cols, rows } = state.maze;
  ctx.fillStyle = '#100e28';
  ctx.fillRect(0, 0, W, H);

  const pad = 8;
  const cw = (W - pad * 2) / cols;
  const ch = (H - pad * 2) / rows;
  const cell = Math.min(cw, ch);
  const ox = (W - cell * cols) / 2;
  const oy = (H - cell * rows) / 2;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const explored = state.explored.has(key(x, y));
      ctx.fillStyle = explored ? ((x + y) % 2 ? '#e8c98f' : '#d9b878') : '#1d1a45';
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
    }
  }

  // Walls between explored cells, so corridors read as a real map.
  ctx.strokeStyle = 'rgba(20,83,45,0.9)';
  ctx.lineWidth = Math.max(1.4, cell * 0.22);
  ctx.lineCap = 'round';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!state.explored.has(key(x, y))) continue;
      const c = state.maze.cells[y * cols + x];
      const sx = ox + x * cell;
      const sy = oy + y * cell;
      ctx.beginPath();
      if (c.walls[0]) { ctx.moveTo(sx, sy); ctx.lineTo(sx + cell, sy); }
      if (c.walls[3]) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + cell); }
      if (y === rows - 1 && c.walls[2]) { ctx.moveTo(sx, sy + cell); ctx.lineTo(sx + cell, sy + cell); }
      if (x === cols - 1 && c.walls[1]) { ctx.moveTo(sx + cell, sy); ctx.lineTo(sx + cell, sy + cell); }
      ctx.stroke();
    }
  }

  const dot = (cx, cy, r, fill, glow) => {
    if (glow) {
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  };
  const centre = (c) => [ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell];

  // Known shards (only once their cell has been explored).
  for (const shard of state.maze.shards) {
    if (shard.taken || !state.explored.has(key(shard.x, shard.y))) continue;
    const [sx, sy] = centre(shard);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f59e0b';
    const r = Math.max(3, cell * 0.3);
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
    ctx.restore();
  }

  // The Dawn Gate is always marked: the way out is worth finding.
  const [ex, ey] = centre(state.maze.exit);
  const pulse = 1 + Math.sin(time * 3.2) * 0.18;
  dot(ex, ey, Math.max(4, cell * 0.42) * pulse, '#ffc857', 'rgba(255,200,87,0.35)');
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, cell * 0.42) * pulse + 2, 0, Math.PI * 2); ctx.stroke();

  for (const sentry of state.sentries) {
    if (!state.explored.has(key(Math.round(sentry.pos.x), Math.round(sentry.pos.y)))) continue;
    dot(ox + (sentry.pos.x + 0.5) * cell, oy + (sentry.pos.y + 0.5) * cell,
      Math.max(3, cell * 0.32), '#a855f7', 'rgba(168,85,247,0.35)');
  }

  // Keeper: white core, teal ring, soft lantern halo.
  const px = ox + (state.player.pos.x + 0.5) * cell;
  const py = oy + (state.player.pos.y + 0.5) * cell;
  dot(px, py, Math.max(3.6, cell * 0.36), '#ffffff', 'rgba(255,220,150,0.4)');
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.6, cell * 0.36) + 1.6, 0, Math.PI * 2); ctx.stroke();
}
