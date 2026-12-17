// Original entities for Hollow House. Each has a unique set of 3 evidence types and one special behaviour.
// Nothing here is taken from Phasmophobia or any other game.

export const EVIDENCE = {
  COLD: 'Cold Ash',
  BENT: 'Bent Light',
  KNOCK: 'Wall Knocks',
  WET: 'Wet Footprints',
  STOP: 'Stopped Clocks',
  SALT: 'Salt Bloom',
};

// Equipment. "toggle" tools switch on and off; "action" tools do something once when used.
// "help" is the line shown the first time a tool is used, and on hover. Keep it under 80 characters.
export const TOOLS = [
  { key: 'thermal', label: 'Thermal reader', short: 'Thermal', ev: 'COLD', num: '1', kind: 'toggle', help: 'Leave it on. Rings mark cold ash. The bell means a cold entity is near.' },
  { key: 'lantern', label: 'Lantern gauge', short: 'Lantern', ev: 'BENT', num: '2', kind: 'toggle', help: 'Leave it on. Rings mark bent light. The bell means the entity bends the flame.' },
  { key: 'knock', label: 'Knock logger', short: 'Knock', ev: 'KNOCK', num: '3', kind: 'action', help: 'Use it once in each room and look for a ring. Loud, so not in a hunt.' },
  { key: 'dust', label: 'Dust torch', short: 'Dust torch', ev: 'WET', num: '4', kind: 'toggle', help: 'Leave it on. Rings mark wet footprints. It also shows fresh prints near you.' },
  { key: 'watch', label: 'Pocket watch', short: 'Watch', ev: 'STOP', num: '5', kind: 'toggle', help: 'Leave it on. Rings mark stopped clocks. The bell means the entity stopped it.' },
  { key: 'tray', label: 'Salt tray', short: 'Salt tray', ev: 'SALT', num: '6', kind: 'action', help: 'Use it once in each room and look for a ring. It works for a few seconds.' },
];

export const ENTITIES = [
  { name: 'Hollow Bride', ev: ['COLD', 'WET', 'STOP'], special: 'Freezes while your lamp beam is on her.' },
  { name: 'Tallowman', ev: ['BENT', 'KNOCK', 'SALT'], special: 'Drains your lamp battery while within 5 tiles.' },
  { name: 'Murmur', ev: ['KNOCK', 'STOP', 'BENT'], special: 'Hears your talking from twice the distance.' },
  { name: 'Stairling', ev: ['WET', 'SALT', 'KNOCK'], special: 'Roams between rooms through doorways, and checks hiding places.' },
  { name: 'Glasswife', ev: ['BENT', 'COLD', 'SALT'], special: 'Sees from 10 tiles instead of 7.' },
  { name: 'Cinder Child', ev: ['COLD', 'SALT', 'STOP'], special: 'Cold reading reaches 6 tiles instead of 4.' },
  { name: 'The Lodger', ev: ['WET', 'STOP', 'BENT'], special: 'Takes one hiding place each hunt. Hiding there does not protect you.' },
  { name: 'Ropewalker', ev: ['COLD', 'KNOCK', 'WET'], special: 'Passes over low furniture, but not tall furniture.' },
];

// Kept for compatibility with game.js and App.jsx.
export const GHOSTS = ENTITIES;

export function evidenceOf(ghost) {
  return ghost.ev;
}
