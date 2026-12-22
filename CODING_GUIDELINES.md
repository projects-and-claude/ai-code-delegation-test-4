# Coding guidelines

These are the rules for writing and changing code in this project. They apply to
humans and AI assistants alike. When a rule and a good reason to break it
disagree, follow the reason and leave a comment that explains it.

The project is a browser game: plain JavaScript (ES modules), three.js for 3D,
plain HTML/CSS for the HUD. There is no build step and no framework, and that is
on purpose. Anyone should be able to open a file and understand it without
installing anything.

---

## 1. Principles, in priority order

1. **Correct.** The code does what the game needs, on phones first.
2. **Readable.** Someone new can find where a behaviour lives within a
   minute and understand it within five.
3. **Easy to change.** Adding a weapon, enemy, sound or map piece means adding
   data or one new module, not editing ten places.
4. **Fast enough.** It hits 60 fps on a mid-range phone. Optimise only what is
   measured to be slow, and comment why.
5. **Short.** Short is good only after the four above are true. Never trade
   readability for fewer characters.

## 2. Project layout

```
index.html          markup for the HUD and menus, then the script tags
css/style.css       all styling
src/
  main.js           entry point: wires modules together, runs the frame loop
  config.js         every tunable number (speeds, damage, timings, sizes)
  settings.js       options chosen on the start menu and SETTINGS screen, saved in localStorage
  state.js          the small shared session state (mode, score, wave, clock)
  events.js         tiny publish/subscribe bus for cross-module events
  lib/three.js      the single place that touches the global THREE object
  util/             pure helpers with no game knowledge (math, random, dom)
  render/           renderer, scene, camera, frame pacing
  world/            everything static: terrain, bunker, scenery, sky, collision,
                    and the nav grid enemies route with
  player/           player physics and the camera rig (bob, shake, recoil)
  weapons/          weapon data, gun models, firing, view-model animation
  enemies/          one file per enemy type, the shared manager, enemy projectiles
  items/            things the player picks up (health crosses)
  fx/               short-lived effects: particles, shell casings
  audio/            synthesised sound effects
  input/            touch and keyboard/mouse, turned into one "intent"
tools/
  parity-test.js    proves a refactor didn't change the game (see section 16)
  ui/               HUD, radar, menu overlay
  game.js           the game rules: start, waves, scoring, damage to player
```

Rules for the layout:

- **One responsibility per module.** If you can't describe a file in one
  sentence without "and", split it.
- **Keep folders shallow.** One level under `src/` is enough.
- **New enemy, weapon or effect? Add a file next to its siblings** and
  register it in the folder's index or registry. Don't grow an existing file
  with an unrelated type.
- **Files stay under about 250 lines.** Past that, look for the seam to split
  at.

## 3. Dependencies between modules

- **Dependencies point one way:** `util`/`config`/`state`/`events` ← `render`
  ← `world` ← `player`/`fx`/`audio` ← `items` ← `enemies` ← `weapons` ←
  `game`/`ui`/`input` ← `main`. A module may import only from layers to its left or from its own
  layer.
- **No circular imports.** When a lower module needs to tell a higher one
  something (for example "an enemy died"), it emits an event on the bus in
  `events.js`. The higher module subscribes.
- **`main.js` is the only module that wires input actions to gameplay
  functions.** Input modules never import gameplay modules directly.
- **Import exactly what you use**, by name. No `import * as` except for
  `THREE`.
- **Only `src/lib/three.js` reads `window.THREE`.** Everything else imports
  `THREE` from there, so swapping in a different three.js build is a
  one-line change.

- **Enemy movement goes through `enemies/movement.js`:**
  - **`moveEnemy`:** use it for any change of position, including knockback, so enemies collide the same way the player does.
  - **`routeToPlayer`:** use it to decide where an enemy heads next.
  - **Don't move an enemy's position directly.**
- **Whether an enemy chases or patrols comes from `chooseIntent` in `movement.js`.**
  - **Roles** (`roles.js`): guards route on domain-limited nav layers such as `ground-inside`.
  - **Attack slots** (`attackSlots.js`): slots go to the enemies nearest by route.
  - **Patrolling** is in `patrol.js`.
  - **Charging** (`shouldCharge`): with both in the bunker, `chooseIntent` returns 'chase' and `routeToPlayer` returns the player's position.
  - **OLD mode** keeps each enemy in its spawn domain inside `moveEnemy`. `legacyMovement.js` holds the first version's door waypoints and wall sliding, used while chasing when "New route-finding" is off and always in wave 1 (`usesLegacyRouting`); outside OLD mode `isUnsticking` hands a stuck enemy to the nav grid for a few seconds, and doorways are always passed through: don't build new behaviour on it.
  - **Menu options** live in `src/settings.js`.

