// Game rules: timed, counted runs through growing mazes. Collect every shard
// to open the exit; sentries cost hearts and seconds; flare reveals the map.
import { LEVELS, PLAYER, THEME } from './config.js';
import { generateMaze, findPath, openNeighbours, edgeKey, keyOf, spreadPicks } from './maze.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSE = 'pause';
export const EV_SHARD = 1, EV_STAR = 2, EV_HIT = 4, EV_CLEAR = 8, EV_OVER = 16, EV_FLARE = 32, EV_STEP = 64;

export class World {
  constructor(seed = 1) { this.seed = seed; this.reset(); }
  reset() {
    this.screen = SCREEN_TITLE;
    this.level = 1; this.score = 0; this.totalTime = 0; this.totalSteps = 0;
    this.loadLevel(1, this.seed);
  }
  loadLevel(level, seed = this.seed + level * 7919) {
    this.level = level;
    const spec = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
    const extra = Math.max(0, level - LEVELS.length);
    this.spec = { ...spec, cols: spec.cols + extra * 2, rows: spec.rows + extra, sentries: spec.sentries + extra };
    this.maze = generateMaze(this.spec.cols, this.spec.rows, seed);
    const rand = makeRandom(seed ^ 0x9e3779b9);
    const far = this.maze.deadEnds.filter((c) =>
      !(c.x === this.maze.start.x && c.y === this.maze.start.y) &&
      !(c.x === this.maze.exit.x && c.y === this.maze.exit.y));
    this.shards = spreadPicks(far, this.spec.shards, 6)
      .map((c) => ({ x: c.x, y: c.y, taken: false }));
    const shardKeys = new Set(this.shards.map((s) => keyOf(s.x, s.y)));
    this.stars = spreadPicks(far.filter((c) => !shardKeys.has(keyOf(c.x, c.y))), 3, 5)
      .map((c) => ({ x: c.x, y: c.y, taken: false }));
    this.player = {
      x: this.maze.start.x, y: this.maze.start.y, cellX: this.maze.start.x, cellY: this.maze.start.y,
      dirX: 1, dirY: 0, path: [], moving: false, stamina: PLAYER.staminaMax, invuln: 0,
    };
    this.checkpoint = { ...this.maze.start };
    this.hearts = 3; this.time = 0; this.steps = 0; this.flares = 3;
    this.flareTimer = 0; this.hitTimer = 0; this.message = '';
    this.messageTimer = 0; this.clearBonus = 0; this.explored = new Set();
    this.trail = [];
    this.reveal(this.player.cellX, this.player.cellY, 2);
    // Sentries patrol between far corners of the maze.
    const corners = [
      { x: this.maze.cols - 1, y: this.maze.rows - 1 }, { x: 0, y: 0 },
      { x: this.maze.cols - 1, y: Math.floor(this.maze.rows / 2) },
      { x: Math.floor(this.maze.cols / 2), y: 0 },
      { x: Math.floor(this.maze.cols / 2), y: this.maze.rows - 1 },
      { x: 0, y: Math.floor(this.maze.rows / 2) },
    ];
    this.sentries = [];
    for (let i = 0; i < this.spec.sentries; i++) {
      const home = corners[i % corners.length];
      this.sentries.push({
        x: home.x, y: home.y, cellX: home.x, cellY: home.y, path: [], wait: rand() * 1.5,
        speed: 1.55 + level * 0.09 + rand() * 0.25, stun: 0, phase: rand() * 6.28, home,
      });
    }
    // Variant mechanics: timed gates that breathe shut, or currents that push.
    this.gates = [];
    this.currents = [];
    if (THEME.mechanic === 'gates') {
      const edges = [];
      for (const c of this.maze.cells) for (const n of openNeighbours(this.maze, c.x, c.y))
        if (c.x < n.x || (c.x === n.x && c.y < n.y)) edges.push({ x1: c.x, y1: c.y, x2: n.x, y2: n.y });
      for (let i = 0; i < Math.min(6, edges.length); i++) {
        const e = edges[Math.floor(rand() * edges.length)];
        if (!this.gates.some((g) => edgeKey(g.x1, g.y1, g.x2, g.y2) === edgeKey(e.x1, e.y1, e.x2, e.y2)))
          this.gates.push({ ...e, offset: rand() * 8 });
      }
    }
    if (THEME.mechanic === 'currents') {
      for (let i = 0; i < 10; i++) {
        const c = this.maze.cells[Math.floor(rand() * this.maze.cells.length)];
        const open = openNeighbours(this.maze, c.x, c.y);
        if (open.length && !this.currents.some((u) => u.x === c.x && u.y === c.y)) {
          const d = open[Math.floor(rand() * open.length)].dir;
          this.currents.push({ x: c.x, y: c.y, dx: d.dx, dy: d.dy });
        }
      }
    }
  }
  get shardsTaken() { return this.shards.filter((s) => s.taken).length; }
  get exitOpen() { return this.shardsTaken >= this.shards.length; }
  get mapPercent() { return Math.round(100 * this.explored.size / (this.maze.cols * this.maze.rows)); }
  gateClosed(gate, time = this.time) { return ((time + gate.offset) % 8) > 5.2; }
  blockedEdges() {
    if (!this.gates.length) return null;
    const set = new Set();
    for (const g of this.gates) if (this.gateClosed(g)) set.add(edgeKey(g.x1, g.y1, g.x2, g.y2));
    return set.size ? set : null;
  }
  reveal(cx, cy, radius) {
    for (let y = cy - radius; y <= cy + radius; y++)
      for (let x = cx - radius; x <= cx + radius; x++)
        if (this.maze.at(x, y) && Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1)
          this.explored.add(keyOf(x, y));
  }
  startRun() { this.score = 0; this.totalTime = 0; this.totalSteps = 0; this.loadLevel(1); this.screen = SCREEN_PLAY; }
  nextLevel() { this.loadLevel(this.level + 1); this.screen = SCREEN_PLAY; }
  setClickTarget(cell) {
    if (this.screen !== SCREEN_PLAY || !cell || !this.maze.at(cell.x, cell.y)) return;
    const from = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
    const path = findPath(this.maze, from, cell, this.blockedEdges());
    if (path) this.player.path = path;
  }
  useFlare() {
    if (this.screen !== SCREEN_PLAY || this.flares <= 0) return 0;
    this.flares--; this.flareTimer = 1.1;
    this.reveal(this.player.cellX, this.player.cellY, 6);
    for (const s of this.sentries) {
      const d = Math.abs(s.x - this.player.x) + Math.abs(s.y - this.player.y);
      if (d < 7) s.stun = Math.max(s.stun, 3);
    }
    this.say(THEME.tool + ' — map revealed, sentries stunned');
    return EV_FLARE;
  }
  say(text) { this.message = text; this.messageTimer = 3.2; }
  step(dt, input) {
    let events = 0;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.flareTimer > 0) this.flareTimer -= dt;
    if (this.hitTimer > 0) this.hitTimer -= dt;
    if (this.screen !== SCREEN_PLAY) return events;
    this.time += dt;
    if (input.flare) events |= this.useFlare();
    const p = this.player;
    if (p.invuln > 0) p.invuln -= dt;
    // Movement: glide cell to cell; held keys steer, clicks queue a route.
    const atCentre = Math.abs(p.x - Math.round(p.x)) < 0.001 && Math.abs(p.y - Math.round(p.y)) < 0.001;
    if (atCentre) {
      p.cellX = Math.round(p.x); p.cellY = Math.round(p.y);
      let want = null;
      if (input.dx || input.dy) {
        p.path = [];
        want = { x: p.cellX + input.dx, y: p.cellY + input.dy };
        const open = openNeighbours(this.maze, p.cellX, p.cellY, this.blockedEdges());
        if (!open.some((n) => n.x === want.x && n.y === want.y)) want = null;
      } else if (p.path.length) {
        want = p.path[0];
        const open = openNeighbours(this.maze, p.cellX, p.cellY, this.blockedEdges());
        if (!open.some((n) => n.x === want.x && n.y === want.y)) { p.path = []; want = null; }
        else p.path.shift();
      }
      if (!want) {
        const cur = this.currents.find((u) => u.x === p.cellX && u.y === p.cellY);
        if (cur) {
          const open = openNeighbours(this.maze, p.cellX, p.cellY, this.blockedEdges());
          if (open.some((n) => n.x === p.cellX + cur.dx && n.y === p.cellY + cur.dy))
            want = { x: p.cellX + cur.dx, y: p.cellY + cur.dy };
        }
      }
      p.target = want;
      if (want) { p.dirX = want.x - p.cellX; p.dirY = want.y - p.cellY; }
    }
    const sprinting = input.sprint && p.stamina > 1 && p.target;
    p.stamina = Math.max(0, Math.min(PLAYER.staminaMax,
      p.stamina + (sprinting ? -34 : 22) * dt));
    if (p.target) {
      const speed = sprinting ? PLAYER.sprint : PLAYER.speed;
      const dx = p.target.x - p.x, dy = p.target.y - p.y;
      const dist = Math.hypot(dx, dy), move = speed * dt;
      p.moving = true;
      if (move >= dist) {
        p.x = p.target.x; p.y = p.target.y; p.target = null;
        p.cellX = Math.round(p.x); p.cellY = Math.round(p.y);
        this.steps++; this.totalSteps++; events |= EV_STEP;
        this.trail.push({ x: p.cellX, y: p.cellY });
        if (this.trail.length > 220) this.trail.shift();
        this.reveal(p.cellX, p.cellY, 2);
        events |= this.onEnterCell();
      } else { p.x += dx / dist * move; p.y += dy / dist * move; }
    } else p.moving = false;
    events |= this.stepSentries(dt);
    return events;
  }
  onEnterCell() {
    let events = 0;
    const p = this.player;
    for (const s of this.shards) if (!s.taken && s.x === p.cellX && s.y === p.cellY) {
      s.taken = true; this.score += 250; this.checkpoint = { x: p.cellX, y: p.cellY };
      events |= EV_SHARD;
      this.say(this.exitOpen ? 'Every shard found — the ' + THEME.exit + ' is OPEN!'
        : THEME.shard + ' ' + this.shardsTaken + ' of ' + this.shards.length);
    }
    for (const s of this.stars) if (!s.taken && s.x === p.cellX && s.y === p.cellY) {
      s.taken = true; this.score += 100; this.flares = Math.min(5, this.flares + 1);
      events |= EV_STAR; this.say('Dead-end star: +100 and a spare flare');
    }
    if (p.cellX === this.maze.exit.x && p.cellY === this.maze.exit.y) {
      if (this.exitOpen) {
        const timeBonus = Math.max(0, Math.round((this.spec.par - this.time) * 10));
        const mapBonus = this.mapPercent * 2;
        this.clearBonus = 500 + timeBonus + mapBonus + this.hearts * 100;
        this.score += this.clearBonus;
        this.totalTime += this.time;
        this.screen = SCREEN_CLEAR;
        events |= EV_CLEAR;
      } else this.say('Locked: find all ' + this.shards.length + ' ' + THEME.shard.toLowerCase() + ' first');
    }
    return events;
  }
  stepSentries(dt) {
    let events = 0;
    for (const s of this.sentries) {
      if (s.stun > 0) { s.stun -= dt; continue; }
      if (s.wait > 0) { s.wait -= dt; continue; }
      const atCentre = Math.abs(s.x - Math.round(s.x)) < 0.001 && Math.abs(s.y - Math.round(s.y)) < 0.001;
      if (atCentre) {
        s.cellX = Math.round(s.x); s.cellY = Math.round(s.y);
        if (!s.path.length) {
          const rand = makeRandom((this.seed + s.cellX * 131 + s.cellY * 17 + Math.floor(this.time * 3)) >>> 0);
          const targets = [
            { x: 0, y: 0 }, { x: this.maze.cols - 1, y: this.maze.rows - 1 },
            { x: this.maze.exit.x, y: this.maze.exit.y }, s.home,
            this.shards.find((sh) => !sh.taken) || this.maze.start,
          ];
          const t = targets[Math.floor(rand() * targets.length)];
          s.path = findPath(this.maze, { x: s.cellX, y: s.cellY }, t, this.blockedEdges()) || [];
          if (!s.path.length) s.wait = 0.8;
        }
        s.target = s.path.shift() || null;
      }
      if (s.target) {
        const dx = s.target.x - s.x, dy = s.target.y - s.y;
        const dist = Math.hypot(dx, dy), move = s.speed * dt;
        if (move >= dist) { s.x = s.target.x; s.y = s.target.y; s.target = null; }
        else { s.x += dx / dist * move; s.y += dy / dist * move; }
      }
      const p = this.player;
      if (p.invuln <= 0 && Math.hypot(s.x - p.x, s.y - p.y) < 0.46) {
        this.hearts--; this.time += 5; this.hitTimer = 0.7; p.invuln = 2.2;
        events |= EV_HIT;
        if (this.hearts <= 0) { this.screen = SCREEN_OVER; events |= EV_OVER; }
        else {
          p.x = this.checkpoint.x; p.y = this.checkpoint.y;
          p.cellX = this.checkpoint.x; p.cellY = this.checkpoint.y;
          p.path = []; p.target = null;
          this.say(THEME.sentry + ' caught you: -1 heart, +5 seconds');
        }
      }
    }
    return events;
  }
}
