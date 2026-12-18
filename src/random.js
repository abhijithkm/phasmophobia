// Random numbers for the game. Normally Math.random. While withSeed runs, a seeded generator
// takes over, so the same seed always builds the same night (used by the nightly challenge).
let seeded = null;

export const random = () => (seeded ? seeded() : Math.random());

// mulberry32: small, fast and good enough for floor plans.
function generator(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

export function withSeed(text, build) {
  const before = seeded;
  seeded = generator(hash(text));
  try {
    return build();
  } finally {
    seeded = before;
  }
}
