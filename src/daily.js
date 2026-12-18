// The nightly challenge: one night a day, the same for everyone. The date picks the place,
// the floor plan, the locked door and the entity; the weekday picks how hard the place is. Each player gets one try, kept in this browser.
import { createGame, LEVELS } from './game.js';
import { withSeed } from './random.js';
import { clockText } from './ui/clock.js';

const KEY = 'hollow-house-nightly';
const FIRST = Date.UTC(2026, 11, 18); // challenge 1
const DAY = 86400000;
// Place by weekday, Sunday first: easiest on Monday, hardest on Saturday when there is more time.
const BY_WEEKDAY = [1, 0, 1, 2, 3, 2, 4];
export const SITE = 'https://hollowhouse.abhijithkm.space/';

// Today by the player's own calendar, so a new challenge starts at their midnight.
export function today(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { key, number: Math.round((Date.UTC(y, m, d) - FIRST) / DAY) + 1, place: BY_WEEKDAY[now.getDay()] };
}

export function msToNext(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next - now;
}

export function createNightly(day = today()) {
  const game = withSeed(`hollow-house-${day.key}`, () => createGame(day.place));
  game.nightly = day;
  return game;
}

function load() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY));
    return saved && typeof saved.days === 'object' && saved.days ? saved : { days: {} };
  } catch {
    return { days: {} };
  }
}

function save(data) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage can be blocked; the game still works */
  }
}

export const nightlyResult = (day = today()) => load().days[day.key] || null;

// Saved as soon as the night starts, so leaving and coming back does not give a second try.
// The finished result replaces it.
export function saveNightly(day, result) {
  const data = load();
  data.days[day.key] = { ...result, number: day.number };
  save(data);
}

// Wins in a row, counting back from today, or from yesterday if today is not played yet.
export function streak(day = today()) {
  const { days } = load();
  const [y, m, d] = day.key.split('-').map(Number);
  let n = 0;
  for (let back = days[day.key] ? 0 : 1; ; back++) {
    const key = today(new Date(y, m - 1, d - back)).key;
    if (days[key]?.end !== 'won') return n;
    n++;
  }
}

// A finished night as saved. `found` counts the entity's own evidence the player recorded.
export const resultOf = (g) => ({
  end: g.status === 'won' ? 'won' : g.endKind || 'dawn',
  time: g.time,
  hunt: g.hunt.number || 0,
  found: g.ghost.ev.filter((k) => g.found[k]).length,
  wrong: g.wrongNames,
  level: g.levelIndex,
});

export function headline(r) {
  const level = LEVELS[r.level];
  return {
    won: `Named it at ${clockText(r.time, level.tuning.night.length)}`,
    caught: r.hunt ? `Caught in hunt ${r.hunt}` : 'Caught',
    wrong: 'Two wrong names',
    dawn: 'Dawn came first',
    left: 'Left before dawn',
  }[r.end] || 'Dawn came first';
}

// The text people paste into a chat. It never names the entity.
export function shareText(r) {
  const level = LEVELS[r.level];
  const ev = r.end === 'left' ? '' : `\nEvidence ${'🟩'.repeat(r.found)}${'⬛'.repeat(3 - r.found)}${r.wrong ? `  Wrong names ${r.wrong}` : ''}`;
  return `Hollow House nightly #${r.number}\n${level.name}\n${r.end === 'won' ? '🕯️' : '💀'} ${headline(r)}${ev}\n${SITE}`;
}

// What to tell the player after sharing.
export const SHARED = {
  copied: 'Copied. Paste it into a chat.',
  shared: 'Shared.',
  cancelled: '',
  failed: 'Could not copy. Your browser blocked it.',
};

// Phones open the share sheet. Elsewhere the text is copied.
export async function share(r) {
  const text = shareText(r);
  try {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
      return 'shared';
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch (e) {
    return e?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
