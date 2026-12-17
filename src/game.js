// Hollow House: game logic. Level data lives in levels/, entities and tools in ghosts.js.
import { HOLLOW_HOUSE } from './levels/hollow-house.js';
import { SALTMARSH_FERRY } from './levels/ferry.js';
import { VERITY_THEATRE } from './levels/theatre.js';
import { COPPERLINE_LAUNDRY } from './levels/laundry.js';
import { BLACKTHORN_OBSERVATORY } from './levels/observatory.js';
import { floorNoise, machineOn, shutterWantsOpen, lockCandidates, reachableCells } from './levels/rules.js';
import { generateLevel } from './levels/generate.js';
import { GHOSTS, EVIDENCE, TOOLS, evidenceOf } from './ghosts.js';

export { EVIDENCE, GHOSTS, TOOLS };

export const TILE = 32;
export const COLS = HOLLOW_HOUSE.cols;
export const ROWS = HOLLOW_HOUSE.rows;

// Every number the game uses lives here. Distances are in tiles unless the name says px.
// A level's `difficulty` may override numbers in the night, naming, entity and spots groups (see tuningFor).
export const TUNING = {
  night: { length: 240, hunts: [45, 90, 140, 190, 225], huntLength: 25 },
  // Naming needs this many evidence types and this many seconds. The first wrong name starts a hunt
  // and locks naming until that hunt ends; reaching wrongLimit loses the night.
  naming: { minTypes: 2, minTime: 90, wrongLimit: 2 },
  entity: {
    minStartDistance: 12,  // walking tiles between the entity and the player at the start of a night or hunt
    warning: 4,            // seconds it cannot detect anything after a hunt starts
    roamSpeed: 2.0,        // tiles per second
    investigateSpeed: 2.4,
    searchSpeed: 2.0,
    chaseSpeed: 3.3,
    sightRange: 7,
    glasswifeSightRange: 10,
    catchRange: 0.7,
    loseSightTime: 2.5,    // seconds out of sight before the chase turns into a search
    repathTime: 0.4,
    investigateDwell: 2,
    searchPoints: 3,
    searchRadius: 3,
    searchDwell: 1.5,
    evidenceSpotChance: 0.6,
    hideCheckChance: 0.25, // chance a roam target is a hiding place, so hiding is not automatically safe
    peekRangeHunt1: 1.5,  // tiles: peek range during hunt 1 only (safer hiding in the first hunt)
    peekRange: 2.3,       // tiles: how close it must stand to a hiding player to look inside (was 1.5)
    peekTime: 1.6,        // seconds of looking before it finds the hidden player (walking past in hunt 1 takes 1.5)
    spotsPerNight: 3,
  },
  player: {
    walk: 3.0,
    run: 4.6,
    walkNoise: 3,         // noise radius in tiles while walking
    runNoise: 8,
    talkNoise: 9,         // holding E
    knockNoise: 7,
    trayNoise: 2,
    footstepWalk: 0.45,   // seconds between footstep sounds while walking
    footstepRun: 0.3,     // seconds between footstep sounds while running
    routeArrive: 3,       // px: how close to a route point counts as arrived
    routeSlack: 0.5,      // px: dead zone when steering along a route
  },
  lamp: {
    visionRadius: 3,      // ambient light around the player
    beamRange: 7.5,       // flashlight beam
    beamCone: 0.5,        // half-angle in radians
    drainRange: 5,        // Tallowman drain radius
    drainEvery: 6,
    drainOff: 2,          // seconds the lamp is forced off
  },
  evidence: {
    coldRange: 4,
    coldRangeCinder: 6,
    bentRange: 4,
    watchRange: 5,
    knockRange: 8,
    dustRange: 3,
    printFade: 25,
  },
  door: {
    openTime: 1.0,        // seconds the entity needs to open a shut door
    noise: 6,             // the sound of a door opening, in tiles
    interactRange: 1.6,   // how close the player must be to open or shut a door
  },
  spots: {
    count: 3,             // evidence spots that hold evidence each night
    examineRange: 1.6,    // tiles: how close the player must stand to examine
    revealRange: 2,       // tiles: a spot's ring shows only this close, with the matching tool on
    examineTime: 3,       // seconds of standing still to examine a spot
    examineNoise: 2,      // noise radius in tiles while examining (a little noise)
    toolWindow: 8,        // seconds a one-shot tool (knock, salt tray) stays on after use
    startTypes: 2,        // evidence types that can be recorded before the first hunt
    maxTypes: 3,          // all three types
  },
  sound: {
    stepEvery: 0.9,       // tiles between the entity's footsteps
    hearSteps: 9,         // tiles: how far away the player can hear them
    bellGap: 3,           // seconds before a tool bell can ring again
  },
};

export const ELECTRONICS_RANGE = TUNING.lamp.beamRange * TILE;
export const FLASH_CONE = TUNING.lamp.beamCone;

// The level's own numbers on top of the shared ones. Read these through level.tuning, not TUNING.
const LEVEL_GROUPS = ['night', 'naming', 'entity', 'spots'];
const tuningFor = (d) => Object.fromEntries(LEVEL_GROUPS.map((k) => [k, { ...TUNING[k], ...d.difficulty?.[k] }]));

// Levels are data files in src/levels/. Each one is converted to the shape the logic reads.
const toLevel = (d) => ({
  id: d.id,
  name: d.name,
  blurb: d.blurb || '',
  tuning: tuningFor(d),
  windows: d.windows || [],
  machines: d.machines || [],
  shutters: d.shutters || [],
  fog: d.fog || null,
  lockable: !!d.lockable,
  worn: !!d.worn,
  roomHints: d.roomHints || null,
  rooms: d.rooms.map((r) => ({ name: r.name, id: r.id, c: r.c, r: r.r, w: r.w, h: r.h, floor: r.floor })),
  doors: d.doors,
  furniture: d.furniture,
  hiding: d.hiding.map((h) => [h.c, h.r]),
  hidingObjs: d.hiding,
  evidenceSpots: d.evidenceSpots.map((s) => [s.c, s.r]),
  rugs: d.rugs,
  start: { x: d.start.c, y: d.start.r },
  entity: { x: d.entity.c, y: d.entity.r },
});
export const LEVELS = [HOLLOW_HOUSE, SALTMARSH_FERRY, VERITY_THEATRE, COPPERLINE_LAUNDRY, BLACKTHORN_OBSERVATORY].map(toLevel);

