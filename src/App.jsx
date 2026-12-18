import { useEffect, useRef, useState } from 'react';
import { createGame, step, guessGhost, typesAllowed, TUNING, EVIDENCE, GHOSTS, TILE, COLS, ROWS, LEVELS } from './game.js';
import { draw, promptFor, SCALE } from './render.js';
import { sound } from './sound.js';
import { recordNight } from './record.js';
import { saveNightly, resultOf, share, streak, SHARED } from './daily.js';
import { Board, helpFor } from './ui/Board.jsx';
import { Casebook } from './ui/Casebook.jsx';
import { Places } from './ui/Places.jsx';
import { Portrait } from './ui/Portrait.jsx';
import { Joystick } from './ui/Joystick.jsx';
import { Icon } from './ui/icons.jsx';
import { clockText } from './ui/clock.js';

const STATE_LABEL = {
  warning: 'it wakes',
  roam: 'it roams',
  investigate: 'it heard you',
  chase: 'it sees you',
  search: 'it searches',
};

const NOISE_LABEL = {
  still: 'Silent',
  walk: 'Walking',
  run: 'Running, loud',
  talk: 'Talking, loud',
  knock: 'Knock, loud',
  tray: 'Tray',
  examine: 'Examining',
};

// Saved between visits: sound volume, mute, keyboard or joystick, the last place, tool help already read, and whether the guide was finished.
const PREF_KEY = 'hollow-house-prefs';
function loadPrefs() {
  try {
    return JSON.parse(window.localStorage.getItem(PREF_KEY)) || {};
  } catch {
    return {};
  }
}
function savePrefs(patch) {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify({ ...loadPrefs(), ...patch }));
  } catch {
    /* storage can be blocked; the game still works */
  }
}
const PREFS = loadPrefs();
sound.volume = typeof PREFS.volume === 'number' ? PREFS.volume : 0.6;

const KEY_TOOL = {
  '1': 'thermal', '2': 'lantern', '3': 'knock', '4': 'dust', '5': 'watch', '6': 'tray',
  f: 'flash', q: 'door', x: 'examine', h: 'hide',
};

// Touch players get the button name instead of the key. styles.css shows the touch controls on the same screens.
const TOUCH = window.matchMedia('(max-width: 900px), (max-height: 500px) and (orientation: landscape), (pointer: coarse)');
// Phones always get the joystick. Larger screens can choose, and start with whatever suits the device.
const PHONE = window.matchMedia('(max-width: 900px), (max-height: 500px) and (orientation: landscape)');
const forTouch = (text) => text.replace(/press X/g, 'tap Examine').replace(/press H/g, 'tap Hide').replace(/with Q/g, 'with Door');

// First-night guide. Each step lights up the part of the screen it is about.
const guideFor = ({ naming, night }, stick) => [
  { spot: 'casebook', title: 'Work out what it is', text: 'One of eight entities is in the building. Each leaves three kinds of evidence, shown as symbols in the casebook. Name the right one before 6:00 AM.' },
  {
    spot: 'map',
    title: 'Move quietly',
    text: stick
      ? 'Drag the joystick to walk. The ring around you shows how far your noise carries. Holding Run is faster, but much louder.'
      : 'Walk with W A S D or the arrow keys. The ring around you shows how far your noise carries. Holding Shift is faster, but much louder.',
  },
  { spot: 'board', title: 'Search with the bell board', text: 'Each tool finds the evidence written under it. Switch one on and walk the rooms. A dotted mint ring marks a find: stand still beside it and press X.' },
  { spot: 'map', title: 'Live through the hunts', text: 'When it wakes, shut doors behind you with Q, or press H to walk to the nearest hiding place. Then keep still. After a hunt you can record one more kind of evidence.' },
  { spot: 'casebook', title: 'Name it', text: `Naming opens at ${clockText(naming.minTime, night.length)}, once you have ${naming.minTypes} kinds of evidence. Your first wrong name starts a hunt. A second loses the night.` },
];

