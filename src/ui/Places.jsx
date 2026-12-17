import { useEffect, useRef, useState } from 'react';
import { createGame, GHOSTS, LEVELS } from '../game.js';
import { loadRecord } from '../record.js';
import { drawPlan } from '../render.js';
import { Portrait } from './Portrait.jsx';
import { clockText } from './clock.js';

const GRADE = ['Easiest', 'Easy', 'Fair', 'Hard', 'Hardest'];

const watchFor = (lv) => [
  lv.fog && 'Fog shortens how far you and it can see.',
  lv.rooms.some((r) => r.floor === 'boards') && 'Bare boards make your steps louder.',
  lv.machines.length > 0 && 'Running machines hide your footsteps.',
  lv.shutters.length > 0 && 'The dome shutter opens and closes a way through.',
  lv.lockable && 'One door is locked each night.',
].filter(Boolean);

const recordText = (r, lv) =>
  !r?.wins
    ? (r?.nights ? 'Not won yet' : 'Not played yet')
    : `Won ${r.wins} of ${r.nights} ${r.nights === 1 ? 'night' : 'nights'}, earliest ${clockText(r.best, lv.tuning.night.length)}`;

// Opening screen: choose a place and see tonight's floor plan. Starting plays exactly that plan.
export function Places({ current, canReturn, onReturn, onStart }) {
  const [i, setI] = useState(current);
  const [record] = useState(loadRecord); // read each time this screen opens
  const namedCount = GHOSTS.filter((g) => record.named[g.name]).length;
  const plan = useRef(null);
  const nights = useRef([]); // one prepared night per place
  const nightAt = (n) => (nights.current[n] ??= createGame(n));
  const lv = LEVELS[i];
  useEffect(() => { drawPlan(plan.current, nightAt(i)); }, [i]);
  const notes = watchFor(lv);
  return (
    <div className="places" role="dialog" aria-modal="true" aria-label="Choose a place">
      <div className="places-in">
        <header>
          <h1>Hollow House</h1>
          <p>Something is in the building. Work out what it is before six. The rooms are never in the same place twice.</p>
        </header>
        <ul className="place-list">
          {LEVELS.map((p, n) => (
            <li key={p.id}>
              <button className={`place ${n === i ? 'is-picked' : ''}`} aria-pressed={n === i} onClick={() => setI(n)} onDoubleClick={() => onStart(n, nightAt(n))}>
                <span className="place-name">{p.name}<small>{recordText(record.places[p.id], p)}</small></span>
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
        <section className="named">
          <h2>Named so far <span>{namedCount} of {GHOSTS.length}</span></h2>
          <ul>
            {GHOSTS.map((g) => (
              <li key={g.name} className={record.named[g.name] ? 'is-named' : ''}>
                <Portrait name={g.name} unknown={!record.named[g.name]} />
                <span>
                  {g.name}
                  <small>{record.named[g.name] ? (record.named[g.name] === 1 ? 'Once' : `${record.named[g.name]} times`) : 'Not yet'}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <div className="place-go">
          {canReturn && <button onClick={onReturn}>Back to the night</button>}
          <button className="primary big" autoFocus onClick={() => onStart(i, nightAt(i))}>Start the night</button>
        </div>
      </div>
    </div>
  );
}