const tileOf = (v) => Math.floor(v / TILE);
const centerOf = (c, r) => ({ x: (c + 0.5) * TILE, y: (r + 0.5) * TILE });
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

function buildMap(level) {
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill('#'));
  for (const rm of level.rooms) {
    for (let r = rm.r; r < rm.r + rm.h; r++) for (let c = rm.c; c < rm.c + rm.w; c++) g[r][c] = '.';
  }
  level.doors.forEach(([c, r]) => (g[r][c] = '.'));
  // F = low furniture (blocks walking), T = tall furniture (blocks walking and sight)
  for (const f of level.furniture) {
    for (let r = f.y; r < f.y + f.h; r++) for (let c = f.x; c < f.x + f.w; c++) g[r][c] = f.tall ? 'T' : 'F';
  }
  // H = hiding place (walkable)
  level.hiding.forEach(([c, r]) => (g[r][c] = 'H'));
  return g;
}

const ch = (grid, c, r) => (r < 0 || r >= ROWS || c < 0 || c >= COLS ? '#' : grid[r][c]);
// Walls, low and tall furniture block walking. Ropewalker can pass low furniture.
const solidFor = (ent, t) => t === '#' || t === 'T' || (t === 'F' && !ent.passLow);

function log(game, msg) {
  game.messages.push(`[${Math.floor(game.time)}s] ${msg}`);
  if (game.messages.length > 12) game.messages.shift();
}

function pickN(list, n) {
  const copy = [...list];
  const out = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return out;
}

const doorKey = (c, r) => `${c},${r}`;
const isShut = (game, c, r) => !!game.shut[doorKey(c, r)];

// Each night: pick random evidence spots and put the entity's 3 evidence types on them.
function placeEvidence(level, evList) {
  const all = level.evidenceSpots.map(([c, r]) => ({ c, r, ev: null, examined: false }));
  const picked = pickN(all, level.tuning.spots.count);
  const types = pickN(evList, evList.length);
  picked.forEach((s, i) => (s.ev = types[i]));
  return all;
}

// Open floor the player can reach tonight: no doorways, hiding places or evidence spots.
function openCells(game) {
  const spots = new Set(game.level.evidenceSpots.map(([c, r]) => doorKey(c, r)));
  return [...reachableCells(game.level, { blockedDoor: game.locked })]
    .filter((k) => !spots.has(k) && !game.doorSet.has(k))
    .map((k) => k.split(',').map(Number))
    .filter(([c, r]) => game.grid[r][c] === '.');
}

// Puts the entity on a random cell in another room, at least minStartDistance walking tiles from the player.
function placeEntity(game) {
  const g = game.ghost;
  const from = { c: tileOf(game.player.x), r: tileOf(game.player.y) };
  const room = roomIndexAt(game, from.c, from.r);
  const cells = openCells(game);
  const spot = pickN(cells, cells.length).find(([c, r]) => {
    if (roomIndexAt(game, c, r) === room) return false;
    const path = bfs(game, {}, from, { c, r });
    return !path || path.length > game.level.tuning.entity.minStartDistance; // no path: a shutter is closed between them
  }) || [game.level.entity.x, game.level.entity.y];
  const at = centerOf(...spot);
  g.x = g.spawnX = at.x;
  g.y = g.spawnY = at.y;
}

export function createGame(levelIndex = 0, entityName = null) {
  const level = generateLevel(LEVELS[levelIndex]);
  const grid = buildMap(level);
  for (const s of level.shutters) grid[s.r][s.c] = shutterWantsOpen(s, 0) ? '.' : '#';
  // One door is locked each night, chosen from doors that never cut off a needed cell.
  let lockedKey = null;
  if (level.lockable) {
    const cands = lockCandidates(level);
    if (cands.length) {
      const [lc, lr] = cands[Math.floor(Math.random() * cands.length)];
      grid[lr][lc] = '#';
      lockedKey = `${lc},${lr}`;
    }
  }
  const start = centerOf(level.start.x, level.start.y);
  const ghostType = GHOSTS.find((x) => x.name === entityName) || GHOSTS[Math.floor(Math.random() * GHOSTS.length)];
  const ent = centerOf(level.entity.x, level.entity.y);
  const doorSet = new Set(level.doors.map(([c, r]) => `${c},${r}`));

  const game = {
    levelIndex,
    level,
    grid,
    doorSet,
    time: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    endReason: '',
    paused: false,
    messages: [],
    found: {},
    tools: { thermal: false, lantern: false, dust: false, watch: false },
    readings: { cold: false, lantern: false, watch: false },
    prints: {},            // "c,r" -> time laid
    tray: null,            // {c, r, marked}
    toolUsedAt: {},        // one-shot tools: key -> game time of last use
    roomIdx: -1,           // room the player is in
    roomHint: '',          // faint hint shown on entering a room with findable evidence
    roomHintT: 0,          // seconds the hint stays up
    roomHinted: {},        // room index -> true once hinted this night
    examining: null,       // {spot, t, noiseT} while the player is examining a spot
    shut: {},              // "c,r" -> true for shut doors. Doors start open.
    locked: lockedKey,     // "c,r" of tonight's locked door, or null
    evSpots: null,         // filled below
    callouts: [],          // {kind:'certain'|'guess', c, r, text, t}
    identified: null,
    ruledOut: {},
    lampLockedUntil: 0,
    drainTimer: TUNING.lamp.drainEvery,
    noise: 0,              // 0..1 for the meter
    noiseKind: 'still',    // 'still' | 'walk' | 'run' | 'talk' | 'knock' | 'tray'
    hint: '',
    player: { x: start.x, y: start.y, facing: 0, flash: false, hidden: false, inHide: false, moving: false, mic: false, route: null, stepT: 0 },
    events: [],            // sound/visual events for the UI, drained by App each frame
    tickMark: 0,
    endKind: '',           // 'won' | 'caught' | 'dawn' | 'wrong'
    wrongNames: 0,         // wrong names after the naming gate
    nameLocked: false,     // true from the first wrong name until that hunt ends
    hunt: { active: false, number: 0, total: level.tuning.night.hunts.length, timeLeft: 0 },
    nextHunt: 0,
    ghost: {
      type: ghostType.name,
      ev: evidenceOf(ghostType),
      special: ghostType.special,
      passLow: ghostType.name === 'Ropewalker',
      onlyDoors: ghostType.name === 'Stairling',
      sightRange: ghostType.name === 'Glasswife' ? level.tuning.entity.glasswifeSightRange : level.tuning.entity.sightRange,
      coldRange: ghostType.name === 'Cinder Child' ? TUNING.evidence.coldRangeCinder : TUNING.evidence.coldRange,
      hearsTalk: ghostType.name === 'Murmur' ? 2 : 1,
      takesHide: ghostType.name === 'The Lodger',
      freezesInBeam: ghostType.name === 'Hollow Bride',
      drains: ghostType.name === 'Tallowman',
      x: ent.x,
      y: ent.y,
      spawnX: ent.x,
      spawnY: ent.y,
      state: 'dormant',     // dormant | warning | roam | investigate | chase | search
      path: [],
      pathTimer: 0,
      timer: 0,             // dwell / warning countdown
      target: null,         // investigate target {x,y}
      lastSeen: null,       // {x,y}
      lostT: 0,
      searchPts: [],
      lodgerHide: null,     // [c, r] of hiding spot taken this hunt
      visible: false,
      frozen: false,
    },
  };
  // Both start somewhere new each night: a random room first, so big rooms are not favoured.
  const cells = openCells(game);
  const room = pickOne([...new Set(cells.map(([c, r]) => roomIndexAt(game, c, r)))]);
  Object.assign(game.player, centerOf(...pickOne(cells.filter(([c, r]) => roomIndexAt(game, c, r) === room))));
  placeEntity(game);
  game.evSpots = placeEvidence(level, ghostType.ev);
  game.nextHunt = 0;
  game.hunt.timeLeft = 0;
  log(game, `${level.name}. Night clock starts. Walk quietly.`);
  return game;
}

