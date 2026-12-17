// The player's record, kept in this browser only:
// { places: { [levelId]: { nights, wins, best } }, named: { [entityName]: count } }
// `best` is the earliest winning time, in seconds into the night. A night counts only once it is finished.
const KEY = 'hollow-house-record';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

export function loadRecord() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY));
    return {
      places: isObject(saved?.places) ? saved.places : {},
      named: isObject(saved?.named) ? saved.named : {},
    };
  } catch {
    return { places: {}, named: {} };
  }
}

// Adds a finished night. Returns what was new about it, for the result card.
export function recordNight({ levelId, won, time, entity }) {
  const record = loadRecord();
  const old = record.places[levelId] || { nights: 0, wins: 0, best: null };
  const place = { ...old, nights: old.nights + 1 };
  const news = { firstWin: false, bestTime: false, newEntity: false };
  if (won) {
    news.firstWin = !old.wins;
    news.bestTime = old.best !== null && time < old.best;
    news.newEntity = !record.named[entity];
    place.wins = old.wins + 1;
    place.best = old.best === null ? time : Math.min(old.best, time);
    record.named = { ...record.named, [entity]: (record.named[entity] || 0) + 1 };
  }
  record.places = { ...record.places, [levelId]: place };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    /* storage can be blocked; the game still works */
  }
  return { ...news, namedCount: Object.keys(record.named).length };
}
