# Hollow House

A top-down browser game about naming what haunts a building before dawn. Built with React, Vite and canvas.

## Run

```bash
npm install
npm run dev
```

`npm run build` writes the release build to `dist/`.

## How to play

Find evidence with the right tool, hide during hunts, then name the entity in your journal before 6:00 AM. Naming needs two evidence types and 90 seconds. The first wrong name starts a hunt; the second loses the night.

| Action | Key |
|---|---|
| Move / run / talk | WASD or arrows / Shift / E |
| Tools / lamp | 1 to 6 / F |
| Examine / door / hide | X / Q / H |
| Pause / restart | P / R |

## Code

| File | Contents |
|---|---|
| `src/App.jsx` | React UI: level select, HUD, guide, journal, input, game loop |
| `src/game.js` | Game rules, entity behaviour and all balance numbers (`TUNING`) |
| `src/render.js` | Canvas drawing |
| `src/ghosts.js` | Entities, evidence and tools |
| `src/sound.js` | Synthesised sound effects |
| `src/levels/` | One data file per level, plus shared level rules |