export function toggleFlash(game) {
  if (game.status !== 'playing' || game.time < game.lampLockedUntil) return;
  game.player.flash = !game.player.flash;
  game.events.push({ type: 'switch' });
}

// Journal guess. A correct guess identifies the entity and wins.
export function guessGhost(game, name) {
  if (game.status !== 'playing') return;
  const types = Object.values(game.found).filter(Boolean).length;
  const { minTypes, minTime, wrongLimit } = game.level.tuning.naming;
  if (types < minTypes || game.time < minTime) {
    log(game, `Not yet. Naming needs ${minTypes} evidence types and ${minTime} seconds in.`);
    return;
  }
  if (game.nameLocked) {
    log(game, 'Not now. Survive this hunt before you name it again.');
    return;
  }
  if (game.ghost.type === name) {
    game.identified = name;
    game.status = 'won';
    game.endKind = 'won';
    game.endReason = `You identified it: ${name}.`;
    log(game, `Correct! It is ${name}.`);
  } else {
    game.wrongNames += 1;
    if (game.wrongNames >= wrongLimit) {
      game.status = 'lost';
      game.endKind = 'wrong';
      game.endReason = 'You named the wrong entity twice. It came for you.';
      log(game, `${name} is not it. Second wrong name. The night is lost.`);
    } else {
      log(game, `${name} is not it. It has heard you.${game.hunt.active ? '' : ' A hunt begins.'}`);
      startHunt(game, false);
      game.nameLocked = true;
    }
  }
}

// Starts a hunt now. A scheduled hunt advances the schedule; a forced hunt (wrong name) does not.
function startHunt(game, scheduled) {
  const g = game.ghost;
  if (game.hunt.active) return;
  if (scheduled) game.hunt.number += 1;
  game.hunt.active = true;
  game.hunt.timeLeft = game.level.tuning.night.huntLength;
  setState(game, 'warning');
  g.timer = game.level.tuning.entity.warning;
  g.x = g.spawnX;
  g.y = g.spawnY;
  // The player cannot know where it rests, so it never wakes right beside them.
  const path = bfs(game, {}, { c: tileOf(g.x), r: tileOf(g.y) }, { c: tileOf(game.player.x), r: tileOf(game.player.y) });
  if (path && path.length <= game.level.tuning.entity.minStartDistance) placeEntity(game);
  if (g.takesHide) {
    const [c, r] = pickOne(game.level.hiding);
    g.lodgerHide = [c, r];
  }
  game.events.push({ type: 'warning' });
}

export function roomIndexAt(game, c, r) {
  return game.level.rooms.findIndex((rm) => c >= rm.c && c < rm.c + rm.w && r >= rm.r && r < rm.r + rm.h);
}

// Line of sight: walls and tall furniture block; doorways and open floor do not.
export function hasLOS(game, x1, y1, x2, y2) {
  const d = dist(x1, y1, x2, y2);
  if (game.level.fog && d > game.level.fog.range * TILE) return false;
  const steps = Math.max(1, Math.ceil(d / 4));
  for (let i = 1; i < steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps;
    const y = y1 + ((y2 - y1) * i) / steps;
    const c = tileOf(x);
    const r = tileOf(y);
    const t = ch(game.grid, c, r);
    if (t === '#' || t === 'T' || isShut(game, c, r)) return false;
  }
  return true;
}

// ---------- pathfinding (BFS over tiles, 4-directional, never through walls) ----------

function bfs(game, ent, from, to) {
  const key = (c, r) => c + r * COLS;
  const prev = new Map();
  const q = [from];
  prev.set(key(from.c, from.r), null);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let found = false;
  for (let head = 0; head < q.length; head++) {
    const cur = q[head];
    if (cur.c === to.c && cur.r === to.r) { found = true; break; }
    for (const [dc, dr] of dirs) {
      const nc = cur.c + dc;
      const nr = cur.r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      if (solidFor(ent, game.grid[nr][nc])) continue;
      const k = key(nc, nr);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      q.push({ c: nc, r: nr });
    }
  }
  if (!found) return null;
  const out = [];
  let node = to;
  while (node) {
    out.push(centerOf(node.c, node.r));
    node = prev.get(key(node.c, node.r));
  }
  return out.reverse();
}

