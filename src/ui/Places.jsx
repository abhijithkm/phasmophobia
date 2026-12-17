import { useEffect, useRef, useState } from 'react';
import { LEVELS } from '../game.js';
import { drawPlan } from '../render.js';
import { clockText } from './clock.js';

const GRADE = ['Easiest', 'Easy', 'Fair', 'Hard', 'Hardest'];

const watchFor = (lv) => [
  lv.fog && 'Fog shortens how far you and it can see.',
  lv.rooms.some((r) => r.floor === 'boards') && 'Bare boards make your steps louder.',
  lv.machines.length > 0 && 'Running machines hide your footsteps.',
  lv.shutters.length > 0 && 'The dome shutter opens and closes a way through.',
  lv.lockable && 'One door is locked each night.',
].filter(Boolean);

// Opening screen: choose a place and see its real floor plan before going in.
export function Places({ current, canReturn, onReturn, onStart }) {
  const [i, setI] = useState(current);
  const plan = useRef(null);
  const lv = LEVELS[i];
  useEffect(() => { drawPlan(plan.current, i); }, [i]);
  const notes = watchFor(lv);
  return (
    <div className="places" role="dialog" aria-modal="true" aria-label="Choose a place">
      <div className="places-in">
        <header>
          <h1>Hollow House</h1>
          <p>Something is in the building. Work out what it is before six.</p>
        </header>
        <ul className="place-list">
          {LEVELS.map((p, n) => (
            <li key={p.id}>
              <button className={`place ${n === i ? 'is-picked' : ''}`} aria-pressed={n === i} onClick={() => setI(n)} onDoubleClick={() => onStart(n)}>
                <span className="place-name">{p.name}</span>
                <span className="place-grade">{GRADE[n]}</span>
              </button>
            </li>
          ))}
        </ul>
        <figure className="place-plan">
          <canvas ref={plan} role="img" aria-label={`Floor plan of ${lv.name}`} />
        </figure>
        <div className="place-info">
          <p>{lv.blurb}</p>
          <ul>
            <li>You can name it from {clockText(lv.tuning.naming.minTime, lv.tuning.night.length)}.</li>
            {notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
        <div className="place-go">
          {canReturn && <button onClick={onReturn}>Back to the night</button>}
          <button className="primary big" autoFocus onClick={() => onStart(i)}>Start the night</button>
        </div>
      </div>
    </div>
  );
}
