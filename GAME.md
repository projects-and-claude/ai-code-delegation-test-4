# Wildlands Sweep — mobile open-world FPS

A first-person shooter for phone browsers, set in an open 380 × 380 m world. The whole game is in `index.html`, and three.js loads from cdnjs.

## Controls (hold the phone sideways)
| Control | What it does |
|---|---|
| **Left stick** (touch anywhere on the left half) | Walk. Push it all the way forward to sprint: the field of view widens and the gun lowers. |
| **Right stick** (touch anywhere on the right half) | Aims by how far you push it, and **fires the whole time your thumb is down**. Aiming slows a little while the crosshair is on an enemy. |
| **SWAP** | Switch between the rifle and the shotgun |
| **JUMP** | Jump (you can climb onto ruins) |
| Computer | WASD to move, mouse to aim, hold click to fire, Space to jump, Shift to sprint, Q to swap, R to reload |

## The world
- Rolling hills, lakes you can wade through (slowly), sandy shores, rocky slopes and snowy mountains at the edges.
- More than 400 trees grouped into forests, about 180 rocks, and 14 clusters of stone ruins you can take cover behind or stand on.
- Sun with live shadows, drifting clouds, distance fog.
- A radar in the top-left shows enemies (purple: drones, orange: walkers) and health pickups (green).

## Weapon weight
- **Rifle:** 24 rounds, about 5 shots a second. Each shot kicks the camera up, and only about half of that recovers on its own, so long bursts climb. Bullets also spread more as you keep firing.
- **Shotgun:** 6 shells, 9 pellets a shot. Big kick, strong screen shake, knocks you back a step, knocks enemies back, and has a visible pump action.
- Every shot has a spring-driven kickback that overshoots slightly, a muzzle flash that lights up the area, a layered sound (crack, deep thump and outdoor echo), shells that eject and bounce off the ground, dust where shots hit, a quick field-of-view punch, and a short vibration on Android.
- Reloading starts on its own when the magazine is empty and has its own animation and sound.

## Camera
Head bob and sway that scale with your speed, a camera tilt when you strafe or turn, a dip when you land, shake from shots, nearby explosions and stomping walkers, and a gun that lags behind your aim.

## Enemies
- **Drones:** circle you at range and fire slow orange shots you can dodge (the shots aim where you're heading).
- **Walkers** (from wave 2): heavy four-legged chargers that take 10 hits, knock you back when they reach you, and shake the ground as they come.
- Health comes back on its own after 4 seconds without taking damage. Green crosses heal 35 HP.