// Tiles within `radius` steps of a tile (walkable, reachable).
function tilesNear(game, ent, c0, r0, radius) {
  const out = [];
  for (let r = r0 - radius; r <= r0 + radius; r++) {
    for (let c = c0 - radius; c <= c0 + radius; c++) {
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
      if (solidFor(ent, game.grid[r][c])) continue;
      if (Math.abs(c - c0) + Math.abs(r - r0) > radius) continue;
      out.push({ c, r });
    }
  }
  return out;
}

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// Walk along a path at `speed` tiles/s. Returns true when the path is finished.
function followPath(ent, speed, dt) {
  let budget = speed * TILE * dt;
  while (ent.path.length && budget > 0) {
    const wp = ent.path[0];
    const dx = wp.x - ent.x;
    const dy = wp.y - ent.y;
    const d = Math.hypot(dx, dy);
    if (d <= budget) {
      ent.x = wp.x;
      ent.y = wp.y;
      ent.path.shift();
      budget -= d;
    } else {
      ent.x += (dx / d) * budget;
      ent.y += (dy / d) * budget;
      budget = 0;
    }
  }
  return ent.path.length === 0;
}

// ---------- noise & hearing ----------

function makeNoise(game, radius, kind) {
  game.noiseKind = kind;
  game.noise = Math.min(1, radius / TUNING.player.runNoise);
  const p = game.player;
  const g = game.ghost;
  const d = dist(g.x, g.y, p.x, p.y) / TILE;
  const awake = g.state === 'roam' || g.state === 'search' || g.state === 'investigate';
  if (awake && d <= radius * g.hearsTalk) {
    g.state = 'investigate';
    g.target = { x: p.x, y: p.y };
    g.path = [];
    g.timer = 0;
    setCallout(game, 'noise', tileOf(p.x), tileOf(p.y), 'Noise heard', 'guess');
  }
}

function setCallout(game, id, c, r, text, kind) {
  game.callouts = game.callouts.filter((x) => x.id !== id);
  game.callouts.push({ id, c, r, text, kind, t: game.time });
}

// A door the player opens or shuts is heard by an awake entity within TUNING.door.noise tiles.
// The entity reacts the same way it does to other noise: it investigates the door.
function doorHeard(game, c, r) {
  const g = game.ghost;
  const tx = (c + 0.5) * TILE;
  const ty = (r + 0.5) * TILE;
  const d = dist(g.x, g.y, tx, ty) / TILE;
  const awake = g.state === 'roam' || g.state === 'search' || g.state === 'investigate';
  if (awake && d <= TUNING.door.noise) {
    g.state = 'investigate';
    g.target = { x: tx, y: ty };
    g.path = [];
    g.timer = 0;
    setCallout(game, 'doorheard', c, r, 'Door heard', 'guess');
  }
}

// ---------- evidence ----------

const hasEv = (g, k) => g.ev.includes(k);
const p_hidden = (game) => game.player.hidden;
const dTiles = (game) => dist(game.ghost.x, game.ghost.y, game.player.x, game.player.y) / TILE;

// How many evidence types may be recorded now: startTypes before the first hunt, one more after each hunt.
export function typesAllowed(game) {
  const completed = game.hunt.number - (game.hunt.active ? 1 : 0);
  const { maxTypes, startTypes } = game.level.tuning.spots;
  return Math.min(maxTypes, startTypes + completed);
}

// True if this type is already recorded, or there is room to record it now.
export function canRecord(game, k) {
  if (game.found[k]) return true;
  const count = Object.values(game.found).filter(Boolean).length;
  return count < typesAllowed(game);
}

function found(game, k, c, r) {
  if (game.found[k]) return true;
  if (!canRecord(game, k)) return false;
  game.found[k] = true;
  log(game, `Evidence found: ${EVIDENCE[k]}`);
  game.events.push({ type: 'evidence', k });
  setCallout(game, `ev-${k}`, c ?? tileOf(game.ghost.x), r ?? tileOf(game.ghost.y), EVIDENCE[k], 'certain');
  return true;
}

// The tool that reveals a type of evidence (for example COLD -> thermal).
const toolFor = (ev) => TOOLS.find((t) => t.ev === ev).key;

// Is the tool on? Toggle tools are on while switched on. One-shot tools (knock, salt tray)
// count as on for a short window after use.
function toolOn(game, key) {
  if (key === 'tray' && game.tray && game.tray.marked) return true;
  const t = TOOLS.find((x) => x.key === key);
  if (t.kind === 'toggle') return !!game.tools[key];
  const at = game.toolUsedAt[key];
  return at !== undefined && game.time - at <= TUNING.spots.toolWindow;
}

// An evidence ring shows only for a real spot, close to the player, with its matching tool on.
export function spotRevealed(game, s) {
  if (!s.ev || s.examined) return false;
  const p = game.player;
  const sameRoom = roomIndexAt(game, tileOf(p.x), tileOf(p.y)) >= 0 && roomIndexAt(game, tileOf(p.x), tileOf(p.y)) === roomIndexAt(game, s.c, s.r);
  if (!sameRoom && dist(p.x / TILE, p.y / TILE, s.c + 0.5, s.r + 0.5) > TUNING.spots.revealRange) return false;
  return toolOn(game, toolFor(s.ev));
}

function applyTools(game) {
  const g = game.ghost;
  const d = dTiles(game);
  const on = game.tools;
  const before = { ...game.readings };

  // Thermal reader
  game.readings.cold = !!on.thermal && d <= g.coldRange && hasEv(g, 'COLD');

  // Lantern gauge
  game.readings.lantern = !!on.lantern && d <= TUNING.evidence.bentRange && hasEv(g, 'BENT');

  // Pocket watch: stops within range
  game.readings.watch = !!on.watch && d <= TUNING.evidence.watchRange && hasEv(g, 'STOP');

  // A tool's bell rings when it starts to sense the entity, not all the time it does.
  if (Object.keys(before).some((k) => game.readings[k] && !before[k]) && game.time >= (game.bellAt || 0)) {
    game.bellAt = game.time + TUNING.sound.bellGap;
    game.events.push({ type: 'bell' });
  }

  // Dust torch: prints the entity left are shown while the torch is on (rings only; evidence needs examining)
  for (const key of Object.keys(game.prints)) {
    if (game.time - game.prints[key] > TUNING.evidence.printFade) delete game.prints[key];
  }
}

// ---------- lamp, Tallowman drain ----------

function updateLamp(game, dt) {
  const p = game.player;
  const g = game.ghost;
  if (g.drains && p.flash && dTiles(game) <= TUNING.lamp.drainRange && game.time >= game.lampLockedUntil) {
    game.drainTimer -= dt;
    if (game.drainTimer <= 0) {
      game.drainTimer = TUNING.lamp.drainEvery;
      game.lampLockedUntil = game.time + TUNING.lamp.drainOff;
      p.flash = false;
      log(game, 'Your lamp battery drained. The lamp is out for a moment.');
    }
  }
}

