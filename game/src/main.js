// Boot, fixed-step loop, screen flow and best-score keeping.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { Sound } from './sound.js';
import { stageShot } from './shots.js';
import { EV_CLEAR, EV_FLARE, EV_HIT, EV_OVER, EV_SHARD, EV_STAR, EV_STEP,
  SCREEN_CLEAR, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261212);
const world = new World(seed);
const sound = new Sound();
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY) || 0); } catch { best = 0; }
const shot = params.get('shot');
if (shot) stageShot(shot, world);

function saveBest() {
  if (world.score > best) {
    best = world.score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* private mode */ }
  }
}
function onKey(k) {
  sound.ensure();
  if (k === 'm') { sound.muted = !sound.muted; return; }
  if (world.screen === SCREEN_TITLE && (k === 'enter' || k === ' ')) world.startRun();
  else if (world.screen === SCREEN_CLEAR && k === 'enter') world.nextLevel();
  else if (world.screen === SCREEN_OVER && k === 'enter') world.startRun();
  else if (k === 'p' || k === 'escape') {
    if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSE;
    else if (world.screen === SCREEN_PAUSE) world.screen = SCREEN_PLAY;
  } else if (k === 'r' && world.screen !== SCREEN_TITLE) world.startRun();
}
const input = new Input(canvas, world, {
  onKey,
  onPointer: () => {
    sound.ensure();
    if (world.screen === SCREEN_TITLE) world.startRun();
    else if (world.screen === SCREEN_CLEAR) world.nextLevel();
  },
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now(), acc = 0, frame = 0;
window.__frameCount = 0;
window.__stageFinal = () => { render(performance.now() / 1000); };
function render(now) {
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
  draw(ctx, world, now, best);
}
function loop(nowMs) {
  requestAnimationFrame(loop);
  const now = nowMs / 1000;
  let dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    acc += dt;
    while (acc >= STEP) {
      const events = world.step(STEP, input.read());
      if (events & EV_STEP) sound.step();
      if (events & EV_SHARD) sound.shard();
      if (events & EV_STAR) sound.star();
      if (events & EV_FLARE) sound.flare();
      if (events & EV_HIT) sound.hit();
      if (events & EV_CLEAR) { sound.clear(); saveBest(); }
      if (events & EV_OVER) { sound.over(); saveBest(); }
      acc -= STEP;
    }
    status.textContent = 'Level ' + world.level + ', time ' + world.time.toFixed(0) +
      ' seconds, shards ' + world.shardsTaken + ' of ' + world.shards.length +
      ', map ' + world.mapPercent + ' percent explored.';
  }
  frame++;
  window.__frameCount = frame;
  render(now);
}
requestAnimationFrame(loop);
