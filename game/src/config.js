// Theme, tuning and layout for Coral Labyrinth. One fixed 1280x720 logical stage;
// the renderer scales it to the window, so rules never depend on screen size.
export const THEME = {
  "title": "Coral Labyrinth",
  "subtitle": "Ride the currents, gather pearls, dodge the eels",
  "hero": "Reef diver",
  "shard": "Tide pearls",
  "sentry": "Glass eels",
  "tool": "Bubble flare",
  "exit": "Pearl arch",
  "mechanic": "currents",
  "wallStyle": "coral",
  "palette": {
    "bg": "#04202e",
    "bg2": "#07384a",
    "panel": "#062b3a",
    "panel2": "#0a3d52",
    "floor": "#0d4a5e",
    "floor2": "#11566b",
    "explored": "#17677c",
    "wall": "#e76f51",
    "wallHi": "#f4a261",
    "wallDark": "#9c3d24",
    "path": "#fefae0",
    "ink": "#f1faee",
    "muted": "#a8dadc",
    "accent": "#ffd166",
    "accent2": "#90e0a8",
    "danger": "#ff6b81",
    "shard": "#ffffff",
    "exit": "#caffbf",
    "hero": "#ffd60a",
    "sentry": "#64dfdf"
  }
};
export const FIELD = { width: 1280, height: 720 };
export const LAYOUT = {
  hud: { x: 20, y: 14, w: 1240, h: 58 },
  maze: { x: 20, y: 84, w: 884, h: 616 },
  side: { x: 920, y: 84, w: 340, h: 616 },
};
export const STEP = 1 / 60;
export const PLAYER = { speed: 4.35, sprint: 6.4, staminaMax: 100 };
export const LEVELS = [
  { cols: 15, rows: 11, shards: 1, sentries: 1, par: 55 },
  { cols: 17, rows: 11, shards: 2, sentries: 1, par: 70 },
  { cols: 19, rows: 13, shards: 3, sentries: 2, par: 90 },
  { cols: 21, rows: 13, shards: 3, sentries: 3, par: 105 },
  { cols: 23, rows: 15, shards: 3, sentries: 3, par: 120 },
  { cols: 25, rows: 15, shards: 4, sentries: 4, par: 140 },
  { cols: 27, rows: 17, shards: 4, sentries: 5, par: 160 },
  { cols: 29, rows: 17, shards: 4, sentries: 6, par: 180 },
];
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'Coral Labyrinth'.toLowerCase().replace(/[^a-z]+/g, '-') + '.best';