// Is the entity lit by the flashlight beam?
function inBeam(game) {
  const p = game.player;
  const g = game.ghost;
  if (!p.flash) return false;
  const d = dist(p.x, p.y, g.x, g.y);
  if (d > ELECTRONICS_RANGE) return false;
  const ang = Math.atan2(g.y - p.y, g.x - p.x);
  const diff = Math.abs(((ang - p.facing + Math.PI) % (2 * Math.PI)) - Math.PI);
  return diff <= FLASH_CONE && hasLOS(game, p.x, p.y, g.x, g.y);
}

function updateVisibility(game) {
  const p = game.player;
  const g = game.ghost;
  const d = dist(p.x, p.y, g.x, g.y);
  g.visible = hasLOS(game, p.x, p.y, g.x, g.y) && (d <= TUNING.lamp.visionRadius * TILE || inBeam(game));
}

// Can the entity see the player right now? Hidden players are not seen.
function entitySeesPlayer(game) {
  const p = game.player;
  const g = game.ghost;
  if (p.hidden) return !!game.ghost.found_hidden;
  const d = dist(g.x, g.y, p.x, p.y) / TILE;
  return d <= g.sightRange && hasLOS(game, g.x, g.y, p.x, p.y);
}

// ---------- entity state machine ----------

function setState(game, s) {
  const g = game.ghost;
  if (g.state !== s) {
    g.state = s;
    g.path = [];
  }
}

function pickRoamTarget(game) {
  const g = game.ghost;
  const doorTiles = [...game.doorSet].map((k) => k.split(',').map(Number));
  if (Math.random() < game.level.tuning.entity.hideCheckChance) {
    const [c, r] = pickOne(game.level.hiding);
    return { c, r };
  }
  if (g.onlyDoors) {
    const [c, r] = pickOne(doorTiles);
    return { c, r };
  }
  if (game.evSpots.length && Math.random() < game.level.tuning.entity.evidenceSpotChance) {
    const s = pickOne(game.evSpots);
    return { c: s.c, r: s.r };
  }
  const c = Math.floor(Math.random() * COLS);
  const r = Math.floor(Math.random() * ROWS);
  return solidFor(g, ch(game.grid, c, r)) ? pickRoamTarget(game) : { c, r };
}

// Moves the entity along its current path and reports each tile it enters.
function walkEntity(game, speed, dt) {
  const g = game.ghost;
  // A shut door on the next step: the entity needs time to open it, and that makes a sound.
  const next = g.path[0];
  if (next && isShut(game, tileOf(next.x), tileOf(next.y))) {
    g.doorT = (g.doorT || 0) + dt;
    if (g.doorT >= TUNING.door.openTime) {
      g.doorT = 0;
      const c = tileOf(next.x);
      const r = tileOf(next.y);
      delete game.shut[doorKey(c, r)];
      log(game, 'A door opens somewhere in the house.');
      game.events.push({ type: 'door', c, r });
      setCallout(game, 'door', c, r, 'Door', 'guess');
    }
    return false;
  }
  const before = tileOf(g.x) + ',' + tileOf(g.y);
  const done = followPath(g, speed, dt);
  const after = tileOf(g.x) + ',' + tileOf(g.y);
  if (before !== after) onEntityStep(game, { c: tileOf(g.x), r: tileOf(g.y) });
  return done;
}

function moveEntityTo(game, tile, speed, dt) {
  const g = game.ghost;
  if (!g.path.length) {
    const path = bfs(game, g, { c: tileOf(g.x), r: tileOf(g.y) }, tile);
    if (!path) return true;
    g.path = path;
  }
  return walkEntity(game, speed, dt);
}

function onEntityStep(game, tile) {
  // Wet prints where the entity walks
  if (hasEv(game.ghost, 'WET')) game.prints[`${tile.c},${tile.r}`] = game.time;
  // Salt tray
  if (game.tray && !game.tray.marked && tile.c === game.tray.c && tile.r === game.tray.r && hasEv(game.ghost, 'SALT')) {
    game.tray.marked = true;
    log(game, 'Salt bloom formed on the tray.');
  }
}

