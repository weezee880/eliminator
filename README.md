# Sector Sentinel

A browser arcade game in the style of early 1980s horizontally scrolling shooters. You patrol a
planetary defence sector and stop raiders from carrying off its power cells. Plain HTML, CSS and
JavaScript: no libraries, no build step, no server.

## How to play

- Eight stations each hold a power cell (the "energy reservoirs"). **Harvesters** try to lift them away.
- Shoot a Harvester before it takes hold to save the cell. Shoot it while it is climbing and the cell falls.
- Fly into a falling cell to catch it, then carry it to any empty station.
- A cell that falls from too high smashes. A Harvester that escapes with one turns into a **Ravager**.
- Lose all eight and the fight moves to deep space, with faster enemies and no ground.
- Flying into a cell on its station recharges one pulse, once per station per wave.
- You start with four ships and two pulses. Extra ship every 20,000 points, extra pulse every 10,000.

| Enemy | Behaviour | Points |
|---|---|---:|
| Harvester | Steals power cells | 200 |
| Skimmer | Sweeps fast, changes height, drops mines | 300 |
| Carrier | Slow and tough, launches Wasps | 800 |
| Wasp | Chases and lunges at you | 100 |
| Ravager | Charges and fires; born of a successful theft | 400 |
| Mine | Drifts; do not touch | 50 |

## Controls

| Action | Keyboard | Touch | Gamepad (Xbox layout) |
|---|---|---|---|
| Fly | Arrows or WASD | Direction pad | Left stick or D-pad |
| Fire | Space | FIRE | A or right trigger |
| Electromagnetic pulse | Enter | PULSE | B |
| Emergency jump | H | JUMP | X |
| Pause | P or Escape | PAUSE | Start |
| Sound on/off | M | Settings | Settings |

Keys can be remapped in **Settings**, which also has retro or enhanced graphics, volume, reduced
flashing, scanlines, glow, screen size and touch controls.

Modes: one player, two players taking turns, and practice (unlimited ships, no high score), each at
Beginner, Standard or Expert skill. The ten best scores are kept in your browser.

## Run it locally

```sh
python3 -m http.server 8080      # then open http://localhost:8080
node --test tests/*.test.js      # Node 18 or later
```

Opening `index.html` straight from disk also works (without offline caching).

## Deploy to GitHub Pages

The included workflow (`.github/workflows/deploy.yml`) tests and publishes the `main` branch.

1. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Merge or push to `main`.
3. The game appears at `https://USERNAME.github.io/REPOSITORY/`.

## Architecture

The simulation runs at a fixed 60 steps a second and never touches the page; rendering reads its state.

| File | Purpose |
|---|---|
| `js/config.js` | All tunable numbers |
| `js/world.js` | Wraparound maths, terrain, stations |
| `js/player.js` | Flight and camera |
| `js/game.js` | A run's state, scoring, fixed timestep |
| `js/combat.js` | Weapons, pulse, jump, collisions, ship loss |
| `js/enemies.js` | One state machine per enemy |
| `js/waves.js` | Wave make-up and transitions |
| `js/reservoirs.js` | Power-cell states |
| `js/renderer.js`, `sprites.js`, `effects.js`, `hud.js` | Drawing, sprites, pixel font, radar |
| `js/ui.js`, `storage.js` | Screens, menus, settings, high scores |
| `js/input.js`, `controls.js` | Keyboard, touch, gamepad |
| `js/audio.js` | Synthesised sound |
| `js/debug.js`, `main.js` | Developer mode, start-up |
| `sw.js` | Offline cache |

**Debug mode (F2):** shows frame rate, positions, velocity, camera, speed multiplier, collision boxes
and enemy states. While on: `R` restart wave, `N` next wave, `1`–`6` spawn an enemy, `T` restore cells,
`I` invulnerability. A session that used it cannot set a high score.

## Configuration

Edit `js/config.js`. Distances are retro pixels (the screen is 160 × 60) and speeds are per second.

| Key | Controls |
|---|---|
| `world` | World width, station count and heights, terrain, stars |
| `player` | Speed, acceleration, drag, camera position, lives |
| `weapon`, `pulse`, `jump` | Fire rate and range, pulse charges and radius, jump cooldown |
| `enemies`, `enemyShot` | Size, health, speed and points of each hostile |
| `reservoir` | Fall speed and the safe drop height |
| `scoring` | Rescue and wave bonuses |
| `waves` | Wave mixes, caps and how fast they get harder |
| `difficulty` | Beginner, Standard and Expert multipliers |

## Inspiration

The look and feel pay tribute to *The Eliminator* for the TRS-80 (Adventure International, 1981) and
the arcade defence shooters of its day. All code, sprites, sounds and level design here are original,
and this project is not affiliated with or endorsed by the makers of those games.

## Licence

MIT. See [LICENSE](LICENSE).
