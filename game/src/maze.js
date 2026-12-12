// Maze generation and pathfinding: recursive backtracker, braided loops,
// dead-end treasure placement, and breadth-first routes for clicks and sentries.
import { makeRandom, shuffle } from './random.js';

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'E', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'S', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'W', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];
export const keyOf = (x, y) => x + ',' + y;

export function generateMaze(cols, rows, seed) {
  const rand = makeRandom(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rand() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braid: knock through some walls so loops reward route choices and escapes.
  for (const cell of cells) {
    if (rand() < 0.13) {
      const d = DIRS[Math.floor(rand() * 4)];
      const next = at(cell.x + d.dx, cell.y + d.dy);
      if (next) { cell.walls[d.wall] = false; next.walls[d.opposite] = false; }
    }
  }
  const start = { x: 0, y: rows - 1 };
  const exit = { x: cols - 1, y: 0 };
  const dist = distances(cells, cols, rows, start);
  const deadEnds = cells.filter((c) => Object.values(c.walls).filter(Boolean).length === 3)
    .sort((a, b) => (dist.get(keyOf(b.x, b.y)) || 0) - (dist.get(keyOf(a.x, a.y)) || 0));
  return { cols, rows, cells, at, start, exit, deadEnds, rand, seed };
}

export function openNeighbours(maze, x, y, blockedEdges = null) {
  const cell = maze.at(x, y);
  if (!cell) return [];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (!maze.at(nx, ny)) continue;
    if (blockedEdges && blockedEdges.has(edgeKey(x, y, nx, ny))) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}
export const edgeKey = (x1, y1, x2, y2) =>
  (x1 < x2 || (x1 === x2 && y1 < y2)) ? `${x1},${y1}-${x2},${y2}` : `${x2},${y2}-${x1},${y1}`;

export function findPath(maze, from, to, blockedEdges = null) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of openNeighbours(maze, cur.x, cur.y, blockedEdges)) {
      const k = keyOf(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === to.x && n.y === to.y) {
        const path = [];
        let node = { x: n.x, y: n.y };
        while (node && !(node.x === from.x && node.y === from.y)) {
          path.unshift(node);
          node = prev.get(keyOf(node.x, node.y));
        }
        return path;
      }
      queue.push({ x: n.x, y: n.y });
    }
  }
  return null;
}
export function distances(mazeOrCells, cols, rows, from) {
  const maze = Array.isArray(mazeOrCells)
    ? { cells: mazeOrCells, cols, rows, at: (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : mazeOrCells[y * cols + x] }
    : mazeOrCells;
  const dist = new Map([[keyOf(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const k = keyOf(n.x, n.y);
      if (!dist.has(k)) { dist.set(k, dist.get(keyOf(cur.x, cur.y)) + 1); queue.push(n); }
    }
  }
  return dist;
}
export function spreadPicks(candidates, count, minGap) {
  const picks = [];
  for (const c of candidates) {
    if (picks.length >= count) break;
    if (picks.every((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) >= minGap)) picks.push(c);
  }
  for (const c of candidates) {
    if (picks.length >= count) break;
    if (!picks.includes(c)) picks.push(c);
  }
  return picks;
}
export { shuffle };
