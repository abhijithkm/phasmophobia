import { useEffect, useRef, useState } from 'react';
import { createGame, step, guessGhost, TOOLS, GHOSTS, EVIDENCE, TILE, COLS, ROWS, LEVELS } from './game.js';
import { draw, promptFor } from './render.js';
import { sound } from './sound.js';

const STATE_LABEL = {
  dormant: 'Quiet',
  warning: 'Warning',
  roam: 'Roaming',
  investigate: 'Investigating',
  chase: 'Chasing',
  search: 'Searching',
};

const NOISE_LABEL = {
  still: 'Still (silent)',
  walk: 'Walking (quiet)',
  run: 'Running (loud)',
  talk: 'Talking (loud)',
  knock: 'Knock (loud)',
  tray: 'Tray (quiet)',
  examine: 'Examining (a little noise)',
};

// Saved between visits: sound volume, mute, and whether the first-night guide was finished.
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

// First-night guide: one step at a time. Some numbers differ per level.
const guideFor = ({ naming, night, spots }) => [
  { title: 'Move', text: 'Use W A S D or the arrow keys. On a phone, use the arrows under the map. Walking is quiet.' },
  { title: 'Lamp', text: 'Press F for the lamp beam. It reaches far ahead and makes no noise.' },
  { title: 'A tool', text: 'Press 1 for the thermal reader. Cold air means something cold is close by.' },
  { title: 'Find evidence', text: 'Turn on the tool that matches a spot, then walk close. A dotted mint ring appears only then. Stand still and press X for three seconds to examine it.' },
  { title: 'Unlocks', text: `You can record ${spots.startTypes === 1 ? 'one kind' : `${spots.startTypes} kinds`} of evidence from the start. One more unlocks after each hunt. A faint line in a room means it holds evidence you can record now.` },
  { title: 'Shut a door', text: 'Stand next to a door and press Q to shut it. Shut doors block sight. A door never shuts on someone in the doorway.' },
  { title: 'Hide', text: 'Stand on a hiding place (mint outline) and keep still. Press H to walk to the nearest one.' },
  { title: 'Name it', text: `You can name the entity in your journal once you have ${naming.minTypes} kinds of evidence and the clock shows ${clockText(naming.minTime, night.length)}. Your first wrong name starts a hunt, and you must survive it before you name again. A second wrong name loses the night.` },
];

function snapshot(g) {
  return {
    status: g.status,
    endReason: g.endReason,
    endKind: g.endKind,
    nameLocked: g.nameLocked,
    paused: g.paused,
    time: g.time,
    state: g.ghost.state,
    hunt: { ...g.hunt },
    noise: g.noise,
    noiseKind: g.noiseKind,
    hidden: g.player.hidden,
    inHide: g.player.inHide,
    flash: g.player.flash,
    lampLocked: g.time < g.lampLockedUntil,
    found: { ...g.found },
    tools: { ...g.tools },
    readings: { ...g.readings },
    tray: !!g.tray,
    identified: g.identified,
    messages: [...g.messages].reverse(),
    hint: g.hint,
    roomHint: g.roomHint,
    ruledOut: { ...g.ruledOut },
    ghostType: g.ghost.type,
    ghostEv: [...g.ghost.ev],
    prompt: promptFor(g),
    player: { x: g.player.x, y: g.player.y },
  };
}

// Night clock: 12:00 AM to 6:00 AM over the night length.
function clockText(time, nightLength) {
  const minutes = Math.min(359, (time / nightLength) * 360);
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  const hour = h === 0 ? 12 : h;
  return `${hour}:${String(m).padStart(2, '0')} AM`;
}

function Panel({ id, title, open, onToggle, right, className = '', children }) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-head">
        <button className="ph-title" onClick={() => onToggle(id)} aria-expanded={open}>
          {title}
        </button>
        <div className="ph-right">
          {right}
          <button className="chev" onClick={() => onToggle(id)} aria-label={open ? `Collapse ${title}` : `Expand ${title}`}>
            {open ? '▾' : '▸'}
          </button>
        </div>
      </div>
      {open && <div className="panel-body">{children}</div>}
    </section>
  );
}

