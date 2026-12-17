import { TOOLS, EVIDENCE } from '../game.js';
import { Icon } from './icons.jsx';

const ACTIONS = [
  { key: 'flash', label: 'Lamp', num: 'F', does: 'Long beam', help: 'Lets you see the entity from further away. It does not find evidence.' },
  { key: 'door', label: 'Door', num: 'Q', does: 'Open or shut', help: 'The nearest door. Shut, it blocks the entity\'s view and slows it down.' },
  { key: 'examine', label: 'Examine', num: 'X', does: 'Stand still', help: 'Stand beside a mint ring and keep still for three seconds to record it.' },
  { key: 'hide', label: 'Hide', num: 'H', does: 'Nearest place', help: 'Walks you to the nearest hiding place. Keep still there until the hunt ends.' },
];

export const helpFor = (key) => [...TOOLS, ...ACTIONS].find((t) => t.key === key);

// What a tool senses right now. This means the entity is close; it is not recorded evidence.
const sensing = (t, h) =>
  (t.key === 'thermal' && h.readings.cold && 'Cold air close by') ||
  (t.key === 'lantern' && h.readings.lantern && 'Flame bending') ||
  (t.key === 'watch' && h.readings.watch && 'Watch stopped') ||
  '';

// The bell board: one plate per tool, labelled with the evidence it finds.
export function Board({ h, onUse, onAsk }) {
  // A mouse click drops focus, so Space or Enter does not press the plate again while walking.
  const dropFocus = (e) => { if (e.detail) e.target.closest('button')?.blur(); };
  // Pointing at a plate, or reaching it with Tab, shows its help line. A finger gets it on first use instead.
  const ask = (key) => ({
    onPointerEnter: (e) => { if (e.pointerType === 'mouse') onAsk(key); },
    onPointerLeave: () => onAsk(null),
    onFocus: (e) => { if (e.target.matches(':focus-visible')) onAsk(key); },
    onBlur: () => onAsk(null),
  });
  const ready = h.prompt?.split(' · ')[0];
  return (
    <div className="board" onClick={dropFocus}>
      <div className="plates" role="group" aria-label="Tools">
        {TOOLS.map((t) => {
          const toggle = t.kind === 'toggle';
          const on = toggle ? !!h.tools[t.key] : h.inUse[t.key];
          const sense = sensing(t, h);
          const found = !!h.found[t.ev];
          return (
            <button
              key={t.key}
              className={`plate ${on ? 'is-on' : ''} ${found ? 'is-found' : ''} ${sense ? 'is-sensing' : ''}`}
              onClick={() => onUse(t.key)}
              {...ask(t.key)}
              aria-label={`${t.label}, key ${t.num}. Finds ${EVIDENCE[t.ev]}${found ? ', found' : ''}${sense ? `. ${sense}` : ''}`}
              aria-pressed={toggle ? on : undefined}
            >
              <span className="plate-top">
                <kbd>{t.num}</kbd>
                <Icon name={t.ev} size={26} />
                <span className="bell"><Icon name="bell" size={18} /></span>
              </span>
              <span className="plate-name">{t.short}</span>
              <span className="plate-ev">{sense || (found ? `${EVIDENCE[t.ev]} ✓` : EVIDENCE[t.ev])}</span>
            </button>
          );
        })}
      </div>
      <div className="plates acts" role="group" aria-label="Actions">
        {ACTIONS.map((a) => {
          const on = a.key === 'flash' && h.flash;
          return (
            <button
              key={a.key}
              className={`plate act-${a.key} ${on ? 'is-on' : ''} ${ready === a.num ? 'is-ready' : ''}`}
              onClick={() => onUse(a.key)}
              {...ask(a.key)}
              aria-label={`${a.label}, key ${a.num}. ${a.does}`}
              aria-pressed={a.key === 'flash' ? !!h.flash : undefined}
            >
              <span className="plate-top">
                <kbd>{a.num}</kbd>
                <Icon name={a.key} size={26} />
              </span>
              <span className="plate-name">{a.label}</span>
              <span className="plate-ev">{a.key === 'flash' && h.lampLocked ? 'Battery drained' : a.does}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