function updateEntity(game, dt) {
  const g = game.ghost;
  const E = game.level.tuning.entity;
  g.frozen = g.freezesInBeam && inBeam(game);
  if (g.frozen) return;

  if (g.state === 'warning') {
    g.timer -= dt;
    if (g.timer <= 0) setState(game, 'roam');
    return;
  }

  // Looking inside a hiding place: standing near a hidden player, with no wall between, for long enough finds them.
  const peekR = game.hunt.active && game.hunt.number === 1 ? E.peekRangeHunt1 : E.peekRange;
  if (p_hidden(game) && dist(g.x, g.y, game.player.x, game.player.y) / TILE <= peekR &&
      hasLOS(game, g.x, g.y, game.player.x, game.player.y)) {
    g.peekT = (g.peekT || 0) + dt;
    if (g.peekT >= E.peekTime) g.found_hidden = true;
  } else {
    g.peekT = 0;
    g.found_hidden = false;
  }

  // Detection (not during warning; hidden players are not seen unless found)
  const awake = g.state === 'roam' || g.state === 'investigate' || g.state === 'search';
  if (awake && entitySeesPlayer(game)) {
    setState(game, 'chase');
    g.lastSeen = { x: game.player.x, y: game.player.y };
    g.lostT = 0;
    g.pathTimer = 0;
    log(game, 'It sees you!');
    game.events.push({ type: 'chaseStart' });
    setCallout(game, 'seen', tileOf(g.lastSeen.x), tileOf(g.lastSeen.y), 'Last seen', 'guess');
  }

  if (g.state === 'chase') {
    g.pulseT = (g.pulseT || 0) + dt;
    if (g.pulseT >= 1.2) { g.pulseT = 0; game.events.push({ type: 'chasePulse' }); }
    if (entitySeesPlayer(game)) {
      g.lastSeen = { x: game.player.x, y: game.player.y };
      g.lostT = 0;
      setCallout(game, 'seen', tileOf(g.lastSeen.x), tileOf(g.lastSeen.y), 'Last seen', 'guess');
    } else {
      g.lostT += dt;
    }
    if (dist(g.x, g.y, game.player.x, game.player.y) / TILE <= E.catchRange) {
      game.status = 'lost';
      game.endKind = 'caught';
      game.endReason = 'It caught you.';
      log(game, 'It caught you.');
      return;
    }
    if (g.lostT > E.loseSightTime) {
      setState(game, 'search');
      const lc = tileOf(g.lastSeen.x);
      const lr = tileOf(g.lastSeen.y);
      const near = tilesNear(game, g, lc, lr, E.searchRadius);
      g.searchPts = pickN(near, E.searchPoints);
      g.timer = 0;
      return;
    }
    g.pathTimer -= dt;
    if (g.pathTimer <= 0 || !g.path.length) {
      g.pathTimer = E.repathTime;
      const target = entitySeesPlayer(game)
        ? { c: tileOf(game.player.x), r: tileOf(game.player.y) }
        : { c: tileOf(g.lastSeen.x), r: tileOf(g.lastSeen.y) };
      const path = bfs(game, g, { c: tileOf(g.x), r: tileOf(g.y) }, target);
      if (path) g.path = path;
    }
    if (g.path.length) walkEntity(game, E.chaseSpeed, dt);
    return;
  }

  if (g.state === 'investigate') {
    const done = g.target ? moveEntityTo(game, { c: tileOf(g.target.x), r: tileOf(g.target.y) }, E.investigateSpeed, dt) : true;
    if (done) {
      g.timer += dt;
      if (g.timer >= E.investigateDwell) {
        g.timer = 0;
        g.target = null;
        setState(game, 'roam');
      }
    }
    return;
  }

  if (g.state === 'search') {
    if (!g.searchPts.length) {
      setState(game, 'roam');
      return;
    }
    const pt = g.searchPts[0];
    const done = moveEntityTo(game, pt, E.searchSpeed, dt);
    if (done) {
      g.timer += dt;
      if (g.timer >= E.searchDwell) {
        g.timer = 0;
        g.searchPts.shift();
      }
    }
    return;
  }

  if (g.state === 'roam') {
    if (!g.roamTarget) g.roamTarget = pickRoamTarget(game);
    if (moveEntityTo(game, g.roamTarget, E.roamSpeed, dt)) g.roamTarget = null;
  }
}

// The player hears the entity walk during a hunt: louder when near, dull through walls.
function entitySteps(game, moved) {
  const g = game.ghost;
  const p = game.player;
  const { stepEvery, hearSteps } = TUNING.sound;
  g.stride = (g.stride || 0) + moved;
  if (g.stride < stepEvery) return;
  g.stride = 0;
  const near = 1 - dTiles(game) / hearSteps;
  if (near <= 0) return;
  const side = Math.max(-1, Math.min(1, (g.x - p.x) / TILE / hearSteps));
  game.events.push({ type: 'entityStep', near, side, muffled: !hasLOS(game, g.x, g.y, p.x, p.y) });
}

// Hunt schedule and the night clock.
function updateHunts(game, dt) {
  const g = game.ghost;
  const { hunts } = game.level.tuning.night;
  if (game.hunt.active) {
    game.hunt.timeLeft -= dt;
    if (game.hunt.timeLeft <= 0) {
      game.hunt.active = false;
      game.nameLocked = false;
      setState(game, 'dormant');
      g.x = g.spawnX;
      g.y = g.spawnY;
      g.path = [];
      g.lodgerHide = null;
      log(game, 'The hunt ends. It goes quiet.');
      game.events.push({ type: 'huntEnd' });
    }
    return;
  }
  if (game.hunt.number < hunts.length && game.time >= hunts[game.hunt.number]) {
    startHunt(game, true);
    log(game, `Hunt ${game.hunt.number} begins. Something has woken.`);
  }
}

// Player: movement, noise, hiding.
function updatePlayer(game, input, dt) {
  const p = game.player;
  const P = TUNING.player;
  input = { ...input };
  // Hide button: follow the route to the nearest hiding place. Any manual move cancels it.
  const manual = !!(input.left || input.right || input.up || input.down || input.stick);
  if (p.route && manual) p.route = null;
  if (p.route && p.route.length) {
    const wp = p.route[0];
    const dx = wp.x - p.x;
    const dy = wp.y - p.y;
    if (Math.hypot(dx, dy) < TUNING.player.routeArrive) p.route.shift();
    else {
      // Walking the route is normal walking: no running, so walking noise.
      input.run = false;
      input.left = dx < -TUNING.player.routeSlack;
      input.right = dx > TUNING.player.routeSlack;
      input.up = dy < -TUNING.player.routeSlack;
      input.down = dy > TUNING.player.routeSlack;
    }
    if (!p.route.length) log(game, 'You are in the hiding place. Stay still.');
  }
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (input.stick) { mx = input.stick.x; my = input.stick.y; } // touch joystick: any direction
  const moving = mx !== 0 || my !== 0;
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
  }
  const speed = (input.run ? P.run : P.walk) * TILE;
  const dx = mx * speed * dt;
  const dy = my * speed * dt;
  const blocked = (x, y) => {
    const R = 8;
    return [[-R, -R], [R, -R], [-R, R], [R, R]].some(([ox, oy]) => {
      const t = ch(game.grid, tileOf(x + ox), tileOf(y + oy));
      return t === '#' || t === 'T' || t === 'F' || isShut(game, tileOf(x + ox), tileOf(y + oy));
    });
  };
  if (!blocked(p.x + dx, p.y)) p.x += dx;
  if (!blocked(p.x, p.y + dy)) p.y += dy;
  p.moving = moving;
  p.mic = !!input.talk;
  if (moving) {
    p.stepT += dt;
    const gap = input.run ? TUNING.player.footstepRun : TUNING.player.footstepWalk;
    if (p.stepT >= gap) { p.stepT = 0; game.events.push({ type: 'footstep' }); }
  }

  const tile = game.grid[tileOf(p.y)][tileOf(p.x)];
  const lodgerTaken = game.ghost.lodgerHide && game.ghost.lodgerHide[0] === tileOf(p.x) && game.ghost.lodgerHide[1] === tileOf(p.y);
  p.inHide = tile === 'H';
  p.hidden = p.inHide && !lodgerTaken;

  // Noise: standing still is silent. Talking and tools make noise.
  // Footstep loudness: the floor scales it; a running machine in the room hides it (0).
  const mod = stepNoiseMod(game);
  if (p.mic) makeNoise(game, P.talkNoise, 'talk');
  else if (moving && input.run) { if (mod > 0) makeNoise(game, P.runNoise * mod, 'run'); else { game.noise = 0; game.noiseKind = 'still'; } }
  else if (moving) { if (mod > 0) makeNoise(game, P.walkNoise * mod, 'walk'); else { game.noise = 0; game.noiseKind = 'still'; } }
  else { game.noise = 0; game.noiseKind = 'still'; }
}