## 4. State

- **Shared mutable state lives in a few named objects**, each owned by one
  module:
  - `session` (`state.js`): mode, score, wave, clock.
  - `player` (`player/player.js`): position, velocity, look angles, health.
  - `cameraFx` (`player/cameraRig.js`): trauma, recoil, bob, and so on.
  - `arsenal` (`weapons/weapons.js`): current weapon, cooldowns, ammo.
  - Lists such as `enemies`, `projectiles`, `pickups` and `particles` belong to
    their own modules.
- **Only the owning module writes its state.** Other modules read it or call
  the owner's functions (`addTrauma(0.3)` rather than `cameraFx.trauma += 0.3`).
  The exception is the player's look angles, which input, recoil and the camera
  rig all change by design. Comment the places where that happens.
- **No new globals.** Never attach anything to `window`.
- **Reset everything for a new run in one place:** the `reset…()` function of
  the owning module, called from `game.startRun()`.

## 5. Naming

- **Spell words out:** `position`, `velocity`, `cooldown`, `distance`, not `p`,
  `vel`, `cd`, `d`. Allowed short names:
  - loop indices `i`, `j`
  - `x`, `y`, `z` for coordinates
  - `dt` for the frame time in seconds
  - `dx`, `dz` for coordinate differences
  - `THREE`
- **Functions are verbs** (`spawnEnemy`, `updateDrones`, `groundHeightAt`).
  **Booleans read as questions** (`isGrounded`, `isInsideBunker`, `canSee`).
- **Constants in `config.js` use `UPPER_SNAKE_CASE`** inside named groups:
  `PLAYER.SPRINT_SPEED`, `WEAPONS.rifle.fireInterval`.
- **Put the unit in the name when it isn't obvious:** `reloadSeconds`,
  `rangeMeters`, `turnRadiansPerPixel`.
- **Use the same word for the same thing everywhere:**
  - "trauma" is camera shake energy
  - "kick" is camera recoil
  - "knockback" is a push on an enemy
  - "push" is a push on the player
  - "intent" is what the input wants this frame
- **Name files in camelCase after their main export:** `cameraRig.js` exports
  `updateCameraRig`.

## 6. Numbers and tuning

- **Every number a designer might want to tune goes in `config.js`**, with a
  comment giving its unit and what raising it does. This covers speeds, damage,
  cooldowns, ranges, counts, colours of gameplay elements, and the sizes of the
  world and bunker.
- **Purely visual construction numbers can stay next to the code that uses
  them**: the size of a gun's stock, the offset of an eye on a drone. Group
  them in a small table or object, not scattered across a long expression.
- **No unexplained magic numbers in logic.** Write
  `if (distance < ENEMIES.walker.meleeRange)`, not `if (d < 2.6)`.
- **Angles are in radians and distances in metres** (1 unit = 1 m). Times
  are in seconds, except that DOM timers take milliseconds: name those
  `…Ms`.

## 7. Functions

- **A function does one thing at one level of abstraction.** The frame
  update reads like a list of steps: `updatePlayerMovement(dt, intent)`,
  `updateWeapons(dt, intent)`, `updateEnemies(dt)`.
- **Aim for 40 lines or fewer.** Longer is acceptable only for a flat,
  sequential recipe, such as building a model.
- **Use at most four parameters.** Beyond that, pass an options object with
  named fields.
- **Return early** instead of nesting `if`s.
- **Don't reach into another module's objects to make big changes.** Call a
  function that says what you mean.
- **Keep pure helpers pure:** `util/` functions don't touch the scene, DOM or
  state.

## 8. Formatting

- **Use 2-space indentation, semicolons and single quotes.** Wrap lines at
  about 100 characters.
- **Put one statement on each line.** Never chain unrelated statements with
  `;` on one line.
- **Use braces on every `if`/`for` body that is longer than a single short
  statement.**
- **Put spaces around operators and after commas.**
- **Write leading zeros on decimals** (`0.5`, not `.5`). It's easier to
  read.
- **Use blank lines to separate the steps of a function**, as paragraphs.

## 9. Comments

- **Every module starts with a short header comment** saying what it is for
  and what it owns.
- **Comments explain *why* or *what the player feels*, not *what the code
  does*.** For example: "only ~55 % of recoil recovers on its own, so long
  bursts climb".
- **Every exported function gets a one-line description**, plus its units
  when they aren't obvious.
- **No commented-out code.** Git remembers it.
- **TODOs name what's missing:** `// TODO: enemies ignore ruins when moving`.

## 10. Three.js practices

- **Create geometries and materials once and share them.** Never create
  them inside the per-frame update, except for an object that is being
  spawned.
