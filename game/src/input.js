// Keyboard and mouse: arrows/WASD steer, click sets a route, Space flares.
import { LAYOUT } from './config.js';

export class Input {
  constructor(canvas, world, hooks) {
    this.keys = new Set();
    this.flareQueued = false;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === ' ' && !e.repeat) this.flareQueued = true;
      this.keys.add(k);
      hooks.onKey(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 1280, rect.height / 720);
      const ox = (rect.width - 1280 * scale) / 2, oy = (rect.height - 720 * scale) / 2;
      const lx = (e.clientX - rect.left - ox) / scale;
      const ly = (e.clientY - rect.top - oy) / scale;
      const m = LAYOUT.maze;
      const cell = Math.min(m.w / world.maze.cols, m.h / world.maze.rows);
      const mx = m.x + (m.w - cell * world.maze.cols) / 2;
      const my = m.y + (m.h - cell * world.maze.rows) / 2;
      const cx = Math.floor((lx - mx) / cell), cy = Math.floor((ly - my) / cell);
      if (cx >= 0 && cy >= 0 && cx < world.maze.cols && cy < world.maze.rows)
        world.setClickTarget({ x: cx, y: cy });
      hooks.onPointer();
    });
  }
  read() {
    const k = this.keys;
    let dx = 0, dy = 0;
    if (k.has('arrowleft') || k.has('a')) dx = -1;
    else if (k.has('arrowright') || k.has('d')) dx = 1;
    else if (k.has('arrowup') || k.has('w')) dy = -1;
    else if (k.has('arrowdown') || k.has('s')) dy = 1;
    const flare = this.flareQueued;
    this.flareQueued = false;
    return { dx, dy, sprint: k.has('shift'), flare };
  }
}
