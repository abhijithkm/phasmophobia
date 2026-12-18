// Builds a new floor plan for a place every night. The place keeps its rooms, furniture, floors and
// special rule; room shapes, doorways, furniture, hiding places and evidence spots all move.
// Every plan keeps these promises, so a night is never unfair:
//   - every free floor cell can be reached, also while a shutter is closed
//   - every room has at least two ways out
//   - places that lock a door still have one that can be locked without cutting anything off
import { lockCandidates, reachableCells } from './rules.js';
import { random } from '../random.js';

const MIN_W = 6;
const MIN_H = 4;
const TRIES = 60;

const K = (c, r) => `${c},${r}`;
const rand = (n) => Math.floor(random() * n);
const between = (a, b) => a + rand(b - a + 1);
const pick = (list) => list[rand(list.length)];
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const area = (o) => o.w * o.h;
const cellsOf = (b) => {
  const out = [];
  for (let r = b.r; r < b.r + b.h; r++) for (let c = b.c; c < b.c + b.w; c++) out.push([c, r]);
  return out;
};

// Splits the building into `count` rooms with one wall tile between them. Returns null if it gets stuck.
function splitRooms(cols, rows, count) {
  const boxes = [{ c: 1, r: 1, w: cols - 2, h: rows - 2 }];
  while (boxes.length < count) {
    const options = boxes.filter((b) => b.w > MIN_W * 2 || b.h > MIN_H * 2).sort((a, b) => area(b) - area(a));
    if (!options.length) return null;
    const b = options[random() < 0.75 ? 0 : rand(options.length)];
    const canV = b.w > MIN_W * 2;
    const canH = b.h > MIN_H * 2;
    const vertical = canV && (!canH || random() < b.w / (b.w + b.h * 1.4));
    boxes.splice(boxes.indexOf(b), 1);
    if (vertical) {
      const w = between(MIN_W, b.w - MIN_W - 1);
      boxes.push({ ...b, w }, { ...b, c: b.c + w + 1, w: b.w - w - 1 });
    } else {
      const h = between(MIN_H, b.h - MIN_H - 1);
      boxes.push({ ...b, h }, { ...b, r: b.r + h + 1, h: b.h - h - 1 });
    }
  }
  return boxes;
}

// Wall cells where a doorway would join rooms a and b.
function doorwaysBetween(a, b) {
  const out = [];
  for (const [p, q] of [[a, b], [b, a]]) {
    if (p.c + p.w + 1 === q.c) for (let r = Math.max(p.r, q.r); r < Math.min(p.r + p.h, q.r + q.h); r++) out.push([p.c + p.w, r]);
    if (p.r + p.h + 1 === q.r) for (let c = Math.max(p.c, q.c); c < Math.min(p.c + p.w, q.c + q.w); c++) out.push([c, p.r + p.h]);
  }
  return out;
}

// One doorway per pair of rooms: first enough to join everything, then loops, so no room is a dead end.
function placeDoors(rooms) {
  const links = [];
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const at = doorwaysBetween(rooms[i], rooms[j]);
    if (at.length) links.push({ i, j, at });
  }
  const group = rooms.map((_, i) => i);
  const degree = rooms.map(() => 0);
  const used = new Set();
  const use = (l) => { used.add(l); degree[l.i]++; degree[l.j]++; };
  for (const l of shuffle(links)) {
    const [a, b] = [group[l.i], group[l.j]];
    if (a === b) continue;
    use(l);
    group.forEach((g, k) => { if (g === b) group[k] = a; });
  }
  if (new Set(group).size > 1) return null;
  for (const l of shuffle(links)) if (!used.has(l) && (degree[l.i] < 2 || degree[l.j] < 2)) use(l);
  for (const l of shuffle(links)) if (!used.has(l) && used.size < rooms.length + 1) use(l);
  if (degree.some((d) => d < 2)) return null;
  return [...used].map((l) => pick(l.at));
}

// True if the free cells of a room are all joined to each other.
function joined(free) {
  const first = free.values().next().value;
  if (!first) return false;
  const seen = new Set([first]);
  const queue = [first];
  while (queue.length) {
    const [c, r] = queue.pop().split(',').map(Number);
    for (const k of [K(c + 1, r), K(c - 1, r), K(c, r + 1), K(c, r - 1)]) if (free.has(k) && !seen.has(k)) { seen.add(k); queue.push(k); }
  }
  return seen.size === free.size;
}