- **Everything spawned at runtime must be removed with `scene.remove`** when
  it dies, through the owner's `remove…`/`clear…` function.
- **Reuse scratch vectors** (`const tmp = new THREE.Vector3()` at module
  level) in hot paths. Allocations in the frame loop cause stutter on phones.
  Where existing behaviour depends on allocation-free code paths, don't
  change them as part of an unrelated edit.
- **Instanced meshes for anything repeated more than about 20 times**, such as
  trees and rocks.
- **Put every gameplay raycast through one helper** so that what bullets can
  hit is defined in one place.

## 11. Game loop and timing

- **One `requestAnimationFrame` loop, in `main.js`.** It clamps `dt` to 50 ms
  so a background tab doesn't teleport anything.
- **Run the frame update in a fixed, documented order:** input → player →
  weapons → camera → view-model → enemies → projectiles → pickups → HUD →
  effects → render. Changing the order changes how the game feels. Treat a
  reorder as a gameplay change.
- **The loop skips some screen refreshes to save battery** (`render/framePacing.js`):
  - **How:** a skipped refresh does no work at all, and the next frame's `dt` covers the time it skipped.
  - **What this means for new code:** never assume one frame per refresh. Keep everything `dt`-based.
- **Don't rewrite DOM values every frame when they haven't changed.** Use the write-if-changed helpers in `ui/hud.js`.
- **Use `setTimeout` only for cosmetic, fire-and-forget events** (hiding a
  muzzle flash, a delayed shell ejection). Anything that affects gameplay goes
  through `dt`-based timers.
- **Smoothing uses `x += (target - x) * Math.min(1, dt * rate)`**, so the rate
  reads as "per second".

## 12. Input

- **Input modules turn raw events into one `intent` object per frame**:
  move vector, trigger held, sprint key. They also expose discrete actions
  (jump, swap, reload) through callbacks registered by `main.js`.
- **Gameplay code never reads touches or keys directly.** It reads the
  intent.
- **Touch handlers call `preventDefault`** so the page doesn't scroll or zoom.
  Use passive listeners only where `preventDefault` isn't needed.
- **Every control has a desktop equivalent** for testing.

## 13. Audio

- **Sounds are synthesised in `audio/sfx.js`** and exposed as named
  functions (`sfx.rifle()`).
- **The audio context is created on the first user gesture**, when the PLAY
  button is pressed.
- **Sound calls never throw.** A missing or blocked audio device must not
  break the game.

## 14. UI and CSS

- **The structure lives in `index.html`; styling lives in `css/style.css`;
  `ui/*.js` only updates text, classes and the few style values that change.**
- **The HUD doesn't catch pointer events** except for real buttons.
- **Touch targets are at least 44 px.**
- **Use IDs for things scripts touch and classes for shared looks.** Look up
  each element once and keep the reference.

## 15. Errors and robustness

- **Guard browser features that may be missing:** `navigator.vibrate`,
  pointer lock and `AudioContext`. Fail quietly; the game must still be
  playable.
- **Don't swallow errors in game logic.** `try/catch` only wraps browser APIs
  that are known to throw for reasons outside our control.

## 16. Making changes

- **Separate refactors from behaviour changes.** A refactor commit must not
  change what the player sees or feels. A behaviour change gets its own commit
  with a message that says what changes for the player.
- **Check a refactor with the parity test:** the same seeded run with fake
  timers must produce identical HUD readings and screenshots before and after
  (see `tools/parity-test.js`).
- **Check every change on a phone-sized viewport**, portrait and landscape,
  before calling it done.
- **Make small commits.** The message starts with a verb in the imperative
  ("Add walker melee knockback").
- **When you add a weapon or enemy, update `GAME.md`.**

## 17. Extending: checklists

**A new weapon**
1. Build its model in `weapons/models.js` (export a function that returns a
   `THREE.Group`).
2. Add an entry to `WEAPONS` in `config.js` with every field the rifle has.
3. Add its sound to `audio/sfx.js` and point the entry's `sound` field at it.
4. Add it to the swap order in `weapons/weapons.js`.

**A new enemy**
1. Create `enemies/<name>.js` exporting `create<Name>()` and
   `update<Name>(enemy, dt, context)`.
2. Add its tuning to `ENEMIES` in `config.js`.
3. Register it in `ENEMY_TYPES` in `enemies/enemies.js`.
4. Decide which waves it appears in (`game.js`), and give it a radar colour.

**A new map piece**
1. Static geometry goes in `world/`, and it must add its colliders to
   `world/collision.js`.
2. If bullets should stop on it, add its meshes to the solid list.
3. Code that uses the seeded random generator runs at load in a fixed order.
   Adding calls changes every piece generated after them, so add new
   generators at the end.
