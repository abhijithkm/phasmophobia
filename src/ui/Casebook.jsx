import { useState } from 'react';
import { GHOSTS, EVIDENCE, TOOLS } from '../game.js';
import { EV_ORDER, Icon } from './icons.jsx';
import { clockText } from './clock.js';

export const fits = (ghost, found) => Object.entries(found).every(([k, v]) => !v || ghost.ev.includes(k));

// Evidence slots: filled, open, or locked until a hunt is over.
function Slots({ h, startTypes }) {
  const got = EV_ORDER.filter((k) => h.found[k]);
  return (
    <ol className="slots" aria-label="Evidence recorded">
      {[0, 1, 2].map((i) => {
        if (got[i]) return <li key={i} className="is-found"><Icon name={got[i]} size={20} />{EVIDENCE[got[i]]}</li>;
        if (i < h.allowed) return <li key={i} className="is-open">Open</li>;
        return <li key={i} className="is-locked">After hunt {i - startTypes + 1}</li>;
      })}
    </ol>
  );
}

export function Casebook({ h, tuning, over, onRuleOut, onName, onClose }) {
  const [picked, setPicked] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const { minTypes, minTime } = tuning.naming;
  const count = Object.values(h.found).filter(Boolean).length;
  const opens = clockText(minTime, tuning.night.length);
  const enough = count >= minTypes;
  const late = h.time >= minTime;
  const ready = enough && late && !h.nameLocked && !over;
  const left = GHOSTS.filter((g) => fits(g, h.found) && !h.ruledOut[g.name]).length;
  const sel = GHOSTS.find((g) => g.name === picked);
  const pick = (name) => { setPicked(name === picked ? null : name); setConfirming(false); };

  return (
    <aside className="casebook" aria-label="Casebook">
      <header className="cb-head">
        <h2>Casebook</h2>
        <span className="cb-left">{left} of {GHOSTS.length} fit</span>
        <button className="cb-close" onClick={onClose}>Close</button>
      </header>
      <Slots h={h} startTypes={tuning.spots.startTypes} />

      <div className="suspects" role="group" aria-label="Suspects and the evidence each one leaves">
        <div className="sus-head" aria-hidden="true">
          <span />
          {EV_ORDER.map((k) => (
            <span key={k} className={h.found[k] ? 'is-found' : ''} title={EVIDENCE[k]}>{TOOLS.find((t) => t.ev === k).num}</span>
          ))}
        </div>
        {GHOSTS.map((g) => {
          const out = !!h.ruledOut[g.name];
          const fit = fits(g, h.found);
          return (
            <button
              key={g.name}
              className={`sus ${out ? 'is-out' : ''} ${fit ? '' : 'is-unfit'} ${picked === g.name ? 'is-picked' : ''}`}
              onClick={() => pick(g.name)}
              aria-pressed={picked === g.name}
              aria-label={`${g.name}. ${g.ev.map((k) => EVIDENCE[k] + (h.found[k] ? ' found' : '')).join(', ')}${out ? '. Ruled out' : ''}${fit ? '' : '. Does not fit the evidence'}`}
            >
              <span className="sus-name">{g.name}</span>
              {EV_ORDER.map((k) => (
                <span key={k} className={`sus-ev ${h.found[k] ? 'is-found' : ''}`}>
                  {g.ev.includes(k) && <Icon name={k} size={20} />}
                </span>
              ))}
            </button>
          );
        })}
      </div>

      <div className="dossier" aria-live="polite">
        {!sel && <p className="muted">Choose a suspect to see its habit, rule it out or name it.</p>}
        {sel && !confirming && (
          <>
            <p><strong>{sel.name}.</strong> {sel.special}</p>
            <div className="row">
              <button onClick={() => onRuleOut(sel.name)}>{h.ruledOut[sel.name] ? 'Put back' : 'Rule out'}</button>
              <button className="primary" disabled={!ready} onClick={() => setConfirming(true)}>Name it</button>
            </div>
          </>
        )}
        {sel && confirming && (
          <>
            <p>
              <strong>Name {sel.name}?</strong>{' '}
              {h.wrongNames ? 'You have been wrong once. Wrong again loses the night.' : 'If you are right, you win. If you are wrong, a hunt starts.'}
            </p>
            <div className="row">
              <button onClick={() => setConfirming(false)}>Not yet</button>
              <button className="primary" disabled={!ready} onClick={() => { onName(sel.name); setConfirming(false); }}>Name {sel.name}</button>
            </div>
          </>
        )}
        {h.nameLocked ? (
          <p className="gate-locked">Wrong name. Survive this hunt before you name again.</p>
        ) : (
          <ul className="gate" aria-label="Before you can name it">
            <li className={enough ? 'is-met' : ''}>{enough ? '✓' : '○'} {minTypes} kinds of evidence</li>
            <li className={late ? 'is-met' : ''}>{late ? '✓' : '○'} {opens} or later</li>
          </ul>
        )}
      </div>

      <section className="log" aria-label="Night log">
        <ol>
          {h.messages.map((m, i) => {
            const [, s, text] = m.match(/^\[(\d+)s\] (.*)$/) || [null, 0, m];
            return <li key={h.messages.length - i}><time>{clockText(Number(s), tuning.night.length).replace(' AM', '')}</time>{text}</li>;
          })}
        </ol>
      </section>
    </aside>
  );
}
