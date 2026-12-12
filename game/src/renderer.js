// renderer.js — canvas painting of the dusk grove: warm sand floor, bamboo-stalk
// walls, fog of war that lifts permanently where the keeper has walked, the
// lantern glow, fireflies, the golden Dawn Gate and an edge arrow pointing to it.

import { cellAt, key } from './maze-generator.js';

export const CELL = 46;

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function cameraFor(state, viewW, viewH) {
  const mazeW = state.maze.cols * CELL;
  const mazeH = state.maze.rows * CELL;
  const px = (state.player.pos.x + 0.5) * CELL;
  const py = (state.player.pos.y + 0.5) * CELL;
  const clampAxis = (p, view, world) =>
    world <= view ? (world - view) / 2 : Math.min(Math.max(p - view / 2, 0), world - view);
  return { x: clampAxis(px, viewW, mazeW), y: clampAxis(py, viewH, mazeH) };
}

export function screenToCell(state, cam, sx, sy) {
  return {
    x: Math.floor((sx + cam.x) / CELL),
    y: Math.floor((sy + cam.y) / CELL),
  };
}

function drawFloor(ctx, state, cam, viewW, viewH) {
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, '#2a2757');
  grad.addColorStop(1, '#173f42');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  const x0 = Math.max(0, Math.floor(cam.x / CELL));
  const y0 = Math.max(0, Math.floor(cam.y / CELL));
  const x1 = Math.min(state.maze.cols - 1, Math.ceil((cam.x + viewW) / CELL));
  const y1 = Math.min(state.maze.rows - 1, Math.ceil((cam.y + viewH) / CELL));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const sx = x * CELL - cam.x;
      const sy = y * CELL - cam.y;
      const explored = state.explored.has(key(x, y));
      if (!explored) {
        // Unexplored grove: deep indigo night; dim wall silhouettes (drawn
        // below) keep the maze readable without giving the route away.
        ctx.fillStyle = (x + y) % 2 ? '#211d52' : '#262158';
        ctx.fillRect(sx, sy, CELL, CELL);
        ctx.fillStyle = 'rgba(90,140,120,0.10)';
        const hx = sx + 8 + hash2(x, y) * (CELL - 16);
        ctx.fillRect(hx, sy + 4, 3, CELL - 8);
        continue;
      }
      // Explored path: warm sand, chequered softly, with pebble speckles.
      ctx.fillStyle = (x + y) % 2 ? '#e8c98f' : '#dfbd80';
      ctx.fillRect(sx, sy, CELL, CELL);
      ctx.fillStyle = 'rgba(146,104,52,0.35)';
      for (let i = 0; i < 3; i++) {
        const px = sx + 6 + hash2(x * 3 + i, y) * (CELL - 12);
        const py = sy + 6 + hash2(x, y * 3 + i) * (CELL - 12);
        ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      // Grass tufts creeping in from the bamboo.
      if (hash2(x + 40, y + 9) > 0.62) {
        ctx.strokeStyle = 'rgba(46,110,74,0.75)';
        ctx.lineWidth = 2;
        const gx = sx + 6 + hash2(x, y + 31) * (CELL - 12);
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.moveTo(gx + b * 3, sy + CELL - 3);
          ctx.quadraticCurveTo(gx + b * 5, sy + CELL - 11, gx + b * 7, sy + CELL - 16);
          ctx.stroke();
        }
      }
    }
  }
  return { x0, y0, x1, y1 };
}

function bambooSegment(ctx, x1, y1, x2, y2, dim) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = dim ? 'rgba(18,52,44,0.9)' : '#14532d';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = dim ? 'rgba(38,96,74,0.9)' : '#1f7a4d';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = dim ? 'rgba(110,180,140,0.5)' : 'rgba(167,243,208,0.85)';
  ctx.lineWidth = 2.4;
  const ox = y1 === y2 ? 0 : -1.8;
  const oy = y1 === y2 ? -1.8 : 0;
  ctx.beginPath(); ctx.moveTo(x1 + ox, y1 + oy); ctx.lineTo(x2 + ox, y2 + oy); ctx.stroke();
  // Bamboo nodes: rings along the stalk.
  ctx.strokeStyle = dim ? 'rgba(10,34,28,0.9)' : 'rgba(6,40,26,0.85)';
  ctx.lineWidth = 2.6;
  const len = Math.hypot(x2 - x1, y2 - y1);
  for (let d = CELL / 2; d < len; d += CELL) {
    const t = d / len;
    const nx = x1 + (x2 - x1) * t;
    const ny = y1 + (y2 - y1) * t;
    ctx.beginPath();
    if (y1 === y2) { ctx.moveTo(nx, ny - 5); ctx.lineTo(nx, ny + 5); }
    else { ctx.moveTo(nx - 5, ny); ctx.lineTo(nx + 5, ny); }
    ctx.stroke();
  }
}

