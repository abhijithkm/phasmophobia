import { useEffect, useRef, useState } from 'react';
import { createGame, GHOSTS, LEVELS } from '../game.js';
import { loadRecord } from '../record.js';
import { createNightly, headline, msToNext, nightlyResult, share, streak, today, SHARED } from '../daily.js';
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

const untilNext = () => {
  const min = Math.ceil(msToNext() / 60000);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
};

const recordText = (r, lv) =>
  !r?.wins
    ? (r?.nights ? 'Not won yet' : 'Not played yet')
    : `Won ${r.wins} of ${r.nights} ${r.nights === 1 ? 'night' : 'nights'}, earliest ${clockText(r.best, lv.tuning.night.length)}`;

// Opening screen: choose a place and see tonight's floor plan. Starting plays exactly that plan.
// The nightly challenge is the first choice; it is index -1 here.
export function Places({ current, canReturn, onReturn, onStart }) {
  const [day] = useState(today);
  const [played] = useState(() => nightlyResult(day));
  const [i, setI] = useState(played || canReturn ? current : -1);
  const [shared, setShared] = useState('');
  const [record] = useState(loadRecord); // read each time this screen opens
  const namedCount = GHOSTS.filter((g) => record.named[g.name]).length;
  const plan = useRef(null);
  const nights = useRef([]); // one prepared night per place
  const nightly = useRef(null);
  const nightAt = (n) => (n < 0 ? (nightly.current ??= createNightly(day)) : (nights.current[n] ??= createGame(n)));
  const daily = i < 0;
  const lv = LEVELS[daily ? nightAt(-1).levelIndex : i];
  const start = () => onStart(daily ? nightAt(-1).levelIndex : i, nightAt(i));
  const wins = streak(day);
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
          <li>
            <button className={`place nightly ${daily ? 'is-picked' : ''}`} aria-pressed={daily} onClick={() => setI(-1)} onDoubleClick={() => !played && start()}>
              <span className="place-name">Nightly #{day.number}<small>{played ? headline(played) : 'Same night for everyone today'}</small></span>
              <span className="place-grade">{played ? 'Done' : 'One try'}</span>
            </button>
          </li>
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
          {daily && (
            <p className="nightly-note">
              {played
                ? <>You played today&apos;s night at {lv.name}: <b>{headline(played)}</b>.{wins > 1 && ` ${wins} wins in a row.`} The next one starts in {untilNext()}.</>
                : <>Tonight everyone gets this floor plan at {lv.name}, and the same entity. You get one try, and leaving counts. {wins > 0 && `You have won ${wins} in a row.`}</>}
              {shared && <b> {SHARED[shared]}</b>}
            </p>
          )}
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
          {daily && played
            ? <button className="primary big" autoFocus onClick={async () => setShared(await share(played))}>Share your result</button>
            : <button className="primary big" autoFocus onClick={start}>{daily ? 'Start the nightly' : 'Start the night'}</button>}
        </div>
      </div>
    </div>
  );
}