function snapshot(g) {
  const used = (k) => g.toolUsedAt[k] !== undefined && g.time - g.toolUsedAt[k] <= TUNING.spots.toolWindow;
  return {
    level: g.level,
    status: g.status,
    endKind: g.endKind,
    nameLocked: g.nameLocked,
    wrongNames: g.wrongNames,
    time: g.time,
    state: g.ghost.state,
    hunt: { ...g.hunt },
    noise: g.noise,
    noiseKind: g.noiseKind,
    flash: g.player.flash,
    lampLocked: g.time < g.lampLockedUntil,
    found: { ...g.found },
    allowed: typesAllowed(g),
    tools: { ...g.tools },
    inUse: { knock: used('knock'), tray: used('tray') },
    readings: { ...g.readings },
    messages: [...g.messages].reverse(),
    hint: g.hint,
    roomHint: g.roomHint,
    ruledOut: { ...g.ruledOut },
    ghostType: g.ghost.type,
    ghostEv: [...g.ghost.ev],
    prompt: promptFor(g),
    player: { x: g.player.x, y: g.player.y },
    nightly: g.nightly ?? null,
  };
}

// The night as a line from 12 to 6, with a mark where naming opens.
function NightLine({ time, tuning }) {
  const { length } = tuning.night;
  const open = tuning.naming.minTime;
  return (
    <div className="night" role="img" aria-label={`Naming opens at ${clockText(open, length)}. The night ends at 6:00 AM.`}>
      <span className="night-done" style={{ width: `${Math.min(100, (time / length) * 100)}%` }} />
      <span className={`night-mark ${time >= open ? 'is-open' : ''}`} style={{ left: `${(open / length) * 100}%` }}>
        <span>{time >= open ? 'Naming open' : 'Naming opens'}</span>
      </span>
      <span className="night-end">6</span>
    </div>
  );
}

const KEYS = [
  ['W A S D', 'Walk'],
  ['Shift', 'Run while held, loud'],
  ['E', 'Talk while held, loud'],
  ['1 to 6', 'Tools'],
  ['F', 'Lamp'],
  ['Q', 'Open or shut a door'],
  ['X', 'Examine'],
  ['H', 'Walk to a hiding place'],
  ['M', 'Sound on or off'],
  ['P or Esc', 'Pause'],
];