function drawWalls(ctx, state, cam, range) {
  const { x0, y0, x1, y1 } = range;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const cell = cellAt(state.maze, x, y);
      const sx = x * CELL - cam.x;
      const sy = y * CELL - cam.y;
      const seenHere = state.explored.has(key(x, y));
      const seenNeighbour = (nx, ny) => state.explored.has(key(nx, ny));
      // North and west walls of every cell, plus the far south/east rim,
      // so each segment is painted exactly once.
      const dimNorth = !seenHere && !seenNeighbour(x, y - 1);
      const dimWest = !seenHere && !seenNeighbour(x - 1, y);
      if (cell.walls[0]) bambooSegment(ctx, sx, sy, sx + CELL, sy, dimNorth);
      if (cell.walls[3]) bambooSegment(ctx, sx, sy, sx, sy + CELL, dimWest);
      if (y === state.maze.rows - 1 && cell.walls[2]) {
        bambooSegment(ctx, sx, sy + CELL, sx + CELL, sy + CELL, !seenHere);
      }
      if (x === state.maze.cols - 1 && cell.walls[1]) {
        bambooSegment(ctx, sx + CELL, sy, sx + CELL, sy + CELL, !seenHere);
      }
    }
  }
}

function drawGate(ctx, state, cam, time) {
  const { exit } = state.maze;
  const cx = (exit.x + 0.5) * CELL - cam.x;
  const cy = (exit.y + 0.5) * CELL - cam.y;
  const unlocked = state.shardsHeld >= 3;
  const pulse = 0.75 + Math.sin(time * 2.6) * 0.25;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL * 1.9);
  glow.addColorStop(0, unlocked ? `rgba(255,214,110,${0.75 * pulse})` : 'rgba(255,190,90,0.38)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - CELL * 2, cy - CELL * 2, CELL * 4, CELL * 4);

  // Golden torii-like dawn gate: two posts, double lintel, rising sun disc.
  ctx.fillStyle = unlocked ? '#f59e0b' : '#b45309';
  ctx.fillRect(cx - 17, cy - 8, 7, 30);
  ctx.fillRect(cx + 10, cy - 8, 7, 30);
  ctx.fillStyle = unlocked ? '#fbbf24' : '#d97706';
  ctx.fillRect(cx - 23, cy - 20, 46, 7);
  ctx.fillRect(cx - 18, cy - 10, 36, 5);
  const sun = ctx.createRadialGradient(cx, cy + 6, 1, cx, cy + 6, 13);
  sun.addColorStop(0, '#fff7d6');
  sun.addColorStop(0.55, unlocked ? '#ffd166' : '#f0b95a');
  sun.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(cx, cy + 6, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(cx, cy + 6, 6.5, 0, Math.PI * 2); ctx.fill();

  if (!unlocked) {
    // Chains across the gate until the shards are gathered.
    ctx.strokeStyle = 'rgba(60,50,90,0.95)';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(cx - 16, cy - 2); ctx.lineTo(cx + 16, cy + 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 16, cy - 2); ctx.lineTo(cx - 16, cy + 16); ctx.stroke();
    ctx.fillStyle = '#312e5e';
    ctx.beginPath(); ctx.arc(cx, cy + 7, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(cx, cy + 5.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 1.2, cy + 5.5, 2.4, 4.5);
  }

  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = unlocked ? 'GERBANG FAJAR · EXIT' : `GERBANG FAJAR · ${state.shardsHeld}/3`;
  const w = ctx.measureText(label).width + 14;
  const labelY = cy - 42 < 6 ? cy + 26 : cy - 42;
  const labelX = Math.min(Math.max(cx, w / 2 + 4), ctx.canvas.width - w / 2 - 4);
  ctx.fillStyle = 'rgba(24,18,8,0.82)';
  ctx.beginPath(); ctx.roundRect(labelX - w / 2, labelY, w, 17, 8); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(label, labelX, labelY + 12.5);
}

function drawShard(ctx, sx, sy, time, seedPhase) {
  const bob = Math.sin(time * 3 + seedPhase) * 3;
  const glow = ctx.createRadialGradient(sx, sy + bob, 1, sx, sy + bob, 24);
  glow.addColorStop(0, 'rgba(255,220,130,0.85)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 24, sy + bob - 24, 48, 48);
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(Math.sin(time * 2 + seedPhase) * 0.35);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(8, 0); ctx.lineTo(0, 13); ctx.lineTo(-8, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(8, 0); ctx.lineTo(0, 0); ctx.lineTo(-8, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawOil(ctx, sx, sy, time) {
  const bob = Math.sin(time * 2.4 + sx) * 2;
  ctx.fillStyle = 'rgba(45,212,191,0.25)';
  ctx.beginPath(); ctx.arc(sx, sy + bob, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f766e';
  ctx.beginPath(); ctx.roundRect(sx - 6, sy - 4 + bob, 12, 15, 4); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(sx - 4, sy + 2 + bob, 8, 7);
  ctx.fillStyle = '#134e4a';
  ctx.fillRect(sx - 3, sy - 9 + bob, 6, 6);
  ctx.fillStyle = '#5eead4';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 16 + bob);
  ctx.quadraticCurveTo(sx + 4.5, sy - 9 + bob, sx, sy - 7 + bob);
  ctx.quadraticCurveTo(sx - 4.5, sy - 9 + bob, sx, sy - 16 + bob);
  ctx.fill();
}

function drawSentry(ctx, sentry, cam) {
  const cx = (sentry.pos.x + 0.5) * CELL - cam.x;
  const cy = (sentry.pos.y + 0.5) * CELL - cam.y + Math.sin(sentry.phase) * 2;
  const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
  aura.addColorStop(0, sentry.chasing ? 'rgba(220,38,38,0.5)' : 'rgba(124,58,237,0.45)');
  aura.addColorStop(1, 'rgba(76,29,149,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(cx - 34, cy - 34, 68, 68);
  // Tattered shadow cloak.
  ctx.fillStyle = '#1e1b3d';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 19);
  ctx.quadraticCurveTo(cx + 14, cy - 12, cx + 12, cy + 14);
  ctx.lineTo(cx + 6, cy + 9); ctx.lineTo(cx + 2, cy + 16);
  ctx.lineTo(cx - 3, cy + 9); ctx.lineTo(cx - 7, cy + 15);
  ctx.lineTo(cx - 12, cy + 13);
  ctx.quadraticCurveTo(cx - 14, cy - 12, cx, cy - 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(167,139,250,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Burning eyes.
  ctx.fillStyle = sentry.chasing ? '#f87171' : '#c4b5fd';
  ctx.beginPath(); ctx.arc(cx - 4.5, cy - 8, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4.5, cy - 8, 2.1, 0, Math.PI * 2); ctx.fill();
}

function drawKeeper(ctx, state, cam, time) {
  const p = state.player;
  const bob = Math.abs(Math.sin(p.walkPhase)) * 2.4;
  const cx = (p.pos.x + 0.5) * CELL - cam.x;
  const cy = (p.pos.y + 0.5) * CELL - cam.y - bob;
  const lit = state.oil > 0;
  const flicker = lit ? 0.9 + Math.sin(time * 11) * 0.05 + Math.sin(time * 23) * 0.04 : 0.25;

  // Footprint trail.
  for (const t of p.trail) {
    const tx = (t.x + 0.5) * CELL - cam.x;
    const ty = (t.y + 0.5) * CELL - cam.y;
    ctx.fillStyle = `rgba(120,82,40,${0.4 * (1 - t.age / 6)})`;
    ctx.beginPath(); ctx.ellipse(tx - 4, ty + 5, 3, 4.4, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(tx + 4, ty + 8, 3, 4.4, -0.3, 0, Math.PI * 2); ctx.fill();
  }

  // Shadow.
  ctx.fillStyle = 'rgba(60,40,20,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 19 + bob, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  // Teal cloak with gold trim.
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 20);
  ctx.quadraticCurveTo(cx + 13, cy - 14, cx + 12, cy + 17);
  ctx.quadraticCurveTo(cx, cy + 21, cx - 12, cy + 17);
  ctx.quadraticCurveTo(cx - 13, cy - 14, cx, cy - 20);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 16);
  ctx.quadraticCurveTo(cx, cy + 20, cx + 12, cy + 16);
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#115e59';
  ctx.beginPath(); ctx.arc(cx, cy - 13, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(cx, cy - 11, 6.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(cx - 2.4, cy - 12, 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 2.4, cy - 12, 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(cx, cy - 9, 2.6, 0.25, Math.PI - 0.25); ctx.stroke();
  // Scarf.
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(cx - 7, cy - 4.5, 14, 4);

  // Lantern on a swinging arm, toward the facing side.
  const side = p.facing === 3 ? -1 : 1;
  const swing = Math.sin(p.walkPhase * 0.9) * 3;
  const lx = cx + side * 16;
  const ly = cy + 4 + swing * 0.4;
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + side * 7, cy + 2); ctx.lineTo(lx, ly - 6); ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 30);
  lampGlow.addColorStop(0, `rgba(255,226,150,${0.95 * flicker})`);
  lampGlow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(lx - 30, ly - 30, 60, 60);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(lx - 5.5, ly - 8, 11, 3);
  ctx.fillRect(lx - 5.5, ly + 6, 11, 3);
  ctx.fillStyle = lit ? '#ffe9a8' : '#57534e';
  ctx.fillRect(lx - 4.5, ly - 5, 9, 11);
  if (lit) {
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.moveTo(lx, ly - 3.5);
    ctx.quadraticCurveTo(lx + 3, ly + 1, lx, ly + 4.5);
    ctx.quadraticCurveTo(lx - 3, ly + 1, lx, ly - 3.5);
    ctx.fill();
  }
  return { cx, cy, flicker };
}

function drawFogAndGlow(ctx, state, cam, viewW, viewH, keeper) {
  // Explored-but-far cells sink back into dusk blue; the lantern pool stays warm.
  const radius = state.oil > 0 ? CELL * 3.9 : CELL * 1.5;
  const shade = ctx.createRadialGradient(
    keeper.cx, keeper.cy, radius * 0.35, keeper.cx, keeper.cy, radius * 1.55,
  );
  shade.addColorStop(0, 'rgba(16,14,44,0)');
  shade.addColorStop(0.72, state.oil > 0 ? 'rgba(16,14,44,0.34)' : 'rgba(8,7,28,0.72)');
  shade.addColorStop(1, state.oil > 0 ? 'rgba(13,11,40,0.62)' : 'rgba(5,4,20,0.92)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, viewW, viewH);

  const warm = ctx.createRadialGradient(
    keeper.cx, keeper.cy, 4, keeper.cx, keeper.cy, radius,
  );
  warm.addColorStop(0, `rgba(255,196,96,${0.34 * keeper.flicker})`);
  warm.addColorStop(0.6, `rgba(255,160,70,${0.13 * keeper.flicker})`);
  warm.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, viewW, viewH);

  // Vignette.
  const vig = ctx.createRadialGradient(
    viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95,
  );
  vig.addColorStop(0, 'rgba(8,6,26,0)');
  vig.addColorStop(1, 'rgba(8,6,26,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}

function drawFireflies(ctx, state, cam, time) {
  for (const f of state.fireflies) {
    const x = (f.x + Math.sin(time * f.speed + f.phase) * 0.7 + 0.5) * CELL - cam.x;
    const y = (f.y + Math.cos(time * f.speed * 0.8 + f.phase) * 0.55 + 0.5) * CELL - cam.y;
    if (x < -10 || y < -10 || x > ctx.canvas.width + 10 || y > ctx.canvas.height + 10) continue;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.7 + f.phase * 3));
    ctx.fillStyle = `rgba(190,242,100,${0.16 * twinkle})`;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(236,252,203,${0.9 * twinkle})`;
    ctx.beginPath(); ctx.arc(x, y, 1.9, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPathHint(ctx, state, cam, time) {
  const p = state.player;
  if (p.path.length === 0 && !p.pathGoal) return;
  ctx.fillStyle = 'rgba(45,212,191,0.5)';
  const dots = p.target ? [p.target, ...p.path] : p.path;
  dots.forEach((c, i) => {
    if (i % 2 === 1) return;
    const x = (c.x + 0.5) * CELL - cam.x;
    const y = (c.y + 0.5) * CELL - cam.y;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  });
  if (p.pathGoal) {
    const gx = (p.pathGoal.x + 0.5) * CELL - cam.x;
    const gy = (p.pathGoal.y + 0.5) * CELL - cam.y;
    const r = 9 + Math.sin(time * 5) * 2;
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx - 5, gy - 5); ctx.lineTo(gx + 5, gy + 5);
    ctx.moveTo(gx + 5, gy - 5); ctx.lineTo(gx - 5, gy + 5);
    ctx.stroke();
  }
}

function drawExitArrow(ctx, state, cam, viewW, viewH, time) {
  const { exit } = state.maze;
  const ex = (exit.x + 0.5) * CELL - cam.x;
  const ey = (exit.y + 0.5) * CELL - cam.y;
  if (ex > 12 && ex < viewW - 12 && ey > 12 && ey < viewH - 12) return;
  const cx = viewW / 2;
  const cy = viewH / 2;
  const angle = Math.atan2(ey - cy, ex - cx);
  const ax = Math.min(Math.max(ex, 44), viewW - 44);
  const ay = Math.min(Math.max(ey, 44), viewH - 44);
  const bob = Math.sin(time * 4) * 3;
  ctx.save();
  ctx.translate(ax + Math.cos(angle) * bob, ay + Math.sin(angle) * bob);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(24,18,8,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffc857';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffc857';
  ctx.beginPath();
  ctx.moveTo(12, 0); ctx.lineTo(-4, -8); ctx.lineTo(-1, 0); ctx.lineTo(-4, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('EXIT', ax, ay + 33);
}

function drawObjectivePill(ctx, state, viewW) {
  const text = state.shardsHeld >= 3
    ? '◆ Gerbang Fajar terbuka — capai gerbang emas! ◆'
    : `◆ Pecahan matahari ${state.shardsHeld}/3 — gerbang terkunci sampai lengkap ◆`;
  ctx.font = '700 14.5px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 34;
  ctx.fillStyle = 'rgba(20,17,46,0.86)';
  ctx.beginPath(); ctx.roundRect((viewW - w) / 2, 12, w, 30, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,87,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(text, viewW / 2, 32);
}

export function render(ctx, state, time) {
  const viewW = ctx.canvas.width;
  const viewH = ctx.canvas.height;
  const cam = cameraFor(state, viewW, viewH);
  state.camera = cam;

  const range = drawFloor(ctx, state, cam, viewW, viewH);

  // Start clearing marker.
  const st = state.maze.start;
  if (state.explored.has(key(st.x, st.y))) {
    const sx = (st.x + 0.5) * CELL - cam.x;
    const sy = (st.y + 0.5) * CELL - cam.y;
    ctx.strokeStyle = 'rgba(45,212,191,0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '800 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f766e';
    ctx.fillText('START', sx, sy + 3.5);
  }

  for (const oil of state.maze.oils) {
    if (oil.taken || !state.explored.has(key(oil.x, oil.y))) continue;
    drawOil(ctx, (oil.x + 0.5) * CELL - cam.x, (oil.y + 0.5) * CELL - cam.y, time);
  }
  state.maze.shards.forEach((shard, i) => {
    if (shard.taken || !state.explored.has(key(shard.x, shard.y))) return;
    drawShard(ctx, (shard.x + 0.5) * CELL - cam.x, (shard.y + 0.5) * CELL - cam.y, time, i * 2.1);
  });

  drawWalls(ctx, state, cam, range);
  drawPathHint(ctx, state, cam, time);
  for (const sentry of state.sentries) {
    if (state.explored.has(key(Math.round(sentry.pos.x), Math.round(sentry.pos.y)))) {
      drawSentry(ctx, sentry, cam);
    }
  }
  const keeper = drawKeeper(ctx, state, cam, time);
  drawFogAndGlow(ctx, state, cam, viewW, viewH, keeper);
  // The gate is painted after the fog so its gold always marks the way out.
  drawGate(ctx, state, cam, time);
  drawFireflies(ctx, state, cam, time);
  drawExitArrow(ctx, state, cam, viewW, viewH, time);
  if (state.mode === 'playing') drawObjectivePill(ctx, state, viewW);

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(220,38,38,${state.flash * 0.32})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
