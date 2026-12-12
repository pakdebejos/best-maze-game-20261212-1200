// Screenshot scenes (?shot=cover|title|danger|win): real game states staged
// deterministically — a mid-run maze with map half-filled, title, a sentry
// closing in with flare lit, and the level-clear tally.
import { findPath } from './maze.js';
import { SCREEN_CLEAR, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export function stageShot(name, world) {
  world.loadLevel(3, 20261212);
  world.screen = SCREEN_PLAY;
  const route = findPath(world.maze, world.maze.start, world.maze.exit) || [];
  const upto = name === 'win' ? route.length : Math.floor(route.length * 0.52);
  for (let i = 0; i < upto; i++) {
    const c = route[i];
    world.trail.push({ x: c.x, y: c.y });
    world.reveal(c.x, c.y, 2);
  }
  const here = route[Math.max(0, upto - 1)] || world.maze.start;
  world.player.x = here.x; world.player.y = here.y;
  world.player.cellX = here.x; world.player.cellY = here.y;
  world.player.dirX = 1; world.player.dirY = 0;
  world.time = 84.6; world.steps = 147; world.score = 1250; world.hearts = 3;
  // Two of three shards in hand; the last still glitters in a dead end.
  world.shards.forEach((s, i) => { s.taken = i < world.shards.length - 1; });
  if (world.sentries[0]) {
    const near = route[Math.min(route.length - 1, upto + 3)] || world.maze.exit;
    world.sentries[0].x = near.x; world.sentries[0].y = near.y;
    world.sentries[0].cellX = near.x; world.sentries[0].cellY = near.y;
  }
  if (name === 'title') { world.screen = SCREEN_TITLE; world.time = 0; world.steps = 0; }
  if (name === 'danger') {
    world.flareTimer = 0.85; world.flares = 2;
    world.reveal(here.x, here.y, 6);
    if (world.sentries[0]) world.sentries[0].stun = 2.4;
    world.say('Flare lit — sentry stunned, map revealed!');
    world.messageTimer = 3;
  }
  if (name === 'win') {
    world.shards.forEach((s) => { s.taken = true; });
    world.player.x = world.maze.exit.x; world.player.y = world.maze.exit.y;
    world.player.cellX = world.maze.exit.x; world.player.cellY = world.maze.exit.y;
    world.clearBonus = 500 + 54 + world.mapPercent * 2 + 300;
    world.score = 1250 + world.clearBonus;
    world.screen = SCREEN_CLEAR;
  }
  return world;
}
