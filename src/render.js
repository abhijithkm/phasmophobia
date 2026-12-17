import { TILE, COLS, ROWS, ELECTRONICS_RANGE, FLASH_CONE, TUNING, spotRevealed } from './game.js';
import { machineOn } from './levels/rules.js';

// Hollow House palette. One meaning per colour:
// plum = background, violet = entity, lime = player, mint = evidence, apricot = warnings.
const COL = {
  bg: '#1a0f24',
  floor: '#34224c',
  floorAlt: '#2e1d43',
  wall: '#6a5690',
  wallEdge: '#d2c3f2',
  door: '#8a789e',       // doorway marker (neutral; apricot is reserved for warnings)
  furniture: '#7e5fa8',
  furnitureEdge: '#dccdf7',
  hide: '#2c4a3f',
  hideEdge: '#8fe3c4',   // mint: hiding place is shown as a safe spot
  rug: 'rgba(160,120,200,0.12)',
  rugEdge: 'rgba(190,150,230,0.2)',
  label: 'rgba(255,255,255,0.97)',
  you: '#c6f56b',        // lime: player
  ghost: '#a98bff',      // violet: entity
  mint: '#8fe3c4',       // mint: evidence
  apricot: '#f4b27a',    // apricot: warnings
};

// True if light can't pass through this tile (wall or tall furniture).
function blocksLight(game, x, y) {
  const c = Math.floor(x / TILE);
  const r = Math.floor(y / TILE);
  const row = game.grid[r];
  if (!row) return true;
  const t = row[c];
  return t === '#' || t === 'T' || !!(game.shut && game.shut[`${c},${r}`]);
}

// Polygon of the beam, shortened where walls block the rays.
function beamPolygon(game, p, half, R) {
  const rays = 40;
  const pts = [[p.x, p.y]];
  for (let i = 0; i <= rays; i++) {
    const a = p.facing - half + (2 * half * i) / rays;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let d = 0;
    while (d < R) {
      if (blocksLight(game, p.x + dx * (d + 3), p.y + dy * (d + 3))) break;
      d += 3;
    }
    pts.push([p.x + dx * d, p.y + dy * d]);
  }
  return pts;
}

function tracePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// Cuts the darkness away. Several slightly narrower layers give a soft, feathered edge.
function cutBeam(ctx, game, p, R) {
  const layers = [
    [1.0, 0.5],
    [0.82, 0.45],
    [0.62, 0.4],
    [0.4, 0.35],
  ];
  for (const [scale, alpha] of layers) {
    const pts = beamPolygon(game, p, FLASH_CONE * scale, R);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
    g.addColorStop(0, `rgba(0,0,0,${alpha})`);
    g.addColorStop(0.3, `rgba(0,0,0,${alpha * 0.92})`);
    g.addColorStop(0.7, `rgba(0,0,0,${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    tracePath(ctx, pts);
    ctx.fill();
  }
}

// Lime tint inside the flashlight beam (the player's colour).
function tintBeam(ctx, game, p, R) {
  const pts = beamPolygon(game, p, FLASH_CONE, R);
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
  g.addColorStop(0, 'rgba(198,245,107,0.18)');
  g.addColorStop(0.5, 'rgba(198,245,107,0.08)');
  g.addColorStop(1, 'rgba(198,245,107,0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = g;
  tracePath(ctx, pts);
  ctx.fill();
}

// Small label box used for "YOU" and "GHOST · HUNTING".
function tag(ctx, text, x, y, color) {
  ctx.font = '600 14px ui-monospace, Menlo, Consolas, monospace';
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = 'rgba(26,15,36,0.9)';
  ctx.fillRect(x - w / 2, y - 9, w, 18);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - w / 2 + 0.5, y - 8.5, w - 1, 17);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawGhost(ctx, x, y, t) {
  const bob = Math.sin(t * 6) * 1.5;
  ctx.save();
  // ring
  ctx.strokeStyle = 'rgba(169,139,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y + bob, 17, 0, Math.PI * 2);
  ctx.stroke();
  // body
  ctx.fillStyle = COL.ghost;
  ctx.beginPath();
  ctx.arc(x, y + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  // tail
  ctx.strokeStyle = 'rgba(169,139,255,0.8)';
  ctx.beginPath();
  ctx.moveTo(x, y + 17 + bob);
  ctx.lineTo(x, y + 24 + bob);
  ctx.stroke();
  ctx.restore();
}


// Each furniture type has its own simple shape. Coordinates are in tiles, converted to pixels here.
function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function drawFurniture(ctx, f) {
  const x = f.x * TILE + 3;
  const y = f.y * TILE + 3;
  const w = f.w * TILE - 6;
  const h = f.h * TILE - 6;
  const body = f.tall ? COL.furniture : '#523a71';
  const edge = COL.furnitureEdge;
  ctx.save();
  ctx.fillStyle = body;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  const box = (r = 6) => { roundRectPath(ctx, x, y, w, h, r); ctx.fill(); ctx.stroke(); };
  switch (f.type) {
    case 'longClock': {
      box(8);
      ctx.fillStyle = '#1e1430';
      roundRectPath(ctx, x + 5, y + 5, w - 10, h - 10, 6); ctx.fill();
      ctx.strokeStyle = COL.mint;
      ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.35, Math.min(w, h) * 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w / 2, y + h * 0.35); ctx.lineTo(x + w / 2, y + h * 0.22); ctx.moveTo(x + w / 2, y + h * 0.35); ctx.lineTo(x + w * 0.68, y + h * 0.38); ctx.stroke();
      break;
    }
    case 'bench':
    case 'pew': {
      box(5);
      ctx.beginPath(); ctx.moveTo(x + 6, y + h * 0.35); ctx.lineTo(x + w - 6, y + h * 0.35); ctx.stroke();
      if (f.type === 'pew') { ctx.fillStyle = edge; ctx.fillRect(x + 4, y + h - 4, 3, 4); ctx.fillRect(x + w - 7, y + h - 4, 3, 4); }
      break;
    }
    case 'sofa': {
      box(10);
      ctx.beginPath(); ctx.moveTo(x + 6, y + h * 0.45); ctx.lineTo(x + w - 6, y + h * 0.45); ctx.stroke();
      ctx.fillStyle = edge; ctx.fillRect(x + 2, y + 4, 4, h - 8); ctx.fillRect(x + w - 6, y + 4, 4, h - 8);
      break;
    }
    case 'stove': {
      box(4);
      ctx.fillStyle = '#1e1430';
      ctx.beginPath(); ctx.arc(x + w * 0.3, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w * 0.7, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'piano': {
      box(6);
      ctx.strokeStyle = 'rgba(239,233,247,0.35)';
      for (let i = 1; i < 10; i++) { const kx = x + (w * i) / 10; ctx.beginPath(); ctx.moveTo(kx, y + h * 0.45); ctx.lineTo(kx, y + h - 3); ctx.stroke(); }
      ctx.fillStyle = COL.mint; ctx.fillRect(x + w * 0.3, y + 3, w * 0.4, 4);
      break;
    }
    case 'harp': {
      ctx.beginPath(); ctx.moveTo(x + 4, y + h - 4); ctx.quadraticCurveTo(x + w + 4, y + h / 2, x + w * 0.5, y + 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 4, y + h - 4); ctx.lineTo(x + w * 0.5, y + 4); ctx.stroke();
      break;
    }
    case 'stairBlock': {
      box(3);
      ctx.beginPath();
      for (let i = 1; i < 3; i++) { const sx = x + (w * i) / 3; ctx.moveTo(sx, y + 2); ctx.lineTo(sx, y + h - 2); }
      ctx.stroke();
      break;
    }
    case 'linenRack': {
      box(3);
      ctx.strokeStyle = 'rgba(239,233,247,0.5)';
      for (let i = 0; i < 3; i++) { const cx = x + w * (0.2 + i * 0.3); ctx.beginPath(); ctx.moveTo(cx, y + 3); ctx.lineTo(cx, y + h * 0.6); ctx.stroke(); }
      break;
    }
    case 'altar': {
      box(4);
      ctx.strokeStyle = COL.mint;
      ctx.beginPath(); ctx.moveTo(x + w / 2, y + 8); ctx.lineTo(x + w / 2, y + h * 0.3); ctx.moveTo(x + w * 0.3, y + h * 0.15); ctx.lineTo(x + w * 0.7, y + h * 0.15); ctx.stroke();
      break;
    }
    case 'cellarHatch': {
      box(4);
      ctx.strokeStyle = 'rgba(239,233,247,0.4)';
      ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + w - 6, y + h - 6); ctx.moveTo(x + w - 6, y + 6); ctx.lineTo(x + 6, y + h - 6); ctx.stroke();
      break;
    }
    default:
      box(4);
  }
  ctx.restore();
}

// Static map layers (floors, rugs, walls, furniture, hiding places) never change during a game.
// They are drawn once into an offscreen canvas and reused every frame.
// Floor style per room. Warm wood for the Clock Hall, cold stone for the Chapel and Cellar Door.
// Newer floor types reuse the existing patterns: boards look like wood, carpet like dots, and so on.
const FLOOR_ALIAS = { boards: 'wood', carpet: 'dots', tile: 'checker', lino: 'lattice', concrete: 'stone' };

function drawFloorPattern(ctx, style, x, y) {
  ctx.save();
  if (style === 'wood') {
    // Planks 8 px tall; each row has its joint at a different place.
    for (let py = 0; py < TILE; py += 8) {
      const plank = Math.floor((y + py) / 8);
      ctx.fillStyle = plank % 2 ? 'rgba(255,190,120,0.035)' : 'rgba(0,0,0,0.10)';
      ctx.fillRect(x, y + py, TILE, 8);
      ctx.fillStyle = 'rgba(20,10,4,0.45)';
      ctx.fillRect(x, y + py + 7, TILE, 1);
      ctx.fillRect(x + ((plank * 11) % TILE), y + py, 1, 7);
    }
  } else if (style === 'stone') {
    // Flagstones 16 px with cool grout lines and a few specks.
    ctx.fillStyle = 'rgba(170,190,230,0.06)';
    ctx.fillRect(x + 3, y + 3, 6, 4);
    ctx.fillRect(x + 19, y + 19, 5, 3);
    ctx.fillStyle = 'rgba(10,12,28,0.45)';
    ctx.fillRect(x, y, TILE, 1);
    ctx.fillRect(x, y + 16, TILE, 1);
    ctx.fillRect(x, y, 1, TILE);
    ctx.fillRect(x + 16, y, 1, TILE);
  } else if (style === 'lattice') {
    ctx.strokeStyle = 'rgba(190,150,230,0.09)';
    ctx.beginPath();
    ctx.moveTo(x, y + TILE); ctx.lineTo(x + TILE, y);
    ctx.moveTo(x, y); ctx.lineTo(x + TILE, y + TILE);
    ctx.stroke();
  } else if (style === 'checker') {
    ctx.fillStyle = 'rgba(190,150,230,0.07)';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillRect(x + 16, y + 16, 16, 16);
  } else if (style === 'hatch') {
    ctx.strokeStyle = 'rgba(190,150,230,0.08)';
    ctx.beginPath();
    for (let k = -TILE; k <= TILE; k += 8) {
      ctx.moveTo(x + k, y + TILE); ctx.lineTo(x + k + TILE, y);
    }
    ctx.stroke();
  } else if (style === 'dots') {
    ctx.fillStyle = 'rgba(190,150,230,0.12)';
    for (let py = 4; py < TILE; py += 8) for (let px = 4; px < TILE; px += 8) ctx.fillRect(x + px, y + py, 1.5, 1.5);
  }
  ctx.restore();
}

// Hiding place objects. Each fits one 32 px tile. Mint trim marks a safe spot.
function drawHideObject(ctx, type, x, y) {
  ctx.save();
  if (type === 'coatAlcove') {
    ctx.fillStyle = '#1e1430';
    ctx.fillRect(x + 4, y + 3, 24, 27);
    ctx.strokeStyle = '#c9b8e8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 8, y + 7); ctx.lineTo(x + 24, y + 7); ctx.stroke();
    ctx.fillStyle = '#4a3a66';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 9); ctx.lineTo(x + 22, y + 9); ctx.lineTo(x + 25, y + 28); ctx.lineTo(x + 7, y + 28);
    ctx.closePath(); ctx.fill();
  } else if (type === 'curtain') {
    ctx.strokeStyle = '#c9b8e8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 2, y + 5); ctx.lineTo(x + 30, y + 5); ctx.stroke();
    ctx.fillStyle = '#5b2f6e';
    ctx.fillRect(x + 3, y + 6, 9, 24);
    ctx.fillRect(x + 20, y + 6, 9, 24);
    ctx.fillStyle = '#2a1636';
    ctx.fillRect(x + 12, y + 6, 8, 24);
    ctx.strokeStyle = 'rgba(200,160,240,0.35)'; ctx.lineWidth = 1;
    for (const fx of [6, 9, 23, 26]) { ctx.beginPath(); ctx.moveTo(x + fx, y + 8); ctx.lineTo(x + fx, y + 28); ctx.stroke(); }
  } else if (type === 'costumeTrunk') {
    ctx.fillStyle = '#6a4d8e';
    ctx.fillRect(x + 3, y + 11, 26, 17);
    ctx.fillStyle = '#8a6bb0';
    ctx.fillRect(x + 3, y + 8, 26, 4);
    ctx.fillStyle = '#c9b8e8';
    ctx.fillRect(x + 9, y + 8, 2, 20);
    ctx.fillRect(x + 21, y + 8, 2, 20);
    ctx.fillStyle = '#1e1430';
    ctx.fillRect(x + 14, y + 15, 4, 4);
  } else if (type === 'broomNook') {
    ctx.fillStyle = '#1e1430';
    ctx.fillRect(x + 10, y + 2, 12, 28);
    ctx.strokeStyle = '#c9b8e8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 16, y + 4); ctx.lineTo(x + 16, y + 24); ctx.stroke();
    ctx.fillStyle = '#b59bff';
    ctx.beginPath(); ctx.moveTo(x + 11, y + 22); ctx.lineTo(x + 21, y + 22); ctx.lineTo(x + 16, y + 30); ctx.closePath(); ctx.fill();
  } else if (type === 'linenBasket') {
    ctx.fillStyle = '#6a4d8e';
    ctx.fillRect(x + 4, y + 12, 24, 16);
    ctx.strokeStyle = 'rgba(30,20,48,0.7)'; ctx.lineWidth = 1;
    for (let k = 16; k < 28; k += 4) { ctx.beginPath(); ctx.moveTo(x + 4, y + k); ctx.lineTo(x + 28, y + k); ctx.stroke(); }
    for (let k = 9; k < 28; k += 5) { ctx.beginPath(); ctx.moveTo(x + k, y + 12); ctx.lineTo(x + k, y + 28); ctx.stroke(); }
    ctx.fillStyle = '#8a6bb0';
    ctx.fillRect(x + 3, y + 9, 26, 4);
  } else if (type === 'confession') {
    ctx.fillStyle = '#2a1d3d';
    ctx.fillRect(x + 3, y + 3, 26, 26);
    ctx.strokeStyle = '#8a789e'; ctx.lineWidth = 1;
    for (let k = 8; k <= 24; k += 4) { ctx.beginPath(); ctx.moveTo(x + k, y + 8); ctx.lineTo(x + k, y + 16); ctx.stroke(); }
    ctx.strokeRect(x + 7.5, y + 19.5, 17, 7);
  } else if (type === 'coalStore') {
    ctx.fillStyle = '#2b2236';
    ctx.fillRect(x + 4, y + 14, 24, 14);
    ctx.fillStyle = '#15101e';
    for (const [lx, ly, lr] of [[10, 13, 3.5], [16, 12, 4], [22, 13, 3.5], [13, 17, 3], [20, 18, 3.5]]) {
      ctx.beginPath(); ctx.arc(x + lx, y + ly, lr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#8a789e';
    ctx.fillRect(x + 3, y + 12, 26, 3);
  } else {
    ctx.fillStyle = COL.hide;
    ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
  }
  // Mint trim: safe spot.
  ctx.strokeStyle = COL.hideEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
  ctx.restore();
}

// Prompt beside the player: only when an action is possible. One label at a time.
export function promptFor(game) {
  const p = game.player;
  if (game.status !== 'playing' || game.paused) return null;
  const tx = p.x / TILE;
  const ty = p.y / TILE;
  const dd = (c, r) => Math.hypot(tx - (c + 0.5), ty - (r + 0.5));
  let spotD = Infinity;
  for (const s of game.evSpots || []) if (spotRevealed(game, s)) spotD = Math.min(spotD, dd(s.c, s.r));
  if (spotD <= TUNING.spots.examineRange) return 'X · Examine';
  let door = null;
  let doorD = Infinity;
  for (const [c, r] of game.level.doors) {
    const v = dd(c, r);
    if (v < doorD) { doorD = v; door = [c, r]; }
  }
  if (door && doorD <= TUNING.door.interactRange) {
    const shut = !!(game.shut && game.shut[`${door[0]},${door[1]}`]);
    return shut ? 'Q · Open door' : 'Q · Shut door';
  }
  if (!p.inHide && game.level.hidingObjs.some((h) => dd(h.c, h.r) <= 2)) return 'H · Hide';
  return null;
}

const staticCache = new WeakMap();
function drawStatic(ctx, game) {
  const { level } = game;
  // Shutters open and close during the night, so bake their cells as floor. draw() paints the slats.
  const grid = game.grid.map((row) => [...row]);
  for (const s of level.shutters) grid[s.r][s.c] = '.';
  const open = (c, r) => r >= 0 && r < ROWS && c >= 0 && c < COLS && grid[r][c] !== '#';
  const roomOf = (c, r) => level.rooms.find((rm) => c >= rm.c && c < rm.c + rm.w && r >= rm.r && r < rm.r + rm.h);
  // Floors
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = grid[r][c];
      if (cell === '#' || cell === 'F' || cell === 'T') continue;
      const x = c * TILE;
      const y = r * TILE;
      const alt = (r + c) % 2 === 0;
      const rm = roomOf(c, r);
      const style = rm && rm.floor !== 'plain' ? (FLOOR_ALIAS[rm.floor] ?? rm.floor) : undefined;
      if (style === 'wood') ctx.fillStyle = alt ? '#5e4129' : '#573c27';
      else if (style === 'stone') ctx.fillStyle = alt ? '#2f3650' : '#2a3046';
      else ctx.fillStyle = alt ? COL.floor : COL.floorAlt;
      ctx.fillRect(x, y, TILE, TILE);
      if (style) drawFloorPattern(ctx, style, x, y);
      ctx.strokeStyle = 'rgba(200,180,230,0.05)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    }
  }

  // Rugs (drawn over the floor, under walls and wardrobes)
  for (const rug of level.rugs) {
    const x = rug.c * TILE + 3;
    const y = rug.r * TILE + 3;
    const w = rug.w * TILE - 6;
    const h = rug.h * TILE - 6;
    ctx.fillStyle = rug.tone === 'rose' ? 'rgba(200,110,110,0.10)' : COL.rug;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COL.rugEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const d = Math.min(w, h) / 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - d);
    ctx.lineTo(cx + d, cy);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx - d, cy);
    ctx.closePath();
    ctx.stroke();
  }

  // Walls, lit on the edges that face a room
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== '#') continue;
      const x = c * TILE;
      const y = r * TILE;
      ctx.fillStyle = COL.wall;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = COL.wallEdge;
      if (open(c, r - 1)) ctx.fillRect(x, y, TILE, 2);
      if (open(c, r + 1)) ctx.fillRect(x, y + TILE - 2, TILE, 2);
      if (open(c - 1, r)) ctx.fillRect(x, y, 2, TILE);
      if (open(c + 1, r)) ctx.fillRect(x + TILE - 2, y, 2, TILE);
    }
  }

  // Furniture: each type has its own shape. Blocking is still set by the grid (F and T cells).
  for (const f of level.furniture) drawFurniture(ctx, f);

  // Worn floors: a few deterministic scuffs per room (no two rooms alike).
  if (level.worn) level.rooms.forEach((rm, i) => {
    let seed = (i + 1) * 9301 + 49297;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let k = 0; k < 9; k++) {
      const x = (rm.c + rnd() * rm.w) * TILE;
      const y = (rm.r + rnd() * rm.h) * TILE;
      ctx.fillStyle = 'rgba(20,12,30,0.10)';
      ctx.beginPath(); ctx.ellipse(x, y, 4 + rnd() * 9, 2 + rnd() * 4, rnd() * 3, 0, Math.PI * 2); ctx.fill();
    }
  });

  // Window light: a soft apricot wash falling from each window in the top wall.
  for (const w of level.windows || []) {
    ctx.fillStyle = 'rgba(143,227,196,0.55)';
    ctx.fillRect(w.c * TILE + 4, w.r * TILE + 4, w.w * TILE - 8, TILE - 8);
    const x0 = w.c * TILE, x1 = (w.c + w.w) * TILE, y0 = (w.r + 1) * TILE;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 6 * TILE);
    g.addColorStop(0, 'rgba(244,178,122,0.20)');
    g.addColorStop(1, 'rgba(244,178,122,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1 + 2 * TILE, y0 + 6 * TILE); ctx.lineTo(x0 - 2 * TILE, y0 + 6 * TILE); ctx.closePath(); ctx.fill();
  }

  // Hiding places: each one is a small object (coat alcove, curtain, trunk, ...) with a mint trim.
  for (const h of level.hidingObjs) drawHideObject(ctx, h.type, h.c * TILE, h.r * TILE);

}

function staticLayer(game) {
  let layer = staticCache.get(game);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = COLS * TILE;
    layer.height = ROWS * TILE;
    drawStatic(layer.getContext('2d'), game);
    staticCache.set(game, layer);
  }
  return layer;
}

export function draw(ctx, game) {
  const W = COLS * TILE;
  const H = ROWS * TILE;
  const { grid, player: p, ghost: gh, time: t, level } = game;
  const open = (c, r) => r >= 0 && r < ROWS && c >= 0 && c < COLS && grid[r][c] !== '#';

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.drawImage(staticLayer(game), 0, 0);

  // Doors: a shut door is a solid bar that blocks walking and sight. An open door is a thin line.
  for (const [c, r] of level.doors) {
    const shut = !!(game.shut && game.shut[`${c},${r}`]);
    const horizontalPassage = open(c - 1, r) && open(c + 1, r);
    ctx.fillStyle = shut ? COL.wallEdge : COL.door;
    if (horizontalPassage) ctx.fillRect(c * TILE + TILE / 2 - (shut ? 5 : 2), r * TILE + 2, shut ? 10 : 4, TILE - 4);
    else ctx.fillRect(c * TILE + 2, r * TILE + TILE / 2 - (shut ? 5 : 2), TILE - 4, shut ? 10 : 4);
  }
  // Shutters (dome shutter): violet slats when closed, a dashed outline when open.
  for (const sh of level.shutters || []) {
    const closed = grid[sh.r][sh.c] === '#';
    const x = sh.c * TILE, y = sh.r * TILE;
    if (closed) {
      ctx.fillStyle = 'rgba(181,155,255,0.55)';
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#b59bff'; ctx.lineWidth = 1;
      for (let k = 6; k < TILE; k += 5) { ctx.beginPath(); ctx.moveTo(x + 2, y + k); ctx.lineTo(x + TILE - 2, y + k); ctx.stroke(); }
    } else {
      ctx.strokeStyle = 'rgba(181,155,255,0.8)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 3.5, y + 3.5, TILE - 7, TILE - 7);
      ctx.setLineDash([]);
    }
  }
  // Locked door: a violet padlock on the doorway.
  if (game.locked) {
    const [lc, lr] = game.locked.split(',').map(Number);
    const cx = lc * TILE + TILE / 2, cy = lr * TILE + TILE / 2;
    ctx.strokeStyle = '#b59bff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 4, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#b59bff';
    ctx.fillRect(cx - 6, cy - 1, 12, 9);
  }

  // The entity is drawn only when the game says it is visible (lamp radius or beam, and line of sight).
  if (gh.visible) {
    drawGhost(ctx, gh.x, gh.y, game.reduceMotion ? 0 : t);
    tag(ctx, game.hunt.active ? 'ENTITY · HUNTING' : 'ENTITY', gh.x, gh.y - 30, COL.ghost);
  }

  // Fingerprints: visible only under the dust torch, near the light
  if (game.tools.dust) {
    ctx.fillStyle = COL.mint;
    for (const key of Object.keys(game.prints)) {
      const [c, r] = key.split(',').map(Number);
      const cx = c * TILE + TILE / 2;
      const cy = r * TILE + TILE / 2;
      if (Math.hypot(cx - p.x, cy - p.y) > 3 * TILE) continue;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 3, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Night: soft plum darkness, cut away by the lamp's vision radius and the flashlight beam
  ctx.save();
  ctx.fillStyle = 'rgba(14,8,22,0.3)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-out';
  const R_AMB = TUNING.lamp.visionRadius * TILE;
  const amb = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R_AMB);
  amb.addColorStop(0, 'rgba(0,0,0,0.9)');
  amb.addColorStop(0.7, 'rgba(0,0,0,0.5)');
  amb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = amb;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R_AMB, 0, Math.PI * 2);
  ctx.fill();
  let R = ELECTRONICS_RANGE;
  if (p.flash) {
    R = ELECTRONICS_RANGE * (1 + (game.reduceMotion ? 0 : Math.sin(t * 41) * 0.012 + Math.sin(t * 13.7) * 0.01));
    cutBeam(ctx, game, p, R);
  }
  ctx.restore();
  if (p.flash) {
    ctx.save();
    tintBeam(ctx, game, p, R);
    ctx.restore();
  }

  // Running machines: a pulsing apricot dot in the room (the machine is the noise, and it hides footsteps).
  for (const m of level.machines || []) {
    if (!machineOn(level, m.room, t)) continue;
    const rm = level.rooms.find((x) => x.id === m.room);
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    ctx.fillStyle = `rgba(244,178,122,${0.35 + 0.4 * pulse})`;
    ctx.beginPath(); ctx.arc((rm.c + 0.6) * TILE, (rm.r + 0.6) * TILE, 6 + 2 * pulse, 0, Math.PI * 2); ctx.fill();
  }

  // Fog: a soft grey-violet haze that thins near the player and drifts slowly.
  if (level.fog) {
    const R = level.fog.range * TILE;
    const g = ctx.createRadialGradient(p.x, p.y, R * 0.45, p.x, p.y, R * 1.1);
    g.addColorStop(0, 'rgba(203,189,230,0)');
    g.addColorStop(1, 'rgba(203,189,230,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(203,189,230,0.10)';
    for (let k = 0; k < 6; k++) {
      const x = ((k * 97 + t * 14 * (k % 2 ? 1 : -1)) % W + W) % W;
      const y = (k * 53 % H);
      ctx.beginPath(); ctx.ellipse(x, y, 60, 22, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Room names and the action prompt are DOM labels over the map (see App.jsx), so they keep 14px at any size.

  // Tray
  if (game.tray) {
    const tx = game.tray.c * TILE;
    const ty = game.tray.r * TILE;
    ctx.fillStyle = 'rgba(143,227,196,0.25)';
    ctx.fillRect(tx + 6, ty + 6, TILE - 12, TILE - 12);
    ctx.strokeStyle = COL.mint;
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 6.5, ty + 6.5, TILE - 13, TILE - 13);
  }

  // Map callouts (drawn after the darkness so they stay readable).
  // Solid ring = certain. Dotted ring = guess or memory.
  for (const co of game.callouts || []) {
    const cx = co.c * TILE + TILE / 2;
    const cy = co.r * TILE + TILE / 2;
    const col = co.id.startsWith('ev-') ? COL.mint : co.id === 'noise' ? COL.apricot : COL.ghost;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.setLineDash(co.kind === 'certain' ? [] : [4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    tag(ctx, co.text, cx, cy - 22, col);
  }

  // Lantern gauge: a small leaning flame beside the player when the flame bends near a Bent Light entity.
  if (game.readings && game.readings.lantern && game.tools.lantern) {
    const lean = game.reduceMotion ? 3 : 3 + Math.sin(t * 9) * 2.5;
    const fx = p.x + 18;
    const fy = p.y - 16;
    ctx.save();
    ctx.fillStyle = COL.apricot;
    ctx.strokeStyle = COL.apricot;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 10);
    ctx.quadraticCurveTo(fx - 6, fy + 2, fx + lean, fy - 8);
    ctx.quadraticCurveTo(fx + 6, fy + 2, fx + 4, fy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(fx - 4, fy + 10, 8, 3);
    ctx.restore();
  }

  // Evidence spots: a dotted mint ring shows only when the player is within reach with the matching tool on.
  for (const sp of game.evSpots || []) {
    if (!spotRevealed(game, sp)) continue;
    ctx.save();
    ctx.strokeStyle = COL.bg;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sp.c * TILE + TILE / 2, sp.r * TILE + TILE / 2, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COL.mint;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(sp.c * TILE + TILE / 2, sp.r * TILE + TILE / 2, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Examining: a mint arc fills around the spot over examineTime seconds.
  if (game.examining) {
    const ex = game.examining;
    const cx = ex.spot.c * TILE + TILE / 2;
    const cy = ex.spot.r * TILE + TILE / 2;
    const frac = Math.min(1, ex.t / TUNING.spots.examineTime);
    ctx.save();
    ctx.strokeStyle = COL.mint;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Player
  ctx.globalAlpha = p.hidden ? 0.45 : 1;
  ctx.strokeStyle = 'rgba(198,245,107,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.stroke();
  if (p.mic) {
    ctx.strokeStyle = COL.mint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = COL.you;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COL.bg;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  tag(ctx, 'YOU', p.x, p.y + 26, COL.you);

}