function updateHint(game) {
  const g = game.ghost;
  const p = game.player;
  if (game.paused) return 'Paused. Press P to continue.';
  const near = game.evSpots.filter((s) => spotRevealed(game, s) && dist(p.x / TILE, p.y / TILE, s.c + 0.5, s.r + 0.5) <= TUNING.spots.examineRange);
  if (near.length && game.status === 'playing') {
    return near.some((s) => canRecord(game, s.ev))
      ? 'Something is here. Stand still and press X for three seconds.'
      : 'Something is here, but you can record it only after the next hunt. Remember this spot.';
  }
  if (game.status !== 'playing') return 'The night is over. Start a new night to play again.';
  if (g.state === 'warning') return 'Something has woken. It cannot hear or see you for a few seconds.';
  if (g.state === 'chase') return p.hidden ? 'It is searching for you.' : 'It sees you. Break line of sight or find a hiding place.';
  if (p.hidden) return 'You are hidden. Stay still. Standing still is silent.';
  if (game.hunt.active && g.state === 'investigate') return 'It heard something. Stop moving and keep quiet.';
  if (game.hunt.active && g.state === 'search') return 'It is searching near where it last saw you.';
  if (game.hunt.active) return 'Walking is quiet. Running and talking are loud.';
  const { minTypes, minTime } = game.level.tuning.naming;
  const types = Object.values(game.found).filter(Boolean).length;
  if (types >= minTypes) return game.time >= minTime ? 'You can name it now. Choose a suspect in the casebook.' : 'You have enough to name it. Stay alive until naming opens.';
  if (types >= typesAllowed(game)) return 'You can record more after the next hunt. Find a hiding place close by.';
  return 'Quiet hours. Switch on a tool and search the rooms for its evidence.';
}

// Flavour text per evidence type. None of them names the tool.
export const ROOM_HINT = {
  COLD: 'Cold air hangs low by the hearth and the grates. Look down there.',
  BENT: 'Candle flames lean toward one wall in this room. Check the lamp-lit walls.',
  WET: 'Damp prints have crossed this floor and stopped. Check the boards near the doorway.',
  STOP: 'The clocks in this room have stopped. Check near the timepieces.',
  KNOCK: 'Something here answers knocks from inside the wall. Check the plaster.',
  SALT: 'A pale bloom gathers along the floor edges. Check the skirting boards.',
};

// Each level may have its own hint text; Hollow House uses ROOM_HINT.
const hintFor = (game, ev) => (game.level.roomHints || ROOM_HINT)[ev];

// On entering a room that holds evidence the player can record now, show one faint hint for it.
function updateRoomHint(game, dt) {
  const p = game.player;
  const idx = roomIndexAt(game, tileOf(p.x), tileOf(p.y));
  if (idx !== game.roomIdx) {
    game.roomIdx = idx;
    if (idx >= 0 && !game.roomHinted[idx]) {
      const rm = game.level.rooms[idx];
      const s = game.evSpots.find((sp) => sp.ev && !sp.examined && canRecord(game, sp.ev) &&
        sp.c >= rm.c && sp.c < rm.c + rm.w && sp.r >= rm.r && sp.r < rm.r + rm.h);
      if (s) {
        game.roomHinted[idx] = true;
        game.roomHint = hintFor(game, s.ev);
        game.roomHintT = 6;
        log(game, `Hint: ${hintFor(game, s.ev)}`);
      }
    }
  }
  if (game.roomHintT > 0) {
    game.roomHintT -= dt;
    if (game.roomHintT <= 0) game.roomHint = '';
  }
}

// One simulation step. input = {up,down,left,right,run,talk, stick:{x,y} or null, actions:[...]}.
export function step(game, input, dt) {
  if (game.status !== 'playing' || game.paused) return;
  game.time += dt;
  updateShutters(game);
  const mark = Math.floor(game.time / 5);
  if (mark !== game.tickMark) { game.tickMark = mark; game.events.push({ type: 'tick' }); }

  for (const a of input.actions || []) {
    if (a === 'flash') toggleFlash(game);
    else if (a === 'door') toggleNearestDoor(game);
    else if (a === 'hide') startHide(game);
    else if (a === 'examine') startExamine(game);
    else if (a === 'knock') knock(game);
    else if (a === 'tray') placeTray(game);
    else if (game.tools[a] !== undefined) {
      game.tools[a] = !game.tools[a];
      game.events.push({ type: 'switch' });
      log(game, `${TOOLS.find((t) => t.key === a).label} ${game.tools[a] ? 'on' : 'off'}.`);
    }
  }

  // Lamp is forced off during a Tallowman drain.
  if (game.time < game.lampLockedUntil) game.player.flash = false;

  updatePlayer(game, input, dt);
  updateExamine(game, dt);
  updateRoomHint(game, dt);
  updateLamp(game, dt);
  updateHunts(game, dt);
  const { x, y } = game.ghost;
  updateEntity(game, dt);
  entitySteps(game, dist(x, y, game.ghost.x, game.ghost.y) / TILE);
  updateVisibility(game);
  applyTools(game);

  // Dawn: if the entity was not named, the night is lost.
  if (game.status === 'playing' && game.time >= game.level.tuning.night.length) {
    if (!game.identified) {
      game.status = 'lost';
      game.endKind = 'dawn';
      game.endReason = 'Dawn came and you had not named it.';
      log(game, 'Dawn. You did not name the entity.');
    }
  }

  game.hint = updateHint(game);
}

function knock(game) {
  const g = game.ghost;
  game.toolUsedAt.knock = game.time;
  const answer = hasEv(g, 'KNOCK') && dTiles(game) <= TUNING.evidence.knockRange;
  game.events.push({ type: 'knock', answer });
  if (answer) {
    log(game, 'A knock comes back from inside the wall.');
  } else {
    log(game, 'Knock. Silence.');
  }
  makeNoise(game, TUNING.player.knockNoise, 'knock');
}

