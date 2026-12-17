// Level rules that do not depend on the game state: floor noise, machine timing,
// shutter timing, and which doors may be locked without cutting off a needed cell.

// Footstep loudness per floor. Floors not listed are 1 (the level-one floors are all 1).
export const FLOOR_NOISE = { boards: 1.6, carpet: 0.4 };
export const floorNoise = (floor) => FLOOR_NOISE[floor] ?? 1;

// A machine is running while (t mod period) is inside its on-window. Running machines hide footsteps in their room.
export function machineOn(level, roomId, t) {
  const m = (level.machines || []).find((x) => x.room === roomId);
  if (!m) return false;
  const ph = t % m.period;
  return ph >= m.on[0] && ph < m.on[1];
}

// A shutter is open for the first openFor seconds of each period.
export const shutterWantsOpen = (s, t) => t % s.period < s.openFor;

const K = (c, r) => `${c},${r}`;
// Positions may come as {c, r} or {x, y} objects, or as [c, r] pairs (the game's level shape).
const pos = (o) => (Array.isArray(o) ? o : [o.c ?? o.x, o.r ?? o.y]);

// Walkable cells from the level data, with doors, furniture and optional blocked cells removed.
export function reachableCells(level, { blockedDoor = null, shutterClosed = false } = {}) {
  const cell = new Set();
  for (const m of level.rooms) for (let r = m.r; r < m.r + m.h; r++) for (let c = m.c; c < m.c + m.w; c++) cell.add(K(c, r));
  const doors = new Set(level.doors.map(([c, r]) => K(c, r)));
  const solid = new Set();
  for (const f of level.furniture) for (let r = f.y; r < f.y + f.h; r++) for (let c = f.x; c < f.x + f.w; c++) solid.add(K(c, r));
  const shut = new Set((level.shutters || []).map((s) => K(s.c, s.r)));
  const ok = (k) => (cell.has(k) || doors.has(k)) && !solid.has(k) && k !== blockedDoor && !(shutterClosed && shut.has(k));
  const [sc, sr] = pos(level.start);
  const start = K(sc, sr);
  const seen = new Set([start]);
  const q = [[sc, sr]];
  while (q.length) {
    const [c, r] = q.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = K(c + dc, r + dr);
      if (!seen.has(k) && ok(k)) { seen.add(k); q.push([c + dc, r + dr]); }
    }
  }
  return seen;
}

// Cells that must stay reachable: evidence spots, hiding places and the entity's start.
export const neededCells = (level) => [
  ...level.evidenceSpots.map((s) => K(...pos(s))),
  ...level.hiding.map((h) => K(...pos(h))),
  K(...pos(level.entity)),
];

const cache = new WeakMap(); // by level object: every night has its own plan
// Doors that may be locked: every needed cell is still reachable with the door locked,
// both with shutters open and with shutters closed.
export function lockCandidates(level) {
  if (cache.has(level)) return cache.get(level);
  const needed = neededCells(level);
  const ok = (seen) => needed.every((k) => seen.has(k));
  const out = [];
  for (const [c, r] of level.doors) {
    if ((level.shutters || []).some((s) => s.c === c && s.r === r)) continue; // a shutter would reopen a lock
    const k = K(c, r);
    if (ok(reachableCells(level, { blockedDoor: k, shutterClosed: false })) &&
        ok(reachableCells(level, { blockedDoor: k, shutterClosed: true }))) out.push([c, r]);
  }
  cache.set(level, out);
  return out;
}