export default function App() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const keysRef = useRef({});
  const actionsRef = useRef([]);
  const reduceRef = useRef(false);
  const pausedRef = useRef(false);
  const guideRef = useRef(!PREFS.guideDone); // the guide opens at the first visit until it is finished
  const evBufRef = useRef([]);
  const [hud, setHud] = useState(null);
  const [open, setOpen] = useState({ tools: true, journal: true, log: true, help: false });
  const [focus, setFocus] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [paused, setPaused] = useState(false);
  const [guideOn, setGuideOn] = useState(!PREFS.guideDone);
  // Level select: the chosen level is saved; the picker opens first and pauses the night.
  const validLevel = (i) => (Number.isInteger(i) && i >= 0 && i < LEVELS.length ? i : 0);
  const [levelIdx, setLevelIdx] = useState(validLevel(PREFS.level));
  const { tuning } = LEVELS[levelIdx];
  const guide = guideFor(tuning);
  const levelRef = useRef(levelIdx);
  const [picking, setPicking] = useState(true);
  const pickingRef = useRef(true);
  const [guideStep, setGuideStep] = useState(0);
  const [soundOn, setSoundOn] = useState({ started: false, muted: true, volume: sound.volume });
  const [flash, setFlash] = useState({ meter: 0, clock: 0, ev: 0 });
  const [menuOpen, setMenuOpen] = useState(false);
  // The journal panel collapses by default on narrower screens, so the map gets the width.
  const [journalOpen, setJournalOpen] = useState(() => window.innerWidth >= 1500);
  const [naming, setNaming] = useState({ step: 0, pick: '' });
  const [toasts, setToasts] = useState([]);

  const toggle = (id) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  const chooseLevel = (i) => {
    levelRef.current = i;
    setLevelIdx(i);
    savePrefs({ level: i });
    gameRef.current = createGame(i);
    actionsRef.current = [];
    pickingRef.current = false;
    setPicking(false);
  };
  const openPicker = () => {
    pickingRef.current = true;
    setPicking(true);
  };

  const restart = () => {
    gameRef.current = createGame(levelRef.current);
    actionsRef.current = [];
  };

  const togglePause = () => {
    const g = gameRef.current;
    if (!g || g.status !== 'playing' || guideRef.current) return;
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  const useTool = (key) => actionsRef.current.push(key);

  const guess = (name) => {
    const g = gameRef.current;
    if (g) guessGhost(g, name);
  };

  const ruleOut = (name) => {
    const g = gameRef.current;
    if (g) g.ruledOut[name] = !g.ruledOut[name];
  };

  // Guide: opening it pauses the night; closing it resumes.
  const setGuide = (on) => {
    guideRef.current = on;
    setGuideOn(on);
    if (on) setGuideStep(0);
    else savePrefs({ guideDone: true });
  };

  // Sound: the first click starts audio. Later clicks mute and unmute.
  const onSoundButton = () => {
    // The first click starts audio (browsers require a click); later clicks mute and unmute.
    if (!sound.started) sound.unlock();
    else sound.setMuted(!sound.muted);
    setSoundOn({ started: sound.started, muted: sound.muted, volume: sound.volume });
    savePrefs({ muted: sound.muted });
  };
  const onVolume = (v) => {
    sound.setVolume(v);
    setSoundOn((s) => ({ ...s, volume: v }));
    savePrefs({ volume: v });
  };

  const pushToast = (text) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text }].slice(-2));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  };

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      reduceRef.current = mq.matches;
      setReduceMotion(mq.matches);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    canvas.width = COLS * TILE;
    canvas.height = ROWS * TILE;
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
      if (KEY_TOOL[k]) actionsRef.current.push(KEY_TOOL[k]);
      if (k === 'p') togglePause();
      if (k === 'r') restart();
    };
    const onUp = (e) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    const onBlur = () => {
      keysRef.current = {};
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);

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
          up: !!(k.w || k.arrowup || k.t_up),
          down: !!(k.s || k.arrowdown || k.t_down),
          left: !!(k.a || k.arrowleft || k.t_left),
          right: !!(k.d || k.arrowright || k.t_right),
          run: !!(k.shift || k.t_run),
          talk: !!k.e,
          actions: actionsRef.current.splice(0),
        };
        if (!g.paused && g.status === 'playing') step(g, input, dt);
        // Sounds play right away. Visual cues are picked up by the 10 Hz update below.
        const evs = g.events.splice(0);
        for (const ev of evs) sound.play(ev.type);
        if (evs.length) evBufRef.current.push(...evs);
        draw(ctx, g);
        if (now - lastHud > 100) {
          lastHud = now;
          const batch = evBufRef.current.splice(0);
          if (batch.length) {
            const bump = { meter: 0, clock: 0, ev: 0 };
            for (const ev of batch) {
              if (ev.type === 'footstep') bump.meter++;
              if (ev.type === 'tick') bump.clock++;
              if (ev.type === 'warning') pushToast('Something has woken. Stay quiet.');
              if (ev.type === 'door') pushToast('A door opened or shut.');
              if (ev.type === 'chaseStart') pushToast('It sees you! Break line of sight or hide.');
              if (ev.type === 'evidence') { bump.ev++; pushToast(`Evidence found: ${EVIDENCE[ev.k]}.`); }
            }
            setFlash((f) => ({
              meter: f.meter + bump.meter,
              clock: f.clock + bump.clock,
              ev: f.ev + bump.ev,
            }));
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
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const h = hud;
  const candidates = (name) => {
    const ghost = GHOSTS.find((x) => x.name === name);
    return Object.entries(h?.found || {}).every(([k, v]) => !v || ghost.ev.includes(k));
  };
  const over = h && h.status !== 'playing';
  const guideActive = guideOn && !over;
  const possibleCount = h ? GHOSTS.filter((g) => candidates(g.name) && !h.ruledOut[g.name]).length : GHOSTS.length;

  // Touch controls: hold to move or run; tap to use.
  const hold = (name) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      keysRef.current[name] = true;
    },
    onPointerUp: () => (keysRef.current[name] = false),
    onPointerLeave: () => (keysRef.current[name] = false),
    onPointerCancel: () => (keysRef.current[name] = false),
    onContextMenu: (e) => e.preventDefault(),
  });
  const tap = (action) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      actionsRef.current.push(action);
    },
    onContextMenu: (e) => e.preventDefault(),
  });

  // Tool notes that show what each tool is reading right now.
  const toolNote = (t) =>
    (t.key === 'thermal' && h?.readings.cold && 'Cold air close by') ||
    (t.key === 'lantern' && h?.readings.lantern && 'Flame bending') ||
    (t.key === 'watch' && h?.readings.watch && 'Watch has stopped') ||
    (t.key === 'tray' && h?.tray && 'Tray is down') ||
    t.note;

  const endCard = () => {
    if (!h || !over) return null;
    const how =
      h.endKind === 'won' ? 'You named the entity before dawn.' :
      h.endKind === 'caught' ? `You were caught during hunt ${h.hunt.number} of ${h.hunt.total}.` :
      h.endKind === 'wrong' ? 'You named the wrong entity twice.' :
      'You reached dawn without naming the entity.';
    const found = h.ghostEv.filter((k) => h.found[k]).length;
    return (
      <div className="overlay-card wide" role="dialog" aria-label="Night over">
        <h2>{h.status === 'won' ? 'You named it.' : 'The night is lost.'}</h2>
        <p className="end-how"><strong>How it ended:</strong> {how}</p>
        <p><strong>It was the {h.ghostType}.</strong></p>
        <h3 className="sec">Its three evidence types</h3>
        <ul className="end-ev">
          {h.ghostEv.map((k) => (
            <li key={k} className={h.found[k] ? 'is-found' : ''}>
              {EVIDENCE[k]}: {h.found[k] ? 'you found it' : 'not found'}
            </li>
          ))}
        </ul>
        <p className="muted">You found {found} of 3. Hunts reached: {h.hunt.number} of {h.hunt.total}.</p>
        <button className="primary" autoFocus onClick={restart}>Start a new night</button>
      </div>
    );
  };

  // Journal: name the entity in two steps (choose, then confirm).
  const nameStep = () => {
    const pickDefault = GHOSTS.find((g) => candidates(g.name) && !h?.ruledOut[g.name])?.name || GHOSTS[0].name;
    if (naming.step === 0) {
      return (
        <>
          <button className="primary name-btn" onClick={() => setNaming({ step: 1, pick: pickDefault })} disabled={!h || over || h.nameLocked}>
            Name the entity
          </button>
          <p className="name-gate">
            {h?.nameLocked
              ? 'Wrong name. Survive this hunt before you name it again. A second wrong name loses the night.'
              : `Needs ${tuning.naming.minTypes} evidence types, and the clock at ${clockText(tuning.naming.minTime, tuning.night.length)} or later. The first wrong name starts a hunt; the second loses the night.`}
          </p>
        </>
      );
    }
    if (naming.step === 1) {
      return (
        <div className="name-box">
          <label className="name-label">
            Which entity?
            <select value={naming.pick} onChange={(e) => setNaming({ step: 1, pick: e.target.value })}>
              {GHOSTS.map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}{h?.ruledOut[g.name] ? ' (ruled out)' : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="name-row">
            <button onClick={() => setNaming({ step: 0, pick: '' })}>Cancel</button>
            <button className="primary" onClick={() => setNaming({ step: 2, pick: naming.pick })}>Review</button>
          </div>
        </div>
      );
    }
    return (
      <div className="name-box">
        <p>Name {naming.pick} as the entity? A correct name wins the night. The first wrong name starts a hunt. The second loses the night.</p>
        <div className="name-row">
          <button onClick={() => setNaming({ step: 1, pick: naming.pick })}>Back</button>
          <button className="primary" onClick={() => { guess(naming.pick); setNaming({ step: 0, pick: '' }); }}>
            Yes, name {naming.pick}
          </button>
        </div>
      </div>
    );
  };

  const TOOL_ICON = {
    thermal: <path d="M10 4a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z" />,
    lantern: <path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-5 1-8z" />,
    knock: <><rect x="5" y="9" width="10" height="10" rx="2" /><path d="M17 6l2-2M18 11h3M17 15l2 2" /></>,
    dust: <><path d="M4 20l8-8" /><circle cx="16" cy="8" r="4" /></>,
    watch: <><circle cx="12" cy="13" r="7" /><path d="M12 10v3l2 2M10 3h4" /></>,
    tray: <path d="M3 14h18M5 14l2 6h10l2-6M7 14V9h10v5" />,
  };
  const ICON = {
    flash: <path d="M8 4h8l-2 6h-4zM12 10v10M6 20h12" />,
    door: <><rect x="6" y="3" width="12" height="18" /><circle cx="14" cy="12" r="1" /></>,
    examine: <><circle cx="11" cy="11" r="6" /><path d="M16 16l5 5" /></>,
    hide: <path d="M12 4a4 4 0 0 0-4 4v2H6v8h12v-8h-2V8a4 4 0 0 0-4-4z" />,
  };
  const Icon = ({ children }) => (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
  const EV_ORDER = ['COLD', 'BENT', 'KNOCK', 'WET', 'STOP', 'SALT'];

  return (
    <div className={`app ${focus ? 'is-focus' : ''} ${reduceMotion ? 'reduce-motion' : ''} ${journalOpen ? '' : 'no-journal'}`}>
      {picking && (
        <div className="level-select" role="dialog" aria-modal="true" aria-label="Choose a level">
          <div className="level-select-box">
            <h2>Choose a level</h2>
            <p className="level-select-sub">Each level has its own rooms, hiding places, evidence and rules. Every night picks new evidence and a new entity. All but Hollow House also lock one door.</p>
            <ul className="level-list">
              {LEVELS.map((lv, i) => (
                <li key={lv.id}>
                  <button className={`level-card ${i === levelIdx ? 'is-current' : ''}`} onClick={() => chooseLevel(i)}>
                    <span className="level-card-name">{lv.name}</span>
                    <span className="level-card-blurb">{lv.blurb}</span>
                    <span className="level-card-tags">
                      {lv.rooms.length} rooms
                      {lv.fog ? ' · fog' : ''}
                      {lv.machines.length ? ' · running machines' : ''}
                      {lv.shutters.length ? ' · turning dome' : ''}
                      {lv.rooms.some((r) => r.floor === 'boards') ? ' · loud boards' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <header className="topbar">
        <h1 className="brand">{LEVELS[levelIdx].name}</h1>
        <span className="clock" key={`clock-${flash.clock}`} aria-label="Night clock">
          {h ? clockText(h.time, tuning.night.length) : '12:00 AM'}
        </span>
        <span className={`chip chip-${h?.state || 'dormant'}`} aria-label="Entity state">
          {h ? STATE_LABEL[h.state] : 'Quiet'}
        </span>
        <div className="top-actions">
          <button onClick={openPicker} disabled={picking}>Levels</button>
          <button onClick={togglePause} disabled={!h || over || guideActive || picking}>
            {paused ? 'Resume (P)' : 'Pause (P)'}
          </button>
          <div className="menu-wrap">
            <button aria-haspopup="true" aria-expanded={menuOpen} aria-controls="game-menu" onClick={() => setMenuOpen((m) => !m)}>
              Menu
            </button>
            {menuOpen && (
              <div id="game-menu" className="menu" role="group" aria-label="Game menu">
                <button onClick={onSoundButton} aria-label="Sound">
                  {!soundOn.started ? 'Turn sound on' : soundOn.muted ? 'Unmute' : 'Mute'}
                </button>
                <label className="vol">
                  Volume
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={soundOn.volume}
                    onChange={(e) => onVolume(parseFloat(e.target.value))}
                    aria-label="Volume"
                  />
                </label>
                <button onClick={() => { setGuide(true); setMenuOpen(false); }}>Guide</button>
                <button onClick={() => { restart(); setMenuOpen(false); }}>Restart (R)</button>
                <button onClick={() => { setFocus((f) => !f); setMenuOpen(false); }}>
                  {focus ? 'Show panels' : 'Focus map'}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="layout">
        {/* A mouse click drops focus, so the tooltip closes and Space or WASD does not act on the button. */}
        <nav className="icon-bar" aria-label="Tools" onClick={(e) => { if (e.detail) e.target.closest('button')?.blur(); }}>
          {TOOLS.map((t) => {
            const on = h && t.kind === 'toggle' && h.tools[t.key];
            return (
              <button
                key={t.key}
                className={`ibtn ${on ? 'is-on' : ''}`}
                onClick={() => useTool(t.key)}
                aria-label={`${t.label}, key ${t.num}`}
                aria-pressed={t.kind === 'toggle' ? !!on : undefined}
              >
                <Icon>{TOOL_ICON[t.key]}</Icon>
                <span className="ikey">{t.num}</span>
                <span className="itip" role="tooltip">
                  <strong>{t.label}</strong>
                  <span>{toolNote(t)}{t.kind === 'toggle' ? (on ? ' · On' : ' · Off') : ''}</span>
                </span>
              </button>
            );
          })}
          <button className={`ibtn ${h?.flash ? 'is-on' : ''}`} onClick={() => useTool('flash')} aria-label="Lamp beam, key F" aria-pressed={!!h?.flash}>
            <Icon>{ICON.flash}</Icon>
            <span className="ikey">F</span>
            <span className="itip" role="tooltip">
              <strong>Lamp beam</strong>
              <span>{h?.lampLocked ? 'Battery drained' : 'Long beam, lights the way'}{h?.flash ? ' · On' : ' · Off'}</span>
            </span>
          </button>
          <span className="ibar-sep" aria-hidden="true" />
          {[['door', 'Door', 'Q'], ['examine', 'Examine', 'X'], ['hide', 'Hide', 'H']].map(([k, label, key]) => (
            <button key={k} className="ibtn" onClick={() => useTool(k)} aria-label={`${label}, key ${key}`}>
              <Icon>{ICON[k]}</Icon>
              <span className="ikey">{key}</span>
              <span className="itip" role="tooltip"><strong>{label}</strong><span>{label === 'Door' ? 'Open or shut the nearest door' : label === 'Examine' ? 'Check the nearest spot' : 'Walk to the nearest hiding place'}</span></span>
            </button>
          ))}
          <button
            className="ibtn jtoggle"
            onClick={() => setJournalOpen((o) => !o)}
            aria-label={journalOpen ? 'Hide journal' : 'Show journal'}
            aria-expanded={journalOpen}
            aria-controls="journal-rail"
          >
            <Icon><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11" /></Icon>
            <span className="itip" role="tooltip"><strong>Journal</strong><span>{journalOpen ? 'Hide the journal panel' : 'Show the journal panel'}</span></span>
          </button>
        </nav>

        <section className="stage">
          <div className={`canvas-wrap ${h?.state === 'chase' ? 'is-chase' : ''} ${h?.state === 'warning' ? 'is-warning' : ''}`}>
            <canvas ref={canvasRef} role="img" aria-label={`Map of ${LEVELS[levelIdx].name}`} />
            <div className="map-labels" aria-hidden="true">
              {LEVELS[levelIdx].rooms.map((rm0) => {
                const rm = { ...rm0, x: rm0.c, y: rm0.r };
                return (
                <span
                  key={rm.id}
                  className="room-name"
                  style={{
                    left: `calc(${((rm.id === 'clock' ? rm.x + 2 : rm.x) / COLS) * 100}% + 6px)`,
                    top: `calc(${(rm.y / ROWS) * 100}% + 4px)`,
                    width: `calc(${(((rm.id === 'clock' ? rm.w - 2 : rm.w) / COLS) * 100)}% - 10px)`,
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
                    top: `${((h.player.y - 28) / (ROWS * TILE)) * 100}%`,
                  }}
                >
                  {h.prompt}
                </span>
              )}
            </div>
            {over && (
              <div className="overlay">{endCard()}</div>
            )}
            {/* Over the map, so it is clear why nothing moves. Waits for a level, so the first button gets focus. */}
            {guideActive && !picking && (
              <div className="overlay guide-overlay" role="dialog" aria-label="First-night guide">
                <div className="guide">
                  <div className="guide-head">
                    <span className="guide-count">Guide {guideStep + 1} of {guide.length}</span>
                    <button className="link" onClick={() => setGuide(false)}>Skip guide</button>
                  </div>
                  <div className="guide-body" aria-live="polite">
                    <h3>{guide[guideStep].title}</h3>
                    <p>{guide[guideStep].text}</p>
                  </div>
                  <p className="guide-note">The night is paused until you finish or skip this guide.</p>
                  <div className="guide-actions">
                    <button onClick={() => setGuideStep((s) => Math.max(0, s - 1))} disabled={guideStep === 0}>Back</button>
                    {guideStep < guide.length - 1 ? (
                      <button className="primary" autoFocus onClick={() => setGuideStep((s) => s + 1)}>Next</button>
                    ) : (
                      <button className="primary" onClick={() => setGuide(false)}>Start the night</button>
                    )}
                  </div>
                </div>
              </div>
            )}
            {h && paused && !over && !guideActive && (
              <div className="overlay" role="dialog" aria-label="Paused">
                <div className="overlay-card">
                  <h2>Paused</h2>
                  <button className="primary" onClick={togglePause}>Resume</button>
                </div>
              </div>
            )}
          </div>

          <div className="under-map">
            {toasts.length > 0 && (
              <div className="toasts" role="status" aria-live="polite">
                {toasts.map((t) => (
                  <div key={t.id} className="toast">{t.text}</div>
                ))}
              </div>
            )}

            <div className="hint" aria-live="polite">{h ? h.hint : ''}</div>
            {h && h.roomHint && <div className="room-hint" aria-live="polite">{h.roomHint}</div>}

            <div className="meter-row">
              <span className="meter-label">Noise</span>
              <div className="meter" role="meter" aria-label="Noise" aria-valuemin={0} aria-valuemax={1} aria-valuenow={h ? h.noise : 0}>
                <div
                  key={`meter-${flash.meter}`}
                  className={`meter-fill kind-${h?.noiseKind || 'still'} ${flash.meter ? 'pulse' : ''}`}
                  style={{ width: `${Math.round((h?.noise || 0) * 100)}%` }}
                />
              </div>
              <span className="meter-text">{h ? NOISE_LABEL[h.noiseKind] : NOISE_LABEL.still}</span>
            </div>

            <div className="legend">
              <span><i className="lg solid" /> Certain</span>
              <span><i className="lg dotted" /> Guess or memory</span>
              <span><i className="lg mint" /> Evidence</span>
              <span><i className="lg apricot" /> Warning</span>
            </div>

            <div className="touch-pad" aria-label="Touch controls">
              <div className="dpad">
                <button className="tbtn d-up" aria-label="Move up" {...hold('t_up')}>▲</button>
                <button className="tbtn d-left" aria-label="Move left" {...hold('t_left')}>◀</button>
                <button className="tbtn d-right" aria-label="Move right" {...hold('t_right')}>▶</button>
                <button className="tbtn d-down" aria-label="Move down" {...hold('t_down')}>▼</button>
              </div>
              <div className="actions">
                <button className="tbtn" aria-label="Run (hold)" {...hold('t_run')}>Run</button>
                <button className="tbtn" aria-label="Lamp" {...tap('flash')}>Lamp</button>
                <button className="tbtn" aria-label="Door" {...tap('door')}>Door</button>
                <button className="tbtn" aria-label="Examine" {...tap('examine')}>Examine</button>
                <button className="tbtn wide" aria-label="Hide" {...tap('hide')}>Hide</button>
              </div>
            </div>
          </div>
        </section>

        <aside className="rail" id="journal-rail">
          <Panel
            id="journal"
            title="Journal"
            open={open.journal}
            onToggle={toggle}
            right={h && <span className="count">{possibleCount} possible</span>}
          >
            <p className="jmeta">{h && h.hunt.number > 0 ? `Hunt ${h.hunt.number} of ${h.hunt.total}` : 'Quiet hours'}</p>
            <div className="jgrid" role="table" aria-label="Entities by evidence">
              <div className="jrow jhead" role="row">
                <span role="columnheader">Entity</span>
                {EV_ORDER.map((k, i) => (
                  <span key={k} role="columnheader" title={EVIDENCE[k]} aria-label={EVIDENCE[k]}>{i + 1}</span>
                ))}
              </div>
              {GHOSTS.map((g) => {
                const out = !!h?.ruledOut[g.name];
                const possible = candidates(g.name);
                const dim = out || !possible;
                return (
                  <div key={g.name} role="row" className={`jrow ${dim ? 'is-dim' : ''}`}>
                    <button
                      className="jname"
                      role="rowheader"
                      aria-pressed={out}
                      aria-label={`${g.name}${out ? ', ruled out' : ''}${!possible ? ', no longer matches' : ''}. Press to ${out ? 'restore' : 'rule out'}`}
                      onClick={() => ruleOut(g.name)}
                    >
                      {g.name}
                    </button>
                    {EV_ORDER.map((k) => {
                      const has = g.ev.includes(k);
                      const found = !!h?.found[k];
                      const cls = !has ? 'none' : found ? 'found' : 'todo';
                      return (
                        <span
                          key={k}
                          role="cell"
                          className={`jcell ${cls}`}
                          aria-label={!has ? `${EVIDENCE[k]}: not its evidence` : found ? `${EVIDENCE[k]}: found` : `${EVIDENCE[k]}: could be it, not found yet`}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <ol className="ev-key">
              {EV_ORDER.map((k, i) => (
                <li key={k} className={h?.found[k] ? 'is-found' : ''}>
                  <b>{i + 1}</b> {EVIDENCE[k]}{h?.found[k] ? ' · found' : ''}
                </li>
              ))}
            </ol>
            <p className="jkey muted">Solid = found. Dotted = could be it. Blank = not its evidence. Press a name to rule it out.</p>
            <div className="name-area">{nameStep()}</div>
          </Panel>

          <Panel id="log" title="Night log" open={open.log} onToggle={toggle}>
            <ol className="log">
              {(h?.messages || []).slice(0, 8).map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ol>
          </Panel>

          <Panel id="help" title="Controls" open={open.help} onToggle={toggle}>
            <ul className="help">
              <li>Move: WASD or arrow keys</li>
              <li>Run: hold Shift (loud)</li>
              <li>Talk: hold E (loud)</li>
              <li>Lamp: F · Tools: 1 to 6</li>
              <li>Door: Q · Examine: X · Hide: H</li>
              <li>Pause: P · Restart: R</li>
              <li>Hiding spots (mint trim) hide you while you stay still.</li>
            </ul>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