export default function App() {
  const canvasRef = useRef(null);
  const viewRef = useRef(null);
  const worldRef = useRef(null);
  const gameRef = useRef(null);
  const keysRef = useRef({});
  const actionsRef = useRef([]);
  const reduceRef = useRef(false);
  const pausedRef = useRef(false);
  const guideRef = useRef(!PREFS.guideDone); // the guide opens at the first visit until it is finished
  const evBufRef = useRef([]);
  const [hud, setHud] = useState(null);
  const [paused, setPaused] = useState(false);
  const [sureRestart, setSureRestart] = useState(false);
  const [guideOn, setGuideOn] = useState(!PREFS.guideDone);
  const [guideStep, setGuideStep] = useState(0);
  // Opening screen: the chosen place is saved; it opens first and holds the night.
  const validLevel = (i) => (Number.isInteger(i) && i >= 0 && i < LEVELS.length ? i : 0);
  const [levelIdx, setLevelIdx] = useState(validLevel(PREFS.level));
  const level = hud?.level ?? LEVELS[levelIdx]; // tonight's floor plan
  const { tuning } = level;
  const levelRef = useRef(levelIdx);
  const [picking, setPicking] = useState(true);
  const pickingRef = useRef(true);
  const [night, setNight] = useState(0); // counts new nights, so the casebook starts clean
  const [touch, setTouch] = useState(TOUCH.matches);
  const [phone, setPhone] = useState(PHONE.matches);
  const [controls, setControls] = useState(['keys', 'stick'].includes(PREFS.controls) ? PREFS.controls : null);
  const [runOn, setRunOn] = useState(false); // Run switched on with a mouse
  const stick = phone || (controls ? controls === 'stick' : touch);
  const [muted, setMuted] = useState(PREFS.muted === true);
  const [volume, setVolume] = useState(sound.volume);
  const [bookOpen, setBookOpen] = useState(false); // small screens only: the casebook covers the controls
  const [wholeMap, setWholeMap] = useState(false); // small screens only: the whole plan, or close to the player
  const [tip, setTip] = useState(null); // tool whose help line is up after its first use
  const [asked, setAsked] = useState(null); // tool the mouse or Tab is on
  const tipRef = useRef({ read: new Set(Array.isArray(PREFS.toolsRead) ? PREFS.toolsRead : []) });
  const [toasts, setToasts] = useState([]);
  const [shared, setShared] = useState(''); // what happened when the result was last shared
  const [news, setNews] = useState(null); // what the last finished night added to the record
  const guide = guideFor(tuning, stick);

  const setPause = (on) => {
    pausedRef.current = on;
    setPaused(on);
    setSureRestart(false);
  };

  const restart = (prepared) => {
    gameRef.current = prepared ?? createGame(levelRef.current);
    actionsRef.current = [];
    setNight((n) => n + 1);
    setTip(null);
    setShared('');
    setRunOn(false);
    keysRef.current.t_run = false;
    setBookOpen(false);
    setPause(false);
  };

  const showPlaces = (on) => {
    pickingRef.current = on;
    setPicking(on);
  };

  const startAt = (i, prepared) => {
    startSound();
    levelRef.current = i;
    setLevelIdx(i);
    savePrefs({ level: i });
    // The nightly try counts from the moment it starts.
    if (prepared?.nightly) saveNightly(prepared.nightly, { ...resultOf(prepared), end: 'left' });
    restart(prepared);
    showPlaces(false);
  };

  const togglePause = () => {
    const g = gameRef.current;
    if (!g || g.status !== 'playing' || guideRef.current || pickingRef.current) return;
    setPause(!pausedRef.current);
  };

  // The first time a tool is used, its help line takes the place of the hint for a few seconds.
  // It counts as read only after it has been up for a moment, so switching on four in a row loses nothing.
  const useTool = (key) => {
    actionsRef.current.push(key);
    const tip = tipRef.current;
    const held = pausedRef.current || guideRef.current || pickingRef.current || gameRef.current.status !== 'playing';
    if (held || tip.read.has(key)) return;
    clearTimeout(tip.reading);
    clearTimeout(tip.closing);
    setTip(key);
    tip.reading = setTimeout(() => {
      tip.read.add(key);
      savePrefs({ toolsRead: [...tip.read] });
    }, 2500);
    tip.closing = setTimeout(() => setTip(null), 7000);
  };

  // Opening the guide holds the night; closing it lets the night run.
  const setGuide = (on) => {
    guideRef.current = on;
    setGuideOn(on);
    if (on) setGuideStep(0);
    else savePrefs({ guideDone: true });
  };

  // Browsers allow sound only after a click, so Start the night switches it on, unless the player muted it before.
  const startSound = () => {
    if (!sound.started && sound.unlock()) sound.setMuted(loadPrefs().muted === true);
    setMuted(sound.muted);
  };
  const toggleSound = () => {
    if (!sound.started) return;
    sound.setMuted(!sound.muted);
    setMuted(sound.muted);
    savePrefs({ muted: sound.muted });
  };
  const onVolume = (v) => {
    sound.setVolume(v);
    setVolume(v);
    savePrefs({ volume: v });
  };

  const letGo = () => {
    keysRef.current = {};
    setRunOn(false);
  };
  const chooseControls = (to) => {
    letGo();
    setControls(to);
    savePrefs({ controls: to });
  };

  const pushToast = (text, kind = '') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, kind }].slice(-2));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  };

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { reduceRef.current = mq.matches; };
    const syncTouch = () => { setTouch(TOUCH.matches); setPhone(PHONE.matches); };
    sync();
    mq.addEventListener('change', sync);
    TOUCH.addEventListener('change', syncTouch);
    PHONE.addEventListener('change', syncTouch);
    return () => {
      mq.removeEventListener('change', sync);
      TOUCH.removeEventListener('change', syncTouch);
      PHONE.removeEventListener('change', syncTouch);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    canvas.width = COLS * TILE * SCALE;
    canvas.height = ROWS * TILE * SCALE;
    ctx.scale(SCALE, SCALE);
    gameRef.current = createGame(levelRef.current);
    // Test hook: only in development builds. It is removed from the release build.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug')) {
      window.__hollow = { get: () => gameRef.current, restart: () => restart() };
    }

    const onDown = (e) => {
      // Leave keys alone while a form control has focus, and leave browser shortcuts (Ctrl+R) alone.
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select')) return;
      const k = e.key.toLowerCase();
      if (k.startsWith('arrow')) e.preventDefault();
      keysRef.current[k] = true;
      if (e.repeat) return;
      if (KEY_TOOL[k]) useTool(KEY_TOOL[k]);
      if (k === 'p' || k === 'escape') togglePause();
      if (k === 'm') toggleSound();
      // R sits next to E, so it only starts a new night once this one is over.
      if (k === 'r' && gameRef.current.status !== 'playing' && !pickingRef.current) restart();
    };
    const onUp = (e) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', letGo);
    const onVisible = () => sound.setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisible);

    // On small screens the map is larger than its window, so it follows the player.
    const offset = (size, full, pos) => (full <= size ? (size - full) / 2 : Math.min(0, Math.max(size - full, size / 2 - pos * full)));
    const follow = (g) => {
      const view = viewRef.current;
      const world = worldRef.current;
      const x = offset(view.clientWidth, world.clientWidth, g.player.x / (COLS * TILE));
      const y = offset(view.clientHeight, world.clientHeight, g.player.y / (ROWS * TILE));
      world.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };

    let raf;
    let last = performance.now();
    let lastHud = 0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const g = gameRef.current;
      if (g) {
        g.reduceMotion = reduceRef.current;
        g.paused = pausedRef.current || guideRef.current || pickingRef.current;
        const k = keysRef.current;
        const input = {
          up: !!(k.w || k.arrowup),
          down: !!(k.s || k.arrowdown),
          left: !!(k.a || k.arrowleft),
          right: !!(k.d || k.arrowright),
          stick: k.stick,
          run: !!(k.shift || k.t_run),
          talk: !!k.e,
          actions: actionsRef.current.splice(0),
        };
        if (!g.paused && g.status === 'playing') step(g, input, dt);
        if (g.status !== 'playing' && !g.recorded) {
          g.recorded = true;
          g.events.push({ type: g.status });
          setNews(recordNight({ levelId: g.level.id, won: g.status === 'won', time: g.time, entity: g.ghost.type }));
          if (g.nightly) saveNightly(g.nightly, resultOf(g));
        }
        // Sounds play right away. Messages are picked up by the 10 Hz update below.
        const evs = g.events.splice(0);
        for (const ev of evs) sound.play(ev);
        sound.setScene(pickingRef.current || pausedRef.current || g.status !== 'playing' ? 'off' : g.hunt.active ? 'hunt' : 'quiet');
        if (evs.length) evBufRef.current.push(...evs);
        draw(ctx, g);
        follow(g);
        if (now - lastHud > 100) {
          lastHud = now;
          for (const ev of evBufRef.current.splice(0)) {
            if (ev.type === 'warning') pushToast('It has woken. Find a hiding place.', 'warn');
            if (ev.type === 'door') pushToast('A door opened or shut.');
            if (ev.type === 'chaseStart') pushToast('It sees you. Break its line of sight.', 'warn');
            if (ev.type === 'knock' && ev.answer) pushToast('A knock comes back from inside the wall.', 'found');
            if (ev.type === 'evidence') pushToast(`Recorded: ${EVIDENCE[ev.k]}`, 'found');
          }
          setHud(snapshot(g));
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const h = hud;
  const over = !!h && h.status !== 'playing';
  const guiding = guideOn && !over && !picking;
  const hunting = !!h && h.hunt.active && !over;
  const say = (text) => (touch ? forTouch(text) : text);

  // A finger holds Run. A mouse is busy with the joystick, so a click switches Run on or off instead.
  const run = (on) => { keysRef.current.t_run = on; };
  const lift = (e) => { if (e.pointerType !== 'mouse') run(false); };
  const holdRun = {
    onPointerDown: (e) => {
      e.preventDefault();
      if (e.pointerType !== 'mouse') { run(true); return; }
      if (e.button !== 0) return;
      run(!runOn);
      setRunOn(!runOn);
    },
    onPointerUp: lift,
    onPointerLeave: lift,
    onPointerCancel: lift,
    onContextMenu: (e) => e.preventDefault(),
  };

  const endNews = () => {
    if (h.status !== 'won' || !news) return null;
    const lines = [
      news.firstWin && `Your first win at ${level.name}.`,
      news.bestTime && 'Your earliest win here so far.',
      news.newEntity && `New entity named: ${news.namedCount} of ${GHOSTS.length}.`,
    ].filter(Boolean);
    return lines.length > 0 && <p className="end-news">{lines.join(' ')}</p>;
  };

  const winsInARow = (won) => {
    const n = streak();
    return won && n > 1 ? `${n} wins in a row.` : '';
  };

  const endCard = () => {
    const how = {
      won: `Named at ${clockText(h.time, tuning.night.length)}.`,
      caught: h.hunt.number ? `It caught you in hunt ${h.hunt.number}.` : 'It caught you.',
      wrong: 'You named the wrong entity twice.',
    }[h.endKind] || 'Dawn came before you named it.';
    return (
      <div className="card end" role="dialog" aria-label="Night over">
        <div className="end-head">
          <Portrait name={h.ghostType} />
          <div>
            <h2>{h.status === 'won' ? 'You named it' : 'The night is lost'}</h2>
            <p>{how} It was the <strong>{h.ghostType.replace(/^The /, '')}</strong>.</p>
            {endNews()}
          </div>
        </div>
        <ul className="end-ev">
          {h.ghostEv.map((k) => (
            <li key={k} className={h.found[k] ? 'is-found' : ''}>
              <Icon name={k} size={26} />
              <span>{EVIDENCE[k]}</span>
              <small>{h.found[k] ? 'You found it' : 'Missed'}</small>
            </li>
          ))}
        </ul>
        {h.nightly && (
          <p className="end-nightly">
            {[`Nightly #${h.nightly.number} is done.`, winsInARow(h.status === 'won'), 'A new one starts at midnight.'].filter(Boolean).join(' ')}
            {shared && <b> {SHARED[shared]}</b>}
          </p>
        )}
        <div className="row">
          <button onClick={() => showPlaces(true)}>Choose another place</button>
          {h.nightly
            ? <button className="primary" autoFocus onClick={async () => setShared(await share({ ...resultOf(gameRef.current), number: h.nightly.number }))}>Share your result</button>
            : <button className="primary" autoFocus onClick={() => restart()}>Start a new night</button>}
        </div>
      </div>
    );
  };

  const guideCard = () => {
    const s = guide[guideStep];
    const lastStep = guideStep === guide.length - 1;
    return (
      <div className="card guide" role="dialog" aria-label="First-night guide">
        <div aria-live="polite" className="guide-body">
          <h2>{s.title}</h2>
          <p>{say(s.text)}</p>
        </div>
        <p className="guide-note">The night is paused. Step {guideStep + 1} of {guide.length}.</p>
        <div className="row">
          <button className="quiet" onClick={() => setGuide(false)}>Skip guide</button>
          <button disabled={guideStep === 0} onClick={() => setGuideStep(guideStep - 1)}>Back</button>
          <button className="primary" autoFocus onClick={() => (lastStep ? setGuide(false) : setGuideStep(guideStep + 1))}>
            {lastStep ? 'Start the night' : 'Next'}
          </button>
        </div>
      </div>
    );
  };

  const pauseCard = () => (
    <div className="card pause" role="dialog" aria-modal="true" aria-label="Paused">
      <h2>Paused</h2>
      <div className="pause-cols">
        <div className="pause-acts">
          <button className="primary" autoFocus onClick={() => setPause(false)}>Resume</button>
          <button onClick={() => { setPause(false); setGuide(true); }}>Show the guide</button>
          {h?.nightly ? null : sureRestart
            ? <button className="danger" onClick={() => restart()}>Yes, lose this night and restart</button>
            : <button onClick={() => setSureRestart(true)}>Restart the night</button>}
          <button onClick={() => showPlaces(true)}>Choose another place</button>
          <button onClick={toggleSound}>{muted ? 'Turn sound on' : 'Turn sound off'}</button>
          {!phone && (
            <div className="choice" role="group" aria-label="Walk with">
              <span>Walk with</span>
              <button aria-pressed={!stick} onClick={() => chooseControls('keys')}>Keyboard</button>
              <button aria-pressed={stick} onClick={() => chooseControls('stick')}>Joystick</button>
            </div>
          )}
          <label className="vol">
            Volume
            <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => onVolume(parseFloat(e.target.value))} />
          </label>
        </div>
        <dl className="keys">
          {KEYS.map(([key, does]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{does}</dd></div>)}
        </dl>
      </div>
    </div>
  );

  // Once it has seen the player, the warning matters more than a tool's help.
  const help = !over && helpFor(asked ?? (h?.state === 'chase' ? null : tip));
  const roomHint = h?.roomHint && !hunting && !over;
  const noiseTiles = h ? Math.round(h.noiseKind === 'talk' ? TUNING.player.talkNoise : h.noise * TUNING.player.runNoise) : 0;

  return (
    <div
      className={`app ${hunting ? 'is-hunt' : ''} ${h?.state === 'chase' && !over ? 'is-chase' : ''} ${bookOpen ? 'is-book' : ''} ${stick ? 'has-stick' : ''}`}
      data-guide={guiding ? guide[guideStep].spot : undefined}
    >
      {picking && (
        <Places
          current={levelIdx}
          canReturn={!!h && !over && h.time > 0}
          onReturn={() => { showPlaces(false); setPause(false); }}
          onStart={startAt}
        />
      )}

      <header className="topbar">
        <span className="where">{h?.nightly && <span className="badge">Nightly #{h.nightly.number}</span>}{level.name}</span>
        <span className="clock">{h ? clockText(h.time, tuning.night.length) : '12:00 AM'}</span>
        <NightLine time={h ? h.time : 0} tuning={tuning} />
        <span className="state" role="status">
          {hunting ? <><b>{h.hunt.number ? `Hunt ${h.hunt.number} of ${h.hunt.total}` : 'Hunt'}</b>, {STATE_LABEL[h.state] || 'it is awake'}</> : 'Quiet hours'}
        </span>
        <button className="sound-btn" onClick={toggleSound} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound is off (M)' : 'Sound is on (M)'}>
          <Icon name={muted ? 'muted' : 'sound'} />
        </button>
        <button className="pause-btn" onClick={togglePause} disabled={!h || over || guiding || picking}>Pause</button>
      </header>

      <main className="table">
        <section className="desk">
          <div className="map-slot">
            <div className={`map-view ${wholeMap ? 'is-whole' : ''}`} ref={viewRef}>
              <div className="map-world" ref={worldRef}>
                <canvas ref={canvasRef} role="img" aria-label={`Map of ${level.name}`} />
                <div className="map-labels" aria-hidden="true">
                  {level.rooms.map((rm) => {
                    // A hiding place in the top-left corner pushes the name to its right.
                    const inset = level.hiding.some(([c, r]) => c === rm.c && r === rm.r) ? 1 : 0;
                    return (
                      <span
                        key={rm.id}
                        className="room-name"
                        style={{
                          left: `calc(${((rm.c + inset) / COLS) * 100}% + 6px)`,
                          top: `calc(${(rm.r / ROWS) * 100}% + 4px)`,
                          width: `calc(${((rm.w - inset) / COLS) * 100}% - 10px)`,
                        }}
                      >
                        {rm.name}
                      </span>
                    );
                  })}
                  {h?.prompt && (
                    <span
                      className="prompt"
                      style={{
                        left: `${(h.player.x / (COLS * TILE)) * 100}%`,
                        top: `${((h.player.y - 20) / (ROWS * TILE)) * 100}%`,
                      }}
                    >
                      {touch ? h.prompt.replace(/^\w · /, '') : h.prompt}
                    </span>
                  )}
                </div>
              </div>
              <div className="toasts" role="status" aria-live="polite">
                {toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
              </div>
              <button className="zoom" onClick={() => setWholeMap((w) => !w)}>{wholeMap ? 'Close up' : 'Whole map'}</button>
            </div>
            {over && !picking && <div className="veil">{endCard()}</div>}
            {guiding && <div className="veil is-guide">{guideCard()}</div>}
          </div>

          <div className="status">
            <div className={`noise kind-${h?.noiseKind || 'still'}`} role="meter" aria-label="Noise, in tiles it carries" aria-valuemin={0} aria-valuemax={9} aria-valuenow={noiseTiles}>
              <span className="pips" aria-hidden="true">
                {Array.from({ length: 9 }, (_, i) => <i key={i} className={i < noiseTiles ? 'on' : ''} />)}
              </span>
              <span className="noise-text">{NOISE_LABEL[h?.noiseKind || 'still']}</span>
            </div>
            {help
              ? <p className="hint is-help" aria-live="polite"><b>{help.label}.</b> {help.help}</p>
              : <p className={`hint ${roomHint ? 'is-clue' : ''}`} aria-live="polite">{h ? say(roomHint ? h.roomHint : h.hint) : ''}</p>}
          </div>

          {h && <Board h={h} onUse={useTool} onAsk={setAsked} />}

          {stick && (
            <div className="touch">
              <Joystick onMove={(dir) => { keysRef.current.stick = dir; }} />
              <button className={`t-run ${runOn ? 'is-on' : ''}`} {...holdRun}>Run<small>{touch ? 'hold, loud' : runOn ? 'on, loud' : 'click, loud'}</small></button>
              <button className="t-book" onClick={() => setBookOpen(true)}>Casebook</button>
            </div>
          )}
        </section>

        {h && (
          <Casebook
            key={night}
            h={h}
            tuning={tuning}
            over={over}
            onRuleOut={(name) => { const g = gameRef.current; g.ruledOut[name] = !g.ruledOut[name]; }}
            onName={(name) => { guessGhost(gameRef.current, name); setBookOpen(false); }}
            onClose={() => setBookOpen(false)}
          />
        )}
      </main>

      {paused && !over && !picking && <div className="veil is-full">{pauseCard()}</div>}
    </div>
  );
}