// Puts a room's own furniture in new positions. A piece that cannot fit is left out.
function furnish(room, pieces, keepClear) {
  const free = new Set(cellsOf(room).map(([c, r]) => K(c, r)));
  const placed = [];
  for (const piece of [...pieces].sort((a, b) => area(b) - area(a))) {
    // Long pieces (seat rows, counters, shelves) are cut to the room.
    const w = Math.min(piece.w, Math.max(1, room.w - 2));
    const h = Math.min(piece.h, Math.max(1, room.h - 2));
    const spots = [];
    for (let y = room.r; y <= room.r + room.h - h; y++) for (let x = room.c; x <= room.c + room.w - w; x++) {
      const atWall = x === room.c || x + w === room.c + room.w || y === room.r;
      // Tall pieces stand against a wall, unless they are big enough to be the centre of the room.
      const wantsWall = piece.tall && w * h < 6;
      spots.push({ x, y, score: (wantsWall === atWall ? 0 : 1) + random() * 0.9 });
    }
    spots.sort((a, b) => a.score - b.score);
    for (const { x, y } of spots) {
      const cells = cellsOf({ c: x, r: y, w, h }).map(([c, r]) => K(c, r));
      if (cells.some((k) => !free.has(k) || keepClear.has(k))) continue;
      // Leave a gap to other furniture, so pieces read as separate and there is room to walk between them.
      if (placed.some((p) => x <= p.x + p.w && x + w >= p.x && y <= p.y + p.h && y + h >= p.y)) continue;
      const rest = new Set(free);
      cells.forEach((k) => rest.delete(k));
      if (!joined(rest)) continue;
      cells.forEach((k) => free.delete(k));
      placed.push({ ...piece, x, y, w, h });
      break;
    }
  }
  return { placed, free };
}

function build(base) {
  const cols = 30;
  const rows = 17;
  const boxes = splitRooms(cols, rows, base.rooms.length);
  if (!boxes) return null;
  // Rooms keep roughly their size order, so the big pieces land in big rooms, with some variety.
  const bySize = [...base.rooms].sort((a, b) => area(b) * (0.75 + random() * 0.5) - area(a) * (0.75 + random() * 0.5));
  boxes.sort((a, b) => area(b) - area(a));
  const boxFor = new Map(bySize.map((rm, i) => [rm.id, boxes[i]]));
  const rooms = base.rooms.map((rm) => ({ ...rm, ...boxFor.get(rm.id) }));

  const doors = placeDoors(rooms);
  if (!doors) return null;
  const doorSteps = new Set(doors.flatMap(([c, r]) => [K(c + 1, r), K(c - 1, r), K(c, r + 1), K(c, r - 1)]));

  const furniture = [];
  const hidingObjs = [];
  const evidenceSpots = [];
  const open = []; // one list of plain floor cells per room
  const biggest = rooms.reduce((a, b) => (area(b) > area(a) ? b : a));
  for (const rm of rooms) {
    const { placed, free } = furnish(rm, base.furniture.filter((f) => f.room === rm.id), doorSteps);
    if (!placed.length) return null;
    furniture.push(...placed);
    const floor = shuffle([...free]).filter((k) => !doorSteps.has(k)).map((k) => k.split(',').map(Number));
    const atEdge = ([c, r]) => (c === rm.c || c === rm.c + rm.w - 1) + (r === rm.r || r === rm.r + rm.h - 1);
    for (const h of base.hidingObjs.filter((x) => x.room === rm.id)) {
      // A corner if there is one, otherwise a wall.
      const at = floor.find((p) => atEdge(p) === 2) || floor.find((p) => atEdge(p) === 1);
      if (!at) return null;
      hidingObjs.push({ ...h, c: at[0], r: at[1] });
      floor.splice(floor.indexOf(at), 1);
    }
    const farFromHide = ([c, r]) => hidingObjs.every((h) => Math.hypot(h.c - c, h.r - r) >= 2);
    const needed = rooms.length < 7 && rm === biggest ? 2 : 1;
    for (let n = 0; n < needed; n++) {
      const at = floor.find((p) => farFromHide(p) && evidenceSpots.every(([c, r]) => Math.hypot(c - p[0], r - p[1]) >= 4));
      if (!at) return null;
      evidenceSpots.push(at);
      floor.splice(floor.indexOf(at), 1);
    }
    if (!floor.length) return null;
    open.push(floor);
  }

  // Windows sit in the top wall, over whichever rooms are there tonight.
  const top = shuffle(rooms.filter((rm) => rm.r === 1));
  const windows = base.windows.slice(0, top.length).map((w, i) => ({ ...w, w: Math.min(w.w, top[i].w), c: between(top[i].c, top[i].c + top[i].w - Math.min(w.w, top[i].w)) }));

  const [a, b] = shuffle(open.map((_, i) => i));
  const level = {
    ...base,
    rooms,
    doors,
    furniture,
    hidingObjs,
    hiding: hidingObjs.map((h) => [h.c, h.r]),
    evidenceSpots,
    windows,
    shutters: [],
    start: { x: open[a][0][0], y: open[a][0][1] },
    entity: { x: open[b][0][0], y: open[b][0][1] },
  };

  const solid = furniture.reduce((n, f) => n + area(f), 0);
  const total = rooms.reduce((n, rm) => n + area(rm), 0) - solid + doors.length;
  if (reachableCells(level).size !== total) return null;

  // A shutter takes over a doorway that can close without cutting anything off.
  for (const s of base.shutters) {
    const at = shuffle(doors).find(([c, r]) => reachableCells(level, { blockedDoor: K(c, r) }).size === total - 1);
    if (!at) return null;
    level.shutters.push({ ...s, c: at[0], r: at[1] });
  }
  if (base.lockable && !lockCandidates(level).length) return null;
  return level;
}

// A new plan for this place. If no plan works out, the hand-made one is used.
export function generateLevel(base) {
  for (let i = 0; i < TRIES; i++) {
    const level = build(base);
    if (level) return level;
  }
  return base;
}