function placeTray(game) {
  const p = game.player;
  game.toolUsedAt.tray = game.time;
  game.tray = { c: tileOf(p.x), r: tileOf(p.y), marked: false };
  log(game, 'Salt tray placed on the floor.');
  game.events.push({ type: 'tray' });
  makeNoise(game, TUNING.player.trayNoise, 'tray');
}

// Q: open or shut the nearest door. Shutting is refused if anyone stands in the doorway,
// so a door never closes on a person. Anyone next to a shut door can open it again.
function stepNoiseMod(game) {
  const idx = roomIndexAt(game, tileOf(game.player.x), tileOf(game.player.y));
  if (idx < 0) return 1;
  const rm = game.level.rooms[idx];
  if (machineOn(game.level, rm.id, game.time)) return 0;
  return floorNoise(rm.floor);
}

// Shutters: open for part of each period. A shutter closes only when nobody is at or next to it.
function updateShutters(game) {
  for (const s of game.level.shutters) {
    const want = shutterWantsOpen(s, game.time);
    const cur = game.grid[s.r][s.c] !== '#';
    if (want && !cur) game.grid[s.r][s.c] = '.';
    else if (!want && cur) {
      const p = game.player;
      const near = dist(p.x / TILE, p.y / TILE, s.c + 0.5, s.r + 0.5) <= 1.5;
      const inCell = tileOf(game.ghost.x) === s.c && tileOf(game.ghost.y) === s.r;
      if (!near && !inCell) game.grid[s.r][s.c] = '#';
    }
  }
}

function toggleNearestDoor(game) {
  const p = game.player;
  const g = game.ghost;
  let best = null;
  let bd = Infinity;
  for (const [c, r] of game.level.doors) {
    if (game.level.shutters.some((s) => s.c === c && s.r === r)) continue; // shutters move on their own
    const d = dist(p.x / TILE, p.y / TILE, c + 0.5, r + 0.5);
    if (d < bd) { bd = d; best = { c, r }; }
  }
  if (!best || bd > TUNING.door.interactRange) {
    log(game, 'No door close enough.');
    return;
  }
  if (game.locked === `${best.c},${best.r}`) { log(game, 'That door is locked tonight.'); return; }
  const k = doorKey(best.c, best.r);
  if (isShut(game, best.c, best.r)) {
    delete game.shut[k];
    log(game, 'Door opened.');
    game.events.push({ type: 'door', c: best.c, r: best.r });
    doorHeard(game, best.c, best.r);
    return;
  }
  const occupied =
    (tileOf(p.x) === best.c && tileOf(p.y) === best.r) ||
    (tileOf(g.x) === best.c && tileOf(g.y) === best.r);
  if (occupied) {
    log(game, 'Someone is in the doorway. It stays open.');
    return;
  }
  game.shut[k] = true;
  log(game, 'Door shut.');
  game.events.push({ type: 'door', c: best.c, r: best.r });
  doorHeard(game, best.c, best.r);
}

// X: start examining the nearest spot that is showing its ring. It takes examineTime seconds
// of standing still, and makes a little noise while it goes on.
function startExamine(game) {
  if (game.examining) return;
  const p = game.player;
  let best = null;
  let bd = Infinity;
  for (const s of game.evSpots) {
    if (!spotRevealed(game, s)) continue;
    const d = dist(p.x / TILE, p.y / TILE, s.c + 0.5, s.r + 0.5);
    if (d < bd) { bd = d; best = s; }
  }
  if (!best || bd > TUNING.spots.examineRange) {
    log(game, 'Nothing to examine here.');
    return;
  }
  if (!canRecord(game, best.ev)) {
    log(game, 'You can record this only after the next hunt. Remember where it is.');
    return;
  }
  game.examining = { spot: best, t: 0, noiseT: 0 };
  log(game, 'Examining. Stand still.');
}

// Runs each frame after movement. Moving, leaving the ring, or turning the tool off stops it.
function updateExamine(game, dt) {
  const ex = game.examining;
  if (!ex) return;
  const p = game.player;
  const s = ex.spot;
  if (game.status !== 'playing' || p.moving || !spotRevealed(game, s) ||
      dist(p.x / TILE, p.y / TILE, s.c + 0.5, s.r + 0.5) > TUNING.spots.examineRange) {
    game.examining = null;
    log(game, 'Examination stopped.');
    return;
  }
  ex.t += dt;
  ex.noiseT -= dt;
  game.noise = Math.min(1, TUNING.spots.examineNoise / TUNING.player.runNoise);
  game.noiseKind = 'examine';
  if (ex.noiseT <= 0) {
    ex.noiseT = 1;
    makeNoise(game, TUNING.spots.examineNoise, 'examine');
    game.noiseKind = 'examine';
  }
  if (ex.t >= TUNING.spots.examineTime) {
    game.examining = null;
    finishExamine(game, s);
  }
}

function finishExamine(game, s) {
  s.examined = true;
  found(game, s.ev, s.c, s.r);
}

// Player route to the nearest hiding place. Shut doors block the route.
function startHide(game) {
  const p = game.player;
  const from = { c: tileOf(p.x), r: tileOf(p.y) };
  const key = (c, r) => c + ',' + r;
  const prev = new Map([[key(from.c, from.r), null]]);
  const q = [from];
  let goal = null;
  for (let head = 0; head < q.length && !goal; head++) {
    const cur = q[head];
    if (game.grid[cur.r][cur.c] === 'H' && !(cur.c === from.c && cur.r === from.r)) { goal = cur; break; }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = cur.c + dc;
      const nr = cur.r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      if (solidFor({ passLow: false }, game.grid[nr][nc]) || isShut(game, nc, nr)) continue;
      if (prev.has(key(nc, nr))) continue;
      prev.set(key(nc, nr), cur);
      q.push({ c: nc, r: nr });
    }
  }
  if (!goal) {
    if (game.grid[from.r][from.c] === 'H') log(game, 'You are already in a hiding place.');
    else log(game, 'No hiding place within reach.');
    return;
  }
  const route = [];
  let node = goal;
  while (node && !(node.c === from.c && node.r === from.r)) {
    route.unshift(centerOf(node.c, node.r));
    node = prev.get(key(node.c, node.r));
  }
  p.route = route;
  log(game, 'Going to the nearest hiding place.');
}
