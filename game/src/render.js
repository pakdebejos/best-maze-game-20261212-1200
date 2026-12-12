// Canvas renderer: the whole maze readable at a glance, a side map that
// fills as you explore, big timed-and-counted HUD, and glowing exit.
import { FIELD, FONT, LAYOUT, THEME } from './config.js';
import { keyOf } from './maze.js';
import { hash2 } from './random.js';
import { SCREEN_CLEAR, SCREEN_OVER, SCREEN_PAUSE, SCREEN_TITLE } from './world.js';

const P = THEME.palette;
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = P.panel) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 18); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = P.ink, align = 'left', weight = 700) {
  ctx.fillStyle = color; ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
export function mazeGeometry(world) {
  const m = LAYOUT.maze;
  const cell = Math.min(m.w / world.maze.cols, m.h / world.maze.rows);
  return {
    cell,
    x: m.x + (m.w - cell * world.maze.cols) / 2,
    y: m.y + (m.h - cell * world.maze.rows) / 2,
    w: cell * world.maze.cols, h: cell * world.maze.rows,
  };
}

export function draw(ctx, world, now, best) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, P.bg2); grad.addColorStop(1, P.bg);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawSparkles(ctx, now);
  drawHud(ctx, world, best);
  drawMaze(ctx, world, now);
  drawSidePanel(ctx, world, now);
  if (world.messageTimer > 0 && world.screen === 'play') {
    const w = Math.min(760, 40 + world.message.length * 11);
    panel(ctx, 462 - w / 2, 648, w, 42, 'rgba(10,12,28,0.88)');
    text(ctx, world.message, 462, 670, 19, P.accent, 'center', 800);
  }
  if (world.hitTimer > 0) {
    ctx.fillStyle = 'rgba(255,60,80,' + (world.hitTimer * 0.22) + ')';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world, now);
  if (world.screen === SCREEN_CLEAR) drawClear(ctx, world);
  if (world.screen === SCREEN_OVER) drawOver(ctx, world);
  if (world.screen === SCREEN_PAUSE) drawPause(ctx);
}
function drawSparkles(ctx, now) {
  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 7) * FIELD.width, y = hash2(i, 13) * FIELD.height;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(now * 0.7 + i));
    ctx.fillStyle = 'rgba(255,240,190,' + (tw * 0.5) + ')';
    ctx.beginPath(); ctx.arc(x, y, 1.4 + hash2(i, 3) * 1.8, 0, 6.29); ctx.fill();
  }
}
function hudStat(ctx, label, value, x, w, color = P.ink) {
  text(ctx, label, x + w / 2, LAYOUT.hud.y + 16, 12, P.muted, 'center', 800);
  text(ctx, value, x + w / 2, LAYOUT.hud.y + 40, 24, color, 'center', 900);
}
function drawHud(ctx, world, best) {
  panel(ctx, LAYOUT.hud.x, LAYOUT.hud.y, LAYOUT.hud.w, LAYOUT.hud.h);
  text(ctx, THEME.title.toUpperCase(), 42, 43, 25, P.accent, 'left', 900);
  hudStat(ctx, 'LEVEL', String(world.level), 330, 90);
  hudStat(ctx, 'TIME', formatTime(world.time), 425, 130, P.accent2);
  hudStat(ctx, 'STEPS', String(world.steps), 560, 100);
  hudStat(ctx, THEME.shard.toUpperCase(), world.shardsTaken + ' / ' + world.shards.length, 665, 150, P.shard);
  hudStat(ctx, 'MAP FOUND', world.mapPercent + '%', 820, 120, P.accent2);
  hudStat(ctx, 'SCORE', String(world.score), 945, 120, P.accent);
  text(ctx, 'HEARTS', 1135, LAYOUT.hud.y + 16, 12, P.muted, 'center', 800);
  for (let i = 0; i < 3; i++) drawHeart(ctx, 1100 + i * 36, LAYOUT.hud.y + 40, 13,
    i < world.hearts ? P.danger : 'rgba(255,255,255,0.18)');
  if (best > 0) text(ctx, 'BEST ' + best, 1242, 43, 13, P.muted, 'right', 700);
}
function drawHeart(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.5, y - r * 0.2, x, y + r * 0.9);
  ctx.fill();
}
function drawMaze(ctx, world, now) {
  const g = mazeGeometry(world);
  panel(ctx, LAYOUT.maze.x, LAYOUT.maze.y, LAYOUT.maze.w, LAYOUT.maze.h, P.panel2);
  const { cols, rows } = world.maze;
  // Floor: explored ground glows warm, unexplored stays in shadow.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = g.x + x * g.cell, py = g.y + y * g.cell;
    const seen = world.explored.has(keyOf(x, y));
    ctx.fillStyle = seen ? P.explored : ((x + y) % 2 ? P.floor : P.floor2);
    ctx.fillRect(px, py, g.cell + 0.5, g.cell + 0.5);
    const h = hash2(x, y, world.maze.seed);
    if (h > 0.72) {
      ctx.fillStyle = seen ? 'rgba(255,220,150,0.5)' : 'rgba(255,255,255,0.13)';
      ctx.beginPath(); ctx.arc(px + g.cell * (0.25 + h * 0.5), py + g.cell * (0.3 + h * 0.4), 2.2, 0, 6.29); ctx.fill();
    }
  }
  for (const t of world.trail) {
    ctx.fillStyle = 'rgba(255,241,200,0.55)';
    ctx.beginPath();
    ctx.arc(g.x + (t.x + 0.5) * g.cell, g.y + (t.y + 0.5) * g.cell, Math.max(2, g.cell * 0.07), 0, 6.29);
    ctx.fill();
  }
  drawCurrents(ctx, world, g, now);
  drawWalls(ctx, world, g);
  drawGates(ctx, world, g, now);
  drawExit(ctx, world, g, now);
  drawStart(ctx, world, g);
  for (const s of world.stars) if (!s.taken) drawStar(ctx, g, s, now);
  for (const s of world.shards) if (!s.taken) drawShard(ctx, g, s, now);
  for (const s of world.sentries) drawSentry(ctx, g, s, now);
  drawPlayer(ctx, world, g, now);
  if (world.flareTimer > 0) {
    const p = world.player;
    const r = (1.1 - world.flareTimer) * g.cell * 6.5;
    ctx.strokeStyle = 'rgba(255,225,140,' + Math.min(0.9, world.flareTimer) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(g.x + (p.x + 0.5) * g.cell, g.y + (p.y + 0.5) * g.cell, r, 0, 6.29); ctx.stroke();
  }
}
function wallSegment(ctx, x1, y1, x2, y2, width) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = P.wallDark; ctx.lineWidth = width + 4;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = P.wall; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = P.wallHi; ctx.lineWidth = Math.max(2, width * 0.34);
  ctx.beginPath(); ctx.moveTo(x1, y1 - width * 0.16); ctx.lineTo(x2, y2 - width * 0.16); ctx.stroke();
}
function drawWalls(ctx, world, g) {
  const width = Math.max(7, g.cell * 0.24);
  for (const c of world.maze.cells) {
    const x = g.x + c.x * g.cell, y = g.y + c.y * g.cell;
    if (c.walls.n) wallSegment(ctx, x, y, x + g.cell, y, width);
    if (c.walls.w) wallSegment(ctx, x, y, x, y + g.cell, width);
    if (c.y === world.maze.rows - 1 && c.walls.s) wallSegment(ctx, x, y + g.cell, x + g.cell, y + g.cell, width);
    if (c.x === world.maze.cols - 1 && c.walls.e) wallSegment(ctx, x + g.cell, y, x + g.cell, y + g.cell, width);
    // Organic blobs / rivets along the wall tops.
    const h = hash2(c.x, c.y, 99);
    if (h > 0.55 && (c.walls.n || c.walls.w)) {
      ctx.fillStyle = P.wallHi;
      ctx.beginPath();
      ctx.arc(x + g.cell * h, y + (c.walls.n ? 0 : g.cell * 0.5), width * 0.42, 0, 6.29);
      ctx.fill();
    }
  }
}
function drawGates(ctx, world, g, now) {
  for (const gate of world.gates) {
    const closed = world.gateClosed(gate);
    const soon = ((world.time + gate.offset) % 8) > 4.4 && !closed;
    const x1 = g.x + (gate.x1 + 0.5) * g.cell, y1 = g.y + (gate.y1 + 0.5) * g.cell;
    const x2 = g.x + (gate.x2 + 0.5) * g.cell, y2 = g.y + (gate.y2 + 0.5) * g.cell;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2);
    ctx.fillStyle = closed ? P.danger : (soon ? P.accent : 'rgba(255,255,255,0.25)');
    const h = closed ? g.cell * 0.92 : g.cell * 0.3;
    roundRect(ctx, -5, -h / 2, 10, h, 5); ctx.fill();
    ctx.restore();
    if (closed) text(ctx, 'GATE', mx, my - g.cell * 0.55, 10, P.danger, 'center', 900);
  }
}
function drawCurrents(ctx, world, g, now) {
  for (const c of world.currents) {
    const cx = g.x + (c.x + 0.5) * g.cell, cy = g.y + (c.y + 0.5) * g.cell;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(c.dy, c.dx));
    ctx.strokeStyle = 'rgba(160,240,255,0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const shift = Math.sin(now * 3 + c.x) * 3;
    ctx.beginPath(); ctx.moveTo(-g.cell * 0.28 + shift, 0); ctx.lineTo(g.cell * 0.2 + shift, 0); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(g.cell * 0.08 + shift, -g.cell * 0.16);
    ctx.lineTo(g.cell * 0.3 + shift, 0); ctx.lineTo(g.cell * 0.08 + shift, g.cell * 0.16);
    ctx.stroke(); ctx.restore();
  }
}
function drawExit(ctx, world, g, now) {
  const e = world.maze.exit;
  const cx = g.x + (e.x + 0.5) * g.cell, cy = g.y + (e.y + 0.5) * g.cell;
  const open = world.exitOpen;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, g.cell * 1.5);
  glow.addColorStop(0, open ? 'rgba(140,255,205,0.75)' : 'rgba(255,209,102,0.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, g.cell * 1.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = open ? P.exit : '#6b7280';
  roundRect(ctx, cx - g.cell * 0.44, cy - g.cell * 0.5, g.cell * 0.88, g.cell * 1.0, g.cell * 0.36); ctx.fill();
  ctx.fillStyle = open ? '#073b2a' : '#2b2f3a';
  roundRect(ctx, cx - g.cell * 0.32, cy - g.cell * 0.38, g.cell * 0.64, g.cell * 0.88, g.cell * 0.26); ctx.fill();
  text(ctx, open ? 'EXIT OPEN' : 'EXIT', cx, cy + g.cell * 0.08, Math.max(11, g.cell * 0.3),
    open ? P.exit : P.accent, 'center', 900);
  if (!open) text(ctx, world.shardsTaken + '/' + world.shards.length, cx, cy + g.cell * 0.36,
    Math.max(10, g.cell * 0.26), '#fff', 'center', 900);
  const pulse = 1 + Math.sin(now * 3.2) * 0.06;
  ctx.strokeStyle = open ? P.exit : P.accent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, g.cell * 0.52 * pulse, 0, 6.29); ctx.stroke();
}
function drawStart(ctx, world, g) {
  const s = world.maze.start;
  const cx = g.x + (s.x + 0.5) * g.cell, cy = g.y + (s.y + 0.5) * g.cell;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 4, cy + g.cell * 0.32); ctx.lineTo(cx - 4, cy - g.cell * 0.34); ctx.stroke();
  ctx.fillStyle = P.accent2; ctx.beginPath();
  ctx.moveTo(cx - 4, cy - g.cell * 0.34); ctx.lineTo(cx + g.cell * 0.34, cy - g.cell * 0.2);
  ctx.lineTo(cx - 4, cy - g.cell * 0.05); ctx.closePath(); ctx.fill();
}
function drawShard(ctx, g, s, now) {
  const cx = g.x + (s.x + 0.5) * g.cell, cy = g.y + (s.y + 0.5) * g.cell + Math.sin(now * 2.6 + s.x) * 3;
  const r = g.cell * 0.3;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
  glow.addColorStop(0, 'rgba(255,240,170,0.8)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = P.shard; ctx.strokeStyle = '#fff7cc'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(120,80,0,0.55)';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.22, 0, 6.29); ctx.fill();
}
function drawStar(ctx, g, s, now) {
  const cx = g.x + (s.x + 0.5) * g.cell, cy = g.y + (s.y + 0.5) * g.cell;
  ctx.fillStyle = P.accent2; ctx.save(); ctx.translate(cx, cy); ctx.rotate(now * 0.8);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? g.cell * 0.13 : g.cell * 0.3, a = i * Math.PI / 5 - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawSentry(ctx, g, s, now) {
  const cx = g.x + (s.x + 0.5) * g.cell, cy = g.y + (s.y + 0.5) * g.cell;
  const flap = Math.sin(now * 14 + s.phase) * 0.45;
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = s.stun > 0 ? 'rgba(180,180,200,0.75)' : P.sentry;
  for (const side of [-1, 1]) {
    ctx.save(); ctx.rotate(side * (0.65 + flap));
    ctx.beginPath(); ctx.ellipse(side * g.cell * 0.3, 0, g.cell * 0.32, g.cell * 0.16, 0, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#241433';
  ctx.beginPath(); ctx.ellipse(0, 0, g.cell * 0.2, g.cell * 0.3, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = s.stun > 0 ? '#fff' : P.danger;
  ctx.beginPath(); ctx.arc(-g.cell * 0.08, -g.cell * 0.1, 3, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(g.cell * 0.08, -g.cell * 0.1, 3, 0, 6.29); ctx.fill();
  if (s.stun > 0) text(ctx, 'STUNNED', 0, -g.cell * 0.48, 10, '#fff', 'center', 900);
  ctx.restore();
}
function drawPlayer(ctx, world, g, now) {
  const p = world.player;
  const cx = g.x + (p.x + 0.5) * g.cell, cy = g.y + (p.y + 0.5) * g.cell;
  const bob = p.moving ? Math.sin(now * 12) * 2.5 : Math.sin(now * 2.4) * 1.2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, g.cell * 1.9);
  glow.addColorStop(0, 'rgba(255,205,90,0.5)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, g.cell * 1.9, 0, 6.29); ctx.fill();
  if (p.invuln > 0 && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + g.cell * 0.34, g.cell * 0.3, g.cell * 0.1, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = P.hero;
  ctx.beginPath();
  ctx.moveTo(cx, cy - g.cell * 0.42 + bob);
  ctx.quadraticCurveTo(cx + g.cell * 0.36, cy + bob, cx + g.cell * 0.3, cy + g.cell * 0.36 + bob);
  ctx.lineTo(cx - g.cell * 0.3, cy + g.cell * 0.36 + bob);
  ctx.quadraticCurveTo(cx - g.cell * 0.36, cy + bob, cx, cy - g.cell * 0.42 + bob);
  ctx.fill();
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath(); ctx.arc(cx, cy - g.cell * 0.14 + bob, g.cell * 0.19, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#26304d';
  const lookX = p.dirX * 3, lookY = p.dirY * 2;
  ctx.beginPath(); ctx.arc(cx - 4 + lookX, cy - g.cell * 0.15 + bob + lookY, 2.2, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4 + lookX, cy - g.cell * 0.15 + bob + lookY, 2.2, 0, 6.29); ctx.fill();
  // Lantern in hand.
  const lx = cx + g.cell * 0.38, ly = cy + g.cell * 0.12 + bob;
  ctx.strokeStyle = '#5b3a1a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx + g.cell * 0.18, cy + g.cell * 0.05 + bob); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = '#fff3b0'; roundRect(ctx, lx - 6, ly - 8, 12, 16, 4); ctx.fill();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2; roundRect(ctx, lx - 6, ly - 8, 12, 16, 4); ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, 'YOU', cx, cy - g.cell * 0.58, 11, '#fff', 'center', 900);
}
function drawSidePanel(ctx, world, now) {
  const s = LAYOUT.side;
  panel(ctx, s.x, s.y, s.w, s.h);
  text(ctx, 'MAP — FILLS AS YOU GO', s.x + s.w / 2, s.y + 28, 19, P.accent, 'center', 900);
  const mapW = s.w - 44;
  const cell = Math.min(mapW / world.maze.cols, 250 / world.maze.rows);
  const mx = s.x + (s.w - cell * world.maze.cols) / 2, my = s.y + 52;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, mx - 8, my - 8, cell * world.maze.cols + 16, cell * world.maze.rows + 16, 12); ctx.fill();
  for (let y = 0; y < world.maze.rows; y++) for (let x = 0; x < world.maze.cols; x++) {
    const seen = world.explored.has(keyOf(x, y));
    ctx.fillStyle = seen ? P.explored : 'rgba(255,255,255,0.06)';
    ctx.fillRect(mx + x * cell, my + y * cell, cell - 0.5, cell - 0.5);
    if (seen) {
      const c = world.maze.at(x, y);
      ctx.strokeStyle = P.wallHi; ctx.lineWidth = Math.max(1.4, cell * 0.18); ctx.lineCap = 'round';
      ctx.beginPath();
      if (c.walls.n) { ctx.moveTo(mx + x * cell, my + y * cell); ctx.lineTo(mx + (x + 1) * cell, my + y * cell); }
      if (c.walls.w) { ctx.moveTo(mx + x * cell, my + y * cell); ctx.lineTo(mx + x * cell, my + (y + 1) * cell); }
      ctx.stroke();
    }
  }
  const dot = (cx, cy, color, r = 5) => {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(mx + (cx + 0.5) * cell, my + (cy + 0.5) * cell, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  };
  for (const sh of world.shards) if (!sh.taken && world.explored.has(keyOf(sh.x, sh.y))) dot(sh.x, sh.y, P.shard, 4.5);
  if (world.explored.has(keyOf(world.maze.exit.x, world.maze.exit.y)) || world.exitOpen)
    dot(world.maze.exit.x, world.maze.exit.y, P.exit, 6);
  dot(world.player.x, world.player.y, P.hero, 6);
  let y = my + cell * world.maze.rows + 34;
  text(ctx, world.mapPercent + '% explored  ·  par ' + formatTime(world.spec.par),
    s.x + s.w / 2, y, 16, P.accent2, 'center', 800);
  y += 30;
  panel(ctx, s.x + 18, y, s.w - 36, 86, 'rgba(255,255,255,0.06)');
  text(ctx, 'OBJECTIVE', s.x + 34, y + 20, 13, P.muted, 'left', 900);
  text(ctx, world.exitOpen ? 'Reach the glowing EXIT!' :
    'Find ' + (world.shards.length - world.shardsTaken) + ' more ' +
      (world.shards.length - world.shardsTaken === 1 ? THEME.shard.toLowerCase().replace(/s$/, '') : THEME.shard.toLowerCase()),
    s.x + 34, y + 46, 19, P.ink, 'left', 900);
  text(ctx, 'Avoid ' + THEME.sentry.toLowerCase() + ': -1 heart, +5s', s.x + 34, y + 68, 14, P.muted, 'left', 600);
  y += 104;
  text(ctx, THEME.tool.toUpperCase(), s.x + 20, y, 14, P.muted, 'left', 900);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < world.flares ? P.accent : 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.arc(s.x + 190 + i * 26, y, 9, 0, 6.29); ctx.fill();
  }
  y += 28;
  text(ctx, 'SPRINT', s.x + 20, y, 14, P.muted, 'left', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, s.x + 105, y - 8, 205, 16, 8); ctx.fill();
  ctx.fillStyle = P.accent2;
  roundRect(ctx, s.x + 105, y - 8, 205 * world.player.stamina / 100, 16, 8); ctx.fill();
  y += 42;
  const controls = [
    'WASD / arrows — move', 'Click a corridor — route there',
    'SHIFT — sprint    SPACE — flare', 'P pause · R restart · M mute',
  ];
  for (const line of controls) { text(ctx, line, s.x + 20, y, 15, P.muted, 'left', 600); y += 24; }
}
function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(5,8,20,0.55)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, (FIELD.width - w) / 2, (FIELD.height - h) / 2, w, h, 'rgba(16,20,44,0.96)');
  return { x: (FIELD.width - w) / 2, y: (FIELD.height - h) / 2, w, h };
}
function drawTitle(ctx, world, now) {
  const b = overlayPanel(ctx, 760, 470);
  text(ctx, THEME.title.toUpperCase(), FIELD.width / 2, b.y + 72, 54, P.accent, 'center', 900);
  text(ctx, THEME.subtitle, FIELD.width / 2, b.y + 122, 20, P.ink, 'center', 700);
  const lines = [
    'Explore the maze — your map fills in as you go.',
    'Collect every ' + THEME.shard.toLowerCase().replace(/s$/, '') + ' to open the ' + THEME.exit + '.',
    THEME.sentry + ' patrol the corridors: a catch costs a heart + 5s.',
    'Dead-end stars hide bonus score and spare flares.',
    'Beat par time, keep your hearts, map the whole maze.',
  ];
  lines.forEach((line, i) => text(ctx, line, FIELD.width / 2, b.y + 178 + i * 34, 19, P.muted, 'center', 600));
  const pulse = 0.75 + Math.sin(now * 3) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO START', FIELD.width / 2, b.y + 410, 24, P.accent2, 'center', 900);
  ctx.globalAlpha = 1;
}
function drawClear(ctx, world) {
  const b = overlayPanel(ctx, 640, 420);
  text(ctx, 'LEVEL ' + world.level + ' CLEAR!', FIELD.width / 2, b.y + 66, 46, P.exit, 'center', 900);
  const rows = [
    ['Time', formatTime(world.time) + '  (par ' + formatTime(world.spec.par) + ')'],
    ['Steps', String(world.steps)], ['Map explored', world.mapPercent + '%'],
    ['Hearts left', String(world.hearts)], ['Level bonus', '+' + world.clearBonus],
    ['Total score', String(world.score)],
  ];
  rows.forEach((row, i) => {
    text(ctx, row[0], b.x + 110, b.y + 132 + i * 38, 20, P.muted, 'left', 700);
    text(ctx, row[1], b.x + b.w - 110, b.y + 132 + i * 38, 20, P.ink, 'right', 900);
  });
  text(ctx, 'ENTER — next, bigger maze', FIELD.width / 2, b.y + 382, 22, P.accent, 'center', 900);
}
function drawOver(ctx, world) {
  const b = overlayPanel(ctx, 620, 380);
  text(ctx, 'THE LANTERN GOES OUT', FIELD.width / 2, b.y + 70, 40, P.danger, 'center', 900);
  text(ctx, 'You reached level ' + world.level + ' with ' + world.score + ' points.',
    FIELD.width / 2, b.y + 140, 21, P.ink, 'center', 700);
  text(ctx, 'Steps ' + world.totalSteps + ' · map ' + world.mapPercent + '% on the last maze',
    FIELD.width / 2, b.y + 182, 18, P.muted, 'center', 600);
  text(ctx, 'ENTER — try again', FIELD.width / 2, b.y + 300, 24, P.accent, 'center', 900);
}
function drawPause(ctx) {
  const b = overlayPanel(ctx, 420, 220);
  text(ctx, 'PAUSED', FIELD.width / 2, b.y + 80, 42, P.accent, 'center', 900);
  text(ctx, 'P or ESC — resume', FIELD.width / 2, b.y + 150, 20, P.muted, 'center', 700);
}
