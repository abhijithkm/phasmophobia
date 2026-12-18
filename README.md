# Hollow House

A top-down browser game about naming what haunts a building before dawn. Built with React, Vite and canvas.

## Run

```bash
npm install
npm run dev
```

`npm run build` writes the release build to `dist/`.

## How to play

Find evidence with the right tool, hide during hunts, then name the entity in your casebook before 6:00 AM. Naming needs two evidence types and a minimum time, shown in the casebook. The first wrong name starts a hunt you must survive before naming again; the second loses the night.

The **nightly challenge** gives everyone the same place, floor plan and entity each day, with one try. The place follows the weekday: easiest on Monday, hardest on Saturday. Results are kept in the player's browser and can be shared without naming the entity.

| Action | Key |
|---|---|
| Move / run / talk | WASD or arrows / Shift / E |
| Tools / lamp | 1 to 6 / F |
| Examine / door / hide | X / Q / H |
| Walk with a joystick instead | Pause, then Walk with |
| Sound on or off | M |
| Pause | P or Esc |
| New night, once this one is over | R |

## Visitor counts

Vercel Web Analytics counts visits, with no cookies and no server of our own. Switch it on in the Vercel project under Analytics; the counts appear there. Nothing is sent from `npm run dev`.

## Code

| File | Contents |
|---|---|
| `src/App.jsx` | React app: top bar, map, guide, pause and result cards, input, game loop |
| `src/ui/` | Opening screen, bell board (tools), casebook (suspects), icons and the eight entity portraits |
| `src/game.js` | Game rules, entity behaviour and all balance numbers (`TUNING`) |
| `src/render.js` | Canvas drawing: floors, walls, light, entity, player |
| `src/props.js` | Furniture and hiding-place art |
| `src/ghosts.js` | Entities, evidence and tools |
| `src/daily.js` | Nightly challenge: today's night from the date, one try, streak and the result to share |
| `src/random.js` | Random numbers, seeded while a nightly is built so everyone gets the same night |
| `src/record.js` | Wins, earliest times and named entities, saved in the player's browser |
| `src/sound.js` | Sound effects and background atmosphere, made in code with no audio files |
| `src/levels/` | One data file per place, shared level rules, and `generate.js`, which builds a new floor plan every night |
| `public/` | Site icon and the picture shown when the link is shared. The tags are in `index.html` |
