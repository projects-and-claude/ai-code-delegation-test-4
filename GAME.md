# Wildlands Sweep — mobile FPS

A first-person shooter for phone browsers. Half of it is a concrete bunker and half is the open countryside around it, about 176 × 176 m in total. The whole game is in `index.html`, and three.js loads from cdnjs.

## Fullscreen
Hold the phone sideways and tap: the game switches to fullscreen and locks to landscape. This works in Chrome, Edge, Firefox, Samsung Internet and Opera on Android, and in Safari on iPad. Safari on iPhone doesn't let web pages go fullscreen, so there the game runs in the normal browser view.

## Battery
- **Frame cap:** the game draws at most 60 frames a second during play and 30 on the menu and game-over screens. Phones with 90–144 Hz screens would otherwise draw up to 144 a second. A 120 Hz screen draws at 60; a 90 Hz one still draws at 90, because 45 would look choppy.
- **Resolution:** the 3D view renders at up to 1.5× the screen's CSS pixels, instead of the phone's full 2–3×, to save GPU work.
- **HUD:** text and bars update only when their values change.
- **Tuning:** the limits are in `RENDER` in `src/config.js`.

## Controls (hold the phone sideways)
| Control | What it does |
|---|---|
| **Left stick** (always in the bottom-left corner) | Walk. Push it all the way forward to sprint. |
| **Red stick** (always in the bottom-right corner) | **Moves you** in the direction you push it, and **fires the whole time your thumb is on it**. It doesn't turn the camera. |
| **Drag anywhere else** | Turns the camera. Turning slows a little while the crosshair is on an enemy. |
| **SWAP / JUMP** | Next to the red stick |
| Computer | WASD to move, mouse to aim, hold click to fire, Space to jump, Shift to sprint, Q to swap, R to reload |

## The map
- **Bunker** (64 × 64 m, centre of the map): the corridors and rooms from the first FPS version, now with a roof, warm ceiling lamps and a door in the middle of each side. You start inside, at a random spot by an outer wall, away from the doors.
- **Outside:** a ring of hills, lakes, forest, rocks and 7 groups of stone ruins, with mountains around the edge. It's much smaller than before, so fights stay at a range where you can aim.
- Enemies spawn both inside and outside and find their way to you through the corridors and doors. Walkers go around trees, rocks and ruins; drones fly over them but never through the bunker. Walls block their shots and yours.
- Ruins never stand against the bunker or in front of its doors.

## Who chases you
Choose a system on the start menu. The choice and sliders are remembered and apply from the next PLAY.
- **Roles:**
  - **Hunters** chase you anywhere.
  - **Inside guards** chase you only while you're in the bunker; **outside guards** only while you're outside.
  - **When you leave a guard's domain:** the guard keeps attacking for about 4 seconds, then gives up and patrols its own area, away from the doors.
  - **Sliders:** set the mix (default one third each). Wave 1 has no outside guards.
- **Attack slots:**
  - **Who chases:** only the closest few enemies, by route, chase and attack. The slider sets how many (1–15, default 4).
  - **Everyone else:** patrols where they are.
  - **Wave 1:** spawns inside the bunker.
- **Both:** roles decide who may chase you; then only the closest few of those (the Chasers slider) actually do. Both sets of sliders show. Guards that can't chase you never take a slot.
- **Old:** the behaviour of the first version. No sliders.
  - **Everyone chases you,** all the time.
  - **Nobody leaves the area it spawned in** (the bunker, or everything outside it). Enemies still head for you as if they could, so the ones on the other side wait and press at the doors.
- **SETTINGS** (the small button above PLAY) opens a screen with the options for every mode. BACK returns to the menu.
  - **Drone height:** **LOW** (default): drones fly 2.3 m above the ground everywhere, as low as in the bunker. **OLD:** outside they hug the ground 4.5 m up and bob more, as in the first version.
  - **Charge in the bunker** (off by default): while you and an enemy are both in the bunker, it comes straight at you, sliding along walls.
  - **New route-finding** (off by default): chasing enemies use the nav grid. Off, they use the first version's door waypoints and wall sliding; outside OLD mode an enemy that stops making progress follows the nav grid for 3 seconds, so chasers still get through doors and out of the bunker. Guards (and everyone in OLD mode) still can't leave their area.
- **Wave 1 always:** spawns everyone inside the bunker, with only hunters and inside guards (in the sliders' ratio); charges in the bunker; uses the old route-finding.
- A radar in the top-left (about 45 m range) shows enemies and health pickups.

## Weapon weight
- **Rifle:** 24 rounds, about 5 shots a second. Each shot kicks the camera up, and only about half of that recovers on its own, so long bursts climb. Bullets also spread more as you keep firing.
- **Shotgun:** 6 shells, 9 pellets a shot. Big kick, strong screen shake, knocks you back a step, knocks enemies back, and has a visible pump action.
- Every shot has a spring-driven kickback that overshoots slightly, a muzzle flash that lights up the area, a layered sound (crack, deep thump and outdoor echo), shells that eject and bounce off the ground, dust where shots hit, a quick field-of-view punch, and a short vibration on Android.
- Reloading starts on its own when the magazine is empty and has its own animation and sound.

## Camera
Head bob and sway that scale with your speed, a camera tilt when you strafe or turn, a dip when you land, shake from shots, nearby explosions and stomping walkers, and a gun that lags behind your aim.

## Enemies
- **Drones:** fly level outside, at about 10 m, climbing only over tall hills, and drop smoothly to a low hover as they come near the bunker. They circle you at range and fire slow orange shots you can dodge (the shots aim where you're heading).
- **Walkers** (from wave 2): heavy four-legged chargers that take 10 hits, knock you back when they reach you, and shake the ground as they come.
- Health comes back on its own after 4 seconds without taking damage. Green crosses heal 35 HP.
