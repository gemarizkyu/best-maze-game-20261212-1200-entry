// Painting the labyrinth: mossy stone walls on a night floor, lantern light
// that pools around the keeper, explored corridors inked onto a ledger map,
// and a side panel that counts the run — clock, steps, shards, hearts.

import { BOARD, DEPTHS, FONT_DISPLAY, FONT_UI, LANTERN_RADIUS, PALETTE, PANEL, SHARDS_PER_DEPTH, STAGE } from './config.js';
import { EAST, NORTH, SOUTH, WEST } from './maze.js';
import { cellHash } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function boardGeometry(maze) {
  const cell = Math.min(BOARD.width / maze.cols, BOARD.height / maze.rows);
  const width = cell * maze.cols;
  const height = cell * maze.rows;
  return {
    cell,
    x: BOARD.x + (BOARD.width - width) / 2,
    y: BOARD.y + (BOARD.height - height) / 2,
    width,
    height,
  };
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  let lastGeometry = null;

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - speed * 0.35,
        life: 0.7 + Math.random() * 0.6,
        age: 0,
        colour,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function stepParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 130 * dt;
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function cellCentre(geo, cx, cy) {
    return { x: geo.x + (cx + 0.5) * geo.cell, y: geo.y + (cy + 0.5) * geo.cell };
  }

  function drawBackdrop(now) {
    const grad = ctx.createLinearGradient(0, 0, 0, STAGE.height);
    grad.addColorStop(0, '#0a1122');
    grad.addColorStop(0.55, PALETTE.deep);
    grad.addColorStop(1, PALETTE.ink);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    for (let i = 0; i < 90; i += 1) {
      const sx = cellHash(i, 3, 11) * STAGE.width;
      const sy = cellHash(i, 7, 13) * STAGE.height;
      const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(now * 0.7 + i * 1.7));
      ctx.globalAlpha = twinkle * 0.5;
      ctx.fillStyle = PALETTE.moon;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.fillText('Lantern Labyrinth', BOARD.x + 2, 42);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT_UI}`;
    ctx.fillText('gather the Moon Shards · dodge the wisps · slip through the Moon Gate', BOARD.x + 300, 42);
  }

  function drawFloor(state, geo) {
    const { maze, explored } = state;
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const seen = explored[y * maze.cols + x];
        const px = geo.x + x * geo.cell;
        const py = geo.y + y * geo.cell;
        ctx.fillStyle = seen
          ? ((x + y) % 2 ? PALETTE.floorSeen : '#1a2947')
          : ((x + y) % 2 ? PALETTE.floorA : PALETTE.floorB);
        ctx.fillRect(px, py, geo.cell + 1, geo.cell + 1);
        if (seen && cellHash(x, y, 21) > 0.72) {
          ctx.fillStyle = 'rgba(63,125,90,0.5)';
          const mx = px + cellHash(x, y, 22) * geo.cell * 0.8;
          const my = py + cellHash(x, y, 23) * geo.cell * 0.8;
          ctx.beginPath();
          ctx.arc(mx, my, geo.cell * 0.09, 0, Math.PI * 2);
          ctx.arc(mx + geo.cell * 0.12, my + 2, geo.cell * 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
        if (seen && cellHash(x, y, 31) > 0.8) {
          ctx.fillStyle = 'rgba(232,238,252,0.16)';
          ctx.fillRect(px + geo.cell * 0.3, py + geo.cell * 0.62, geo.cell * 0.34, 2);
        }
      }
    }
  }

  function wallSegment(geo, x1, y1, x2, y2, seen) {
    ctx.strokeStyle = seen ? PALETTE.stone : PALETTE.stoneDark;
    ctx.lineWidth = Math.max(5, geo.cell * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (seen) {
      ctx.strokeStyle = PALETTE.stoneLight;
      ctx.lineWidth = Math.max(2, geo.cell * 0.09);
      ctx.beginPath();
      ctx.moveTo(x1, y1 - geo.cell * 0.05);
      ctx.lineTo(x2, y2 - geo.cell * 0.05);
      ctx.stroke();
    }
  }

  function drawWalls(state, geo) {
    const { maze, explored } = state;
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const walls = maze.walls[y * maze.cols + x];
        const seen = explored[y * maze.cols + x];
        const px = geo.x + x * geo.cell;
        const py = geo.y + y * geo.cell;
        const c = geo.cell;
        if (walls & NORTH) wallSegment(geo, px, py, px + c, py, seen);
        if (walls & WEST) wallSegment(geo, px, py, px, py + c, seen);
        if (x === maze.cols - 1 && (walls & EAST)) wallSegment(geo, px + c, py, px + c, py + c, seen);
        if (y === maze.rows - 1 && (walls & SOUTH)) wallSegment(geo, px, py + c, px + c, py + c, seen);
      }
    }
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rounded(ctx, geo.x - 10, geo.y - 10, geo.width + 20, geo.height + 20, 14);
    ctx.stroke();
  }

  function drawGate(state, geo, now) {
    const { x, y } = cellCentre(geo, state.gate.x, state.gate.y);
    const c = geo.cell;
    const open = state.gateOpen;
    // Beacon: the way out is always marked, even through unexplored dark.
    const beam = ctx.createLinearGradient(x, y - c * 3.2, x, y);
    beam.addColorStop(0, 'rgba(159,216,255,0)');
    beam.addColorStop(1, open ? 'rgba(159,216,255,0.5)' : 'rgba(159,216,255,0.22)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - c * 0.16, y);
    ctx.lineTo(x, y - c * 3.2);
    ctx.lineTo(x + c * 0.16, y);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = open ? PALETTE.shard : '#5b719c';
    ctx.lineWidth = Math.max(3, c * 0.13);
    ctx.beginPath();
    ctx.arc(0, c * 0.34, c * 0.4, Math.PI, 0);
    ctx.lineTo(c * 0.4, c * 0.44);
    ctx.moveTo(-c * 0.4, c * 0.34);
    ctx.lineTo(-c * 0.4, c * 0.44);
    ctx.stroke();
    const swirl = ctx.createRadialGradient(0, 0, 2, 0, 0, c * 0.36);
    swirl.addColorStop(0, open ? 'rgba(232,238,252,0.95)' : 'rgba(91,113,156,0.55)');
    swirl.addColorStop(0.6, open ? 'rgba(159,216,255,0.65)' : 'rgba(43,58,85,0.65)');
    swirl.addColorStop(1, 'rgba(13,21,38,0)');
    ctx.fillStyle = swirl;
    ctx.beginPath();
    ctx.arc(0, 0, c * 0.36, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const angle = now * (open ? 2.4 : 0.7) + (i * Math.PI * 2) / 3;
      ctx.fillStyle = open ? PALETTE.moon : '#7d92ba';
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * c * 0.27, Math.sin(angle) * c * 0.27, Math.max(2, c * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
    if (!open) {
      ctx.fillStyle = PALETTE.gold;
      rounded(ctx, -c * 0.13, -c * 0.05, c * 0.26, c * 0.3, 4);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = Math.max(2, c * 0.07);
      ctx.beginPath();
      ctx.arc(0, -c * 0.05, c * 0.11, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = open ? PALETTE.shard : PALETTE.muted;
    ctx.font = `700 ${Math.max(11, c * 0.34)}px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'MOON GATE · OPEN' : 'MOON GATE', x, y - c * 0.58);
  }

  function drawItems(state, geo, now) {
    const c = geo.cell;
    for (const gem of state.gems) {
      if (gem.taken || !state.explored[gem.y * state.maze.cols + gem.x]) continue;
      const { x, y } = cellCentre(geo, gem.x, gem.y);
      const bob = Math.sin(now * 3 + gem.x * 1.3 + gem.y) * c * 0.05;
      ctx.save();
      ctx.translate(x, y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = PALETTE.gem;
      const s = c * 0.17;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(-s / 2, -s / 2, s * 0.45, s * 0.45);
      ctx.restore();
    }
    for (const shard of state.shards) {
      if (shard.taken) continue;
      const { x, y } = cellCentre(geo, shard.x, shard.y);
      const seen = state.explored[shard.y * state.maze.cols + shard.x];
      const pulse = 1 + Math.sin(now * 2.6 + shard.x) * 0.12;
      ctx.save();
      ctx.translate(x, y + Math.sin(now * 2 + shard.y) * c * 0.06);
      ctx.globalAlpha = seen ? 1 : 0.4;
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, c * 0.55 * pulse);
      glow.addColorStop(0, 'rgba(159,216,255,0.65)');
      glow.addColorStop(1, 'rgba(159,216,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, c * 0.55 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.shard;
      ctx.beginPath();
      ctx.moveTo(0, -c * 0.34 * pulse);
      ctx.lineTo(c * 0.2 * pulse, 0);
      ctx.lineTo(0, c * 0.34 * pulse);
      ctx.lineTo(-c * 0.2 * pulse, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.moon;
      ctx.beginPath();
      ctx.moveTo(0, -c * 0.34 * pulse);
      ctx.lineTo(c * 0.2 * pulse, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const start = cellCentre(geo, state.entrance.x, state.entrance.y);
    ctx.strokeStyle = 'rgba(255,184,77,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(start.x, start.y, c * 0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `700 ${Math.max(10, c * 0.3)}px ${FONT_UI}`;
    ctx.textAlign = 'center';
    const startLabelY = state.entrance.y >= state.maze.rows - 1 ? start.y - c * 0.52 : start.y + c * 0.62;
    const labelWidth = ctx.measureText('START').width + 14;
    ctx.fillStyle = 'rgba(10,17,34,0.85)';
    rounded(ctx, start.x + c * 0.34 - labelWidth / 2, startLabelY - c * 0.34, labelWidth, c * 0.46, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.amberSoft;
    ctx.fillText('START', start.x + c * 0.34, startLabelY);
  }

  function drawKeeper(state, geo, now) {
    const p = state.player;
    const { x, y } = cellCentre(geo, p.x, p.y);
    const c = geo.cell;
    const flicker = 1 + Math.sin(now * 11) * 0.05 + Math.sin(now * 23) * 0.03;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, c * LANTERN_RADIUS * flicker);
    glow.addColorStop(0, 'rgba(255,184,77,0.34)');
    glow.addColorStop(0.45, 'rgba(255,150,60,0.14)');
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, c * LANTERN_RADIUS * flicker, 0, Math.PI * 2);
    ctx.fill();
    if (p.invulnerable > 0 && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
    const bob = p.moving ? Math.abs(Math.sin(now * 13)) * c * 0.05 : Math.sin(now * 2.2) * c * 0.02;
    ctx.save();
    ctx.translate(x, y - bob);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, c * 0.4 + bob, c * 0.3, c * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak
    ctx.fillStyle = '#7a3b5e';
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.42);
    ctx.quadraticCurveTo(c * 0.34, -c * 0.1, c * 0.3, c * 0.42);
    ctx.quadraticCurveTo(0, c * 0.3, -c * 0.3, c * 0.42);
    ctx.quadraticCurveTo(-c * 0.34, -c * 0.1, 0, -c * 0.42);
    ctx.fill();
    ctx.fillStyle = '#93507a';
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.42);
    ctx.quadraticCurveTo(c * 0.2, -c * 0.05, c * 0.16, c * 0.38);
    ctx.quadraticCurveTo(0, c * 0.28, -c * 0.05, c * 0.38);
    ctx.quadraticCurveTo(-c * 0.12, -c * 0.1, 0, -c * 0.42);
    ctx.fill();
    // Hood and face
    ctx.fillStyle = '#5d2c48';
    ctx.beginPath();
    ctx.arc(0, -c * 0.3, c * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9b3';
    ctx.beginPath();
    ctx.arc(p.facing * c * 0.03, -c * 0.28, c * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1a22';
    ctx.beginPath();
    ctx.arc(p.facing * c * 0.09, -c * 0.3, Math.max(1.6, c * 0.035), 0, Math.PI * 2);
    ctx.arc(p.facing * c * 0.02, -c * 0.3, Math.max(1.6, c * 0.035), 0, Math.PI * 2);
    ctx.fill();
    // Scarf
    ctx.fillStyle = PALETTE.amber;
    rounded(ctx, -c * 0.17, -c * 0.14, c * 0.34, c * 0.11, c * 0.05);
    ctx.fill();
    // Lantern on a little pole, swinging as she walks
    const swing = Math.sin(now * (p.moving ? 13 : 2.2)) * c * 0.05;
    const lx = p.facing * c * 0.42 + swing;
    const ly = c * 0.02;
    ctx.strokeStyle = '#3a2a1c';
    ctx.lineWidth = Math.max(2, c * 0.06);
    ctx.beginPath();
    ctx.moveTo(p.facing * c * 0.12, -c * 0.02);
    ctx.lineTo(lx, ly - c * 0.22);
    ctx.stroke();
    const lampGlow = ctx.createRadialGradient(lx, ly, 2, lx, ly, c * 0.5);
    lampGlow.addColorStop(0, 'rgba(255,210,138,0.9)');
    lampGlow.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lx, ly, c * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e2118';
    rounded(ctx, lx - c * 0.13, ly - c * 0.2, c * 0.26, c * 0.4, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.amberSoft;
    rounded(ctx, lx - c * 0.09, ly - c * 0.14, c * 0.18, c * 0.28, 3);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawWisps(state, geo, now) {
    const c = geo.cell;
    for (const wisp of state.wisps) {
      const { x, y } = cellCentre(geo, wisp.x, wisp.y);
      const hover = Math.sin(now * 3.4 + wisp.phase) * c * 0.07;
      const seen = state.explored[wisp.cellY * state.maze.cols + wisp.cellX];
      ctx.save();
      ctx.translate(x, y + hover);
      ctx.globalAlpha = seen ? 1 : 0.35;
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, c * 0.62);
      glow.addColorStop(0, 'rgba(142,242,210,0.55)');
      glow.addColorStop(1, 'rgba(142,242,210,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, c * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.wisp;
      ctx.beginPath();
      ctx.moveTo(0, -c * 0.42);
      ctx.quadraticCurveTo(c * 0.3, -c * 0.12, c * 0.24, c * 0.22);
      ctx.quadraticCurveTo(c * 0.12, c * 0.08, c * 0.06, c * 0.34);
      ctx.quadraticCurveTo(0, c * 0.14, -c * 0.08, c * 0.36);
      ctx.quadraticCurveTo(-c * 0.14, c * 0.1, -c * 0.24, c * 0.22);
      ctx.quadraticCurveTo(-c * 0.3, -c * 0.12, 0, -c * 0.42);
      ctx.fill();
      ctx.fillStyle = '#eafff7';
      ctx.beginPath();
      ctx.ellipse(0, -c * 0.08, c * 0.15, c * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b2e26';
      ctx.beginPath();
      ctx.arc(-c * 0.07, -c * 0.14, Math.max(1.8, c * 0.045), 0, Math.PI * 2);
      ctx.arc(c * 0.07, -c * 0.14, Math.max(1.8, c * 0.045), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, c * 0.02, c * 0.045, c * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawPath(state, geo, hover) {
    const c = geo.cell;
    ctx.fillStyle = 'rgba(255,210,138,0.75)';
    state.path.forEach((cell, i) => {
      if (i % 2 === 1) return;
      const { x, y } = cellCentre(geo, cell.x, cell.y);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, c * 0.07), 0, Math.PI * 2);
      ctx.fill();
    });
    if (hover) {
      ctx.strokeStyle = 'rgba(255,210,138,0.8)';
      ctx.lineWidth = 2;
      rounded(ctx, geo.x + hover.x * c + 3, geo.y + hover.y * c + 3, c - 6, c - 6, 6);
      ctx.stroke();
    }
  }

  function drawHeart(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    ctx.fillStyle = filled ? PALETTE.heart : '#33415e';
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-11, -3, -6, -11, 0, -5);
    ctx.bezierCurveTo(6, -11, 11, -3, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  function drawShardIcon(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = filled ? PALETTE.shard : '#33415e';
    ctx.beginPath();
    ctx.moveTo(0, -size / 2);
    ctx.lineTo(size * 0.32, 0);
    ctx.lineTo(0, size / 2);
    ctx.lineTo(-size * 0.32, 0);
    ctx.closePath();
    ctx.fill();
    if (filled) {
      ctx.fillStyle = PALETTE.moon;
      ctx.beginPath();
      ctx.moveTo(0, -size / 2);
      ctx.lineTo(size * 0.32, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMinimap(state, x, y, width, height) {
    const { maze, explored } = state;
    ctx.fillStyle = '#0a1322';
    rounded(ctx, x, y, width, height, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    rounded(ctx, x, y, width, height, 10);
    ctx.stroke();
    const cell = Math.min((width - 16) / maze.cols, (height - 16) / maze.rows);
    const ox = x + (width - cell * maze.cols) / 2;
    const oy = y + (height - cell * maze.rows) / 2;
    for (let cy = 0; cy < maze.rows; cy += 1) {
      for (let cx = 0; cx < maze.cols; cx += 1) {
        if (!explored[cy * maze.cols + cx]) continue;
        ctx.fillStyle = '#33507e';
        ctx.fillRect(ox + cx * cell, oy + cy * cell, cell + 0.5, cell + 0.5);
      }
    }
    ctx.strokeStyle = 'rgba(147,164,196,0.55)';
    ctx.lineWidth = 1;
    for (let cy = 0; cy < maze.rows; cy += 1) {
      for (let cx = 0; cx < maze.cols; cx += 1) {
        if (!explored[cy * maze.cols + cx]) continue;
        const walls = maze.walls[cy * maze.cols + cx];
        const px = ox + cx * cell;
        const py = oy + cy * cell;
        ctx.beginPath();
        if (walls & NORTH) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
        if (walls & WEST) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
        if (walls & EAST) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
        if (walls & SOUTH) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
        ctx.stroke();
      }
    }
    // The gate is marked on the map from the first step.
    const gx = ox + (state.gate.x + 0.5) * cell;
    const gy = oy + (state.gate.y + 0.5) * cell;
    ctx.fillStyle = state.gateOpen ? PALETTE.shard : PALETTE.gold;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(3, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a1322';
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(1.4, cell * 0.18), 0, Math.PI * 2);
    ctx.fill();
    for (const shard of state.shards) {
      if (shard.taken || !explored[shard.y * maze.cols + shard.x]) continue;
      drawShardIcon(ox + (shard.x + 0.5) * cell, oy + (shard.y + 0.5) * cell, Math.max(8, cell), true);
    }
    const px = ox + (state.player.x + 0.5) * cell;
    const py = oy + (state.player.y + 0.5) * cell;
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(3.4, cell * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.moon;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(5.4, cell * 0.62), 0, Math.PI * 2);
    ctx.stroke();
  }

  function statRow(label, value, x, y, width, colour) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT_UI}`;
    ctx.fillText(label.toUpperCase(), x, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = colour || PALETTE.text;
    ctx.font = `700 22px ${FONT_UI}`;
    ctx.fillText(value, x + width, y + 2);
  }

  function drawPanel(state, world, muted) {
    const spec = DEPTHS[state.depthIndex];
    ctx.fillStyle = PALETTE.panel;
    rounded(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rounded(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 16);
    ctx.stroke();
    const x = PANEL.x + 24;
    const width = PANEL.width - 48;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.amberSoft;
    ctx.font = `700 15px ${FONT_UI}`;
    ctx.fillText(`DEPTH ${state.depthIndex + 1} OF ${DEPTHS.length}`, x, PANEL.y + 38);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 27px ${FONT_DISPLAY}`;
    ctx.fillText(spec.name, x, PANEL.y + 70);
    // The run, timed and counted.
    statRow('Time', formatTime(state.time), x, PANEL.y + 112, width, PALETTE.amberSoft);
    statRow('Par', formatTime(spec.par), x, PANEL.y + 142, width);
    statRow('Steps', String(state.steps), x, PANEL.y + 172, width);
    statRow('Score', state.score.toLocaleString('en-US'), x, PANEL.y + 202, width, PALETTE.gold);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT_UI}`;
    ctx.fillText('MOON SHARDS', x, PANEL.y + 240);
    for (let i = 0; i < SHARDS_PER_DEPTH; i += 1) {
      drawShardIcon(x + 22 + i * 44, PANEL.y + 266, 34, i < state.shardsHeld);
    }
    ctx.fillStyle = state.gateOpen ? PALETTE.shard : PALETTE.muted;
    ctx.font = `700 15px ${FONT_UI}`;
    ctx.fillText(state.gateOpen ? 'Gate open — go!' : `${SHARDS_PER_DEPTH - state.shardsHeld} to unseal the gate`, x + 150, PANEL.y + 272);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT_UI}`;
    ctx.fillText('HEARTS', x, PANEL.y + 306);
    for (let i = 0; i < 3; i += 1) {
      drawHeart(x + 20 + i * 42, PANEL.y + 330, 30, i < state.hearts);
    }
    ctx.fillStyle = PALETTE.gem;
    ctx.font = `700 16px ${FONT_UI}`;
    ctx.fillText(`◆ ${state.gemsHeld} gems`, x + 150, PANEL.y + 336);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT_UI}`;
    ctx.fillText(`MAP INKED · ${Math.round(world.exploredFraction() * 100)}%`, x, PANEL.y + 368);
    drawMinimap(state, x, PANEL.y + 380, width, 168);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT_UI}`;
    const lines = [
      'Arrows / WASD — walk',
      'Click a corridor — path-walk there',
      'P pause · R restart depth',
      `M sound ${muted ? 'off' : 'on'} · H help`,
    ];
    lines.forEach((line, i) => {
      ctx.fillText(line, x, PANEL.y + 578 + i * 22);
    });
  }

  function drawMessage(state) {
    if (state.messageTime <= 0 || !state.message) return;
    ctx.font = `700 21px ${FONT_DISPLAY}`;
    const width = ctx.measureText(state.message).width + 44;
    const x = BOARD.x + (BOARD.width - width) / 2;
    ctx.globalAlpha = Math.min(1, state.messageTime);
    ctx.fillStyle = 'rgba(10,17,34,0.88)';
    rounded(ctx, x, BOARD.y + 14, width, 42, 21);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    rounded(ctx, x, BOARD.y + 14, width, 42, 21);
    ctx.stroke();
    ctx.fillStyle = PALETTE.amberSoft;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, BOARD.x + BOARD.width / 2, BOARD.y + 42);
    ctx.globalAlpha = 1;
  }

  function overlayCard(title, subtitle, lines, prompt) {
    ctx.fillStyle = 'rgba(5,8,18,0.62)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    const width = 640;
    const height = 150 + lines.length * 34 + 84;
    const x = (STAGE.width - width) / 2;
    const y = (STAGE.height - height) / 2;
    ctx.fillStyle = 'rgba(16,26,48,0.96)';
    rounded(ctx, x, y, width, height, 22);
    ctx.fill();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2.5;
    rounded(ctx, x, y, width, height, 22);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.amberSoft;
    let titleSize = 52;
    ctx.font = `700 ${titleSize}px ${FONT_DISPLAY}`;
    while (ctx.measureText(title).width > width - 56 && titleSize > 30) {
      titleSize -= 2;
      ctx.font = `700 ${titleSize}px ${FONT_DISPLAY}`;
    }
    ctx.fillText(title, STAGE.width / 2, y + 76);
    ctx.fillStyle = PALETTE.shard;
    ctx.font = `italic 20px ${FONT_DISPLAY}`;
    ctx.fillText(subtitle, STAGE.width / 2, y + 112);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT_UI}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, STAGE.width / 2, y + 158 + i * 34);
    });
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 21px ${FONT_UI}`;
    ctx.fillText(prompt, STAGE.width / 2, y + height - 34);
  }

  function drawOverlay(state, screen, best) {
    const spec = DEPTHS[state.depthIndex];
    if (screen === SCREEN_TITLE) {
      overlayCard('Lantern Labyrinth', 'three depths · three shards a depth · one Moon Gate', [
        'Carry your lantern through the mossy dark.',
        'Gather 3 Moon Shards to unseal the gate,',
        'ink the map as you go, and mind the wisps —',
        'their touch snuffs a heart and sends you back.',
        'Walk with arrows / WASD, or click a corridor.',
        best > 0 ? `Best score so far: ${best.toLocaleString('en-US')}` : 'Every run grows a fresh labyrinth.',
      ], 'Press Enter or click to light the lantern');
    } else if (screen === SCREEN_PAUSED) {
      overlayCard('Paused', 'the lantern waits', [
        `${spec.name} · ${formatTime(state.time)} · ${state.steps} steps`,
      ], 'Press P or Enter to walk on');
    } else if (screen === SCREEN_CLEAR) {
      overlayCard('Depth Cleared', spec.name, [
        `Time ${formatTime(state.time)} (par ${formatTime(spec.par)})`,
        `Steps ${state.steps} · Map inked ${Math.round((state.exploredCount / (state.maze.cols * state.maze.rows)) * 100)}%`,
        `Score ${state.score.toLocaleString('en-US')}`,
      ], 'Press Enter to descend');
    } else if (screen === SCREEN_OVER) {
      overlayCard('The Lantern Went Out', 'the wisps keep the dark tonight', [
        `Reached ${spec.name} in ${formatTime(state.totalTime)}`,
        `${state.totalSteps} steps · ${state.gemsHeld} gems · score ${state.score.toLocaleString('en-US')}`,
      ], 'Press Enter to light it again');
    } else if (screen === SCREEN_WIN) {
      const stars = state.hearts >= 3 ? '★★★' : state.hearts === 2 ? '★★☆' : '★☆☆';
      overlayCard('Out Through the Moon Gate', 'dawn, and the labyrinth behind you', [
        `Total time ${formatTime(state.totalTime)} · ${state.totalSteps} steps`,
        `${state.gemsHeld} gems gathered · ${state.hearts} heart(s) still lit`,
        `Final score ${state.score.toLocaleString('en-US')}   ${stars}`,
        best > 0 ? `Best score: ${best.toLocaleString('en-US')}` : '',
      ], 'Press Enter for a fresh labyrinth');
    }
  }

  function draw(world, screen, best, hover, muted, now) {
    const state = world.state;
    const geo = boardGeometry(state.maze);
    lastGeometry = geo;
    drawBackdrop(now);
    drawFloor(state, geo);
    drawPath(state, geo, screen === SCREEN_PLAY ? hover : null);
    drawItems(state, geo, now);
    drawGate(state, geo, now);
    drawWalls(state, geo);
    drawWisps(state, geo, now);
    drawKeeper(state, geo, now);
    drawParticles();
    drawPanel(state, world, muted);
    if (screen === SCREEN_PLAY) drawMessage(state);
    if (screen !== SCREEN_PLAY) drawOverlay(state, screen, best);
  }

  function cellAtPoint(state, px, py) {
    const geo = lastGeometry || boardGeometry(state.maze);
    const cx = Math.floor((px - geo.x) / geo.cell);
    const cy = Math.floor((py - geo.y) / geo.cell);
    if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return null;
    return { x: cx, y: cy };
  }

  function burstAtCell(state, cx, cy, colour, count) {
    const geo = lastGeometry || boardGeometry(state.maze);
    const { x, y } = cellCentre(geo, cx, cy);
    burst(x, y, colour, count, 150);
  }

  return { draw, cellAtPoint, burstAtCell, stepParticles };
}
