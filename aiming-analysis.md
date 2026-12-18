# Aiming on mobile: analysis and possible solutions

Analysis of three reported problems in the mobile FPS:

1. **Close range, enemy not in front:** it takes a long time to bring the aim onto it (easy when it's already in front).
2. **Medium and long range:** hard to hit at all, and worse because the camera can't be moved precisely while firing.
3. **Enemies behind the player:** they often stand behind and shoot, and the player can't tell why their health drops.

This document reads only the current code (development branch `claude/amazing-mccarthy-6wju7k`) and changes nothing.
Numbers come from `src/config.js` and the modules cited. Screen numbers assume a typical phone held sideways, about 844 × 390 CSS pixels.

---

## Contents

1. [How aiming works today, in numbers](#1-how-aiming-works-today-in-numbers)
2. [The problems, one at a time](#2-the-problems-one-at-a-time)
3. [The problems in combination](#3-the-problems-in-combination)
4. [Root causes](#4-root-causes)
5. [Solutions](#5-solutions)
   - A. [Look input](#a-look-input)
   - B. [Firing and looking at the same time](#b-firing-and-looking-at-the-same-time)
   - C. [Weapon stability](#c-weapon-stability)
   - D. [Aim assistance](#d-aim-assistance)
   - E. [Knowing where threats are](#e-knowing-where-threats-are)
   - F. [Enemy behaviour](#f-enemy-behaviour)
   - G. [View and camera](#g-view-and-camera)
   - H. [Settings](#h-settings)
6. [How solutions interact](#6-how-solutions-interact)
7. [Suggested packages](#7-suggested-packages)
8. [How to measure whether it worked](#8-how-to-measure-whether-it-worked)
9. [Open questions for you](#9-open-questions-for-you)

---

## 1. How aiming works today, in numbers

### Controls (`src/input/touch.js`, `src/input/intent.js`)

- **Left stick:** moves the player.
- **Right fire stick:** moves the player and holds the trigger while touched. It never turns the camera; that was your requirement.
- **Look:** a drag on any other part of the screen turns the camera, with **linear** sensitivity `LOOK.TOUCH_RADIANS_PER_PIXEL = 0.0055`.
  - Turning 90° takes 286 px of drag; turning 180° takes 571 px.
  - A comfortable thumb swipe is about 150–250 px. **Turning around therefore takes 2–4 swipes**, each followed by lifting and replacing the finger.
- **On screen:** at the centre, one radian of view is about 254 CSS px, so 1 px of finger moves the image about 1.4 px.

### The hand problem, which matters most

- **During firing:**
  - The left thumb is on the move stick, and the right thumb is on the fire stick.
  - **Nothing is free to drag the view.** While firing, the only way to aim is to let go of moving, or to use a third finger.
  - That is what "can't move the camera precisely during firing" means in practice.

### Aim slowdown (`main.js`, `weapons.js`: `isAimingAtEnemy`)

- **When it applies:** each frame, one ray from the camera centre is tested against enemies. If it hits, look speed is multiplied by `0.6`.
- **It's on or off:** it applies only while the exact centre is on the model. On a small or distant target, the moment you slide off, speed jumps back to 100%, which makes overshooting **worse**, not better.
- **The ray uses the shaken camera:** it uses `camera.quaternion`, which includes screen shake, so while firing the slowdown flickers on and off.

### Where bullets go (`weapons.js`: `firePellet`)

- **The ray:** each pellet is a ray from `camera.position` along `camera.quaternion`. **The camera rotation includes screen shake** (`cameraRig.js`), so shake moves real shots, not only the picture.
- **Spread:**
  - Rifle `baseSpread 0.012` (±0.36 m at 30 m), a square, not a circle.
  - Rifle bloom grows 0.008 per shot but recovers 0.08/s × 0.19 s = 0.015 between shots, so **rifle bloom never builds up**. Spread is not the rifle's problem.

### Recoil (`weapons.js`: `applyShotFeedback`, `cameraFx.js`, `cameraRig.js`)

- **Pitch kick:** each rifle shot kicks pitch up `0.032` (±15%). Only 55% of that is recovered on its own, so **0.0144 rad stays per shot** (about 3.7 screen px, or 0.43 m at 30 m).
  - After **3 shots** the stream has climbed about 1.3 m, above a drone's body (1.5 m wide, about 1 m tall).
  - A full 24-round magazine climbs about **0.35 rad (20°)**.
  - Holding the stream down would need about 2.6 px of downward drag per shot, but no finger is free (see above).
- **Yaw kick:** each shot adds a random ±0.012 rad that never recovers, a random walk of about 0.007·√n rad. After 9 shots that's about 0.02 rad, or 0.6 m at 30 m.
- **Shake:** each rifle shot adds 0.28 trauma, which decays 1.4/s. Trauma creeps up over a burst (about 0.28 → 0.6). Shake is trauma² × 0.06 rad, so **up to about 0.02 rad (0.6 m at 30 m) of jitter in where bullets actually go**. The shotgun adds 0.62 trauma per shot.

### Enemies (`enemies/drone.js`, `walker.js`, `projectiles.js`)

- **Drones outdoors:**
  - They circle the player at 9–16 m, turning at 0.45 rad/s, with a vertical bob of ±1.2 m.
  - Seen from the player, a drone moves sideways at about **0.45 rad/s (26°/s)**. Tracking it needs about 82 px/s of continuous drag, or 136 px/s once the 0.6 slowdown applies — and again, no finger is free while firing.
- **Where drones are:**
  - Each drone starts at a random orbit angle and direction, so drones are spread **all around** the player.
  - The horizontal view is about 118° wide (75° vertical field of view at a 2.16 aspect ratio). **On average about two-thirds of drones are off screen**, and they fire whenever they have line of sight within 45 m.
- **Drone shots:** 9 damage, one every 1.8–3.2 s per drone (a little faster each wave). The shot is a ball travelling 20 m/s plus 1 per wave, aimed slightly ahead of where you're running. At 15 m it takes about 0.75 s to arrive, which is dodgeable if you could see it.
- **Walkers:** charge straight at you and hit for 18 when within 2.6 m. Their footsteps shake the camera when they're within 25 m, with no hint of direction.

### Feedback when you're hit (`game.js`, `ui/hud.js`, `audio/sfx.js`)

- **On screen:** the whole-screen red vignette flashes for 160 ms. It looks the same whichever way the hit came from.
- **Sound:**
  - `hurt` and the drone's firing `zap` are plain stereo-centred tones. The zap plays when a drone fires within 40 m, from any direction, so it tells you nothing about where.
- **Radar:**
  - 110 px across, in the top-left corner, with a 45 m range.
  - It shows enemies and pickups, but not projectiles, not your field of view, and not who hit you.
  - It's far from where your eyes are while aiming.

---

## 2. The problems, one at a time

### P1. Close range, enemy not in front: slow to acquire

- **What's happening:**
  - **Turning is slow:** with linear 0.0055 rad/px, a target 120° away needs about 380 px of drag, which is 2 swipes plus a lift and re-place. That's roughly 0.6–1.2 s, during which the enemy is also moving at up to 26°/s.
  - **Settling is slow:** after the big turn you have to settle on the target. The same linear sensitivity that was too slow for the turn is now fast (1.4 image px per finger px), and the on/off slowdown makes the hand-off jumpy.
  - **Why it's easy in front:** when the enemy is already in front, only the settling part exists, which is why it feels fine.
- **Underlying issue:** one linear sensitivity has to serve both "turn 150° quickly" and "move 3 px precisely". It can't do both. Every mobile and console shooter solves this with a **response curve** and/or **aim assist**, and this game has only a weak, binary slowdown.

### P2. Medium and long range: hard to hit

Several separate factors add up:

1. **Small targets:** a drone's body at 30 m is about 13 px wide; at 45 m about 8 px. A finger is about 40–60 px wide and covers the area you're aiming at.
2. **Recoil climb you can't counter:** the stream leaves a drone after about 3 shots, and correcting it needs a free finger.
3. **Shake moves real shots** by up to about 0.6 m at 30 m.
4. **The target moves sideways at about 26°/s and bobs vertically.** Hitting it needs continuous tracking, and again a free finger.
5. **The slowdown is binary** and uses the shaken camera, so on small targets it flickers rather than helps.
6. **The wide field of view** (about 118° horizontally) makes everything at range small.

### P2b. Can't look while firing

- **The problem:** this is a hand-layout problem, not a tuning problem. Both thumbs are busy, so aiming during fire is impossible without a third finger (the "claw" grip) or stopping movement.
- **Why it matters so much:** it multiplies everything in P2. Recoil, shake, target motion and slowdown flicker all assume a finger is available to correct them.

### P3. Shot from behind without knowing why

- **Most drones are off screen:** about two-thirds of drones are off screen at any moment, by geometry alone, and they fire freely.
- **No feedback says where:** hits give no direction, firing sounds aren't spatial, and the radar is small, in a corner, and doesn't show the attacker or incoming shots.
- **Regeneration hides the cause:** health comes back after 4 s, so damage feels random rather than tied to a cause you could see.

---

## 3. The problems in combination

| Combination | What happens | Consequence for solutions |
|---|---|---|
| **P3 × P1** | You get hit from behind, so now you have to turn 150°+, which is exactly the slow case. You lose more health while turning, and by the time you face the spot the drone has orbited elsewhere. | Awareness fixes alone aren't enough; turning has to be fast too. "Tap the indicator to turn" solutions fix both at once. |
| **P1 × P2** | A faster sensitivity helps turning but hurts precision at range; a slower one does the opposite. | A response curve, a zoom, or aim assist can separate the two. Just changing the number can't. |
| **P2 × P2b** | At range the target needs *continuous* correction, and while firing there's no finger to do it. | The highest-value fixes free a finger during firing or make corrections unnecessary (recoil that recovers, shake that doesn't move bullets, aim adhesion). |
| **P3 × P2b** | While firing at one enemy you can't glance around, and others shoot you from behind. | Awareness that needs no input (edge arrows, spatial audio) matters most during firing. |
| **Heavy feel × all** | The weight of the guns (kick, shake, FOV punch) comes from exactly the things that hurt accuracy. | Keep the *look* of weight but stop it from moving *real aim* (S13, S14, S15). |
| **Orbiting drones × all** | Drones circling at 26°/s, spread all around you, cause P1 (they leave the view), P2 (they move sideways) and P3 (they get behind you). | Changing drone behaviour (F) reduces all three. |

---

## 4. Root causes

| # | Root cause | Problems |
|---|---|---|
| R1 | Linear look sensitivity: one speed for big turns and fine aiming | P1, P2 |
| R2 | No finger can look while firing (both thumbs on sticks) | P2, P2b, P3 |
| R3 | Recoil leaves a permanent pitch climb and a random yaw walk | P2 |
| R4 | Screen shake moves the actual bullets | P2 |
| R5 | Aim slowdown is binary, centre-ray only, and uses the shaken view | P1, P2 |
| R6 | Small targets at range in a wide field of view | P2 |
| R7 | Drones orbit fast and all around the player | P1, P2, P3 |
| R8 | No direction in damage feedback, audio or radar | P3 |
| R9 | Enemies behind you are as dangerous as enemies in front | P3 |
| R10 | No quick way to turn toward a threat | P1, P3 |

---

## 5. Solutions

Each solution has the same parts:

- **What:** what changes.
- **Helps with:** which problems and root causes it addresses.
- **How in this code:** where it would go.
- **Tuning:** starting values.
- **Risks:** downsides and costs.
- **Verdict:** whether it's worth it.

Effort is rated S (small: under an hour), M (an afternoon) or L (a day or more).

---

### A. Look input

#### S1. Look response curve (acceleration)

- **What:** look speed depends on how fast the finger moves. Slow drags turn slowly and precisely; fast swipes turn much further per pixel.
  - Example: `radians = px × base × (1 + k × max(0, speed − threshold))`, or a power curve `gain = base × (speed / ref)^0.5`, with a cap.
- **Helps with:** P1 directly (R1): a quick flick turns 150° in one swipe. Also P2, because slow drags can be *less* sensitive than today (finer aim).
- **How in this code:** in `onTouchMove` (`input/touch.js`), compute finger speed from the change since the last move event and the event's `timeStamp`, and smooth it over 2–3 events, since touch timestamps are noisy. Put the curve in `config.js` as `LOOK.CURVE`.
- **Tuning:**
  - Below about 300 px/s: 0.004 rad/px, finer than today.
  - Above about 1500 px/s: 0.012 rad/px, so a 250 px flick turns about 170°.
  - Blend smoothly between them.
- **Risks:**
  - Curves feel "floaty" if they aren't smoothed or if the gain changes mid-swipe. Some players dislike any acceleration, so make it a setting.
  - Distance moved no longer maps one-to-one to angle, which breaks muscle memory a little.
- **Effort:** S.
- **Verdict: Strongly recommended.** It's the standard fix for R1, it's cheap, and it doesn't touch the guns' heavy feel.

#### S2. Separate horizontal and vertical sensitivity

- **What:** vertical look slower than horizontal, for example 0.7×.
- **Helps with:** P2. Most aiming error is horizontal tracking; vertical drags often come from accidental thumb drift.
- **How in this code:** split `TOUCH_RADIANS_PER_PIXEL` into X and Y values.
- **Risks:** fighting recoil climb then needs more drag (less relevant if S14 is done).
- **Effort:** S.
- **Verdict:** A nice addition alongside S1. Not a fix on its own.

#### S3. Flick momentum

- **What:** when you lift the finger after a fast swipe, the view keeps turning briefly and slows down, like a scrolling list.
- **Helps with:** P1: one quick flick can cover a 180° turn without re-placing the finger.
- **How in this code:** remember look velocity at `touchend`; in the frame loop add `velocity × dt` to yaw, and decay it (for example `exp(−8 dt)`). Cancel it on any new touch.
- **Risks:** overshooting is easy, and stopping needs a tap. It conflicts with precise aim if triggered by accident, so only apply it above a high speed threshold.
- **Effort:** S.
- **Verdict:** Optional. S1 covers most of the benefit with less surprise.

#### S4. Edge turning

- **What:** holding the look finger near the left or right screen edge keeps turning in that direction.
- **Helps with:** P1: no re-placing the finger for big turns.
- **Risks:** the screen edges are near the sticks and buttons. There's little space on phones, and accidental activation is likely.
- **Effort:** S.
- **Verdict:** Not recommended. S1 and S6 do this better.

#### S5. Quick-turn button (180°)

- **What:** a button, or a double-tap on the look area, that smoothly turns 180° in about 0.25 s.
- **Helps with:** P1 and P3, when the threat is directly behind (R10).
- **How in this code:**
  - A small button near `jump-button`.
  - The turn is a short tween on `player.yaw` in the frame loop, eased so the heavy camera feel stays.
- **Risks:**
  - It's blind: "behind" is rarely exactly 180°.
  - One more button. A double-tap conflicts with taps used to start a drag.
- **Effort:** S.
- **Verdict:** Useful but crude. S6 is the smarter version.

#### S6. Tap a threat to turn toward it

- **What:** tapping an off-screen enemy arrow (S25), a damage indicator (S24) or a radar blip smoothly turns the view to face that enemy, landing just short of it so you finish the aim yourself.
- **Helps with:** P1 and P3 together (R10, plus the P3 × P1 loop). The slowest case, an unseen attacker behind you, becomes about 0.3 s.
- **How in this code:**
  - `touch.js` already checks `touch.target.id` for buttons; add the indicator elements the same way.
  - Turn with a short eased tween of `player.yaw` (and optionally pitch) toward `atan2` of the enemy's offset.
  - End about 3° short, or exactly on it if S19/S20 assist is enabled.
- **Risks:**
  - It needs S24/S25 to exist first.
  - The tap targets have to be big enough, at least about 44 px.
  - It could feel like auto-play. Landing short and needing a deliberate tap keeps the player in charge.
- **Effort:** M (together with S25).
- **Verdict: Strongly recommended**, paired with S25. It solves the worst combination (P3 × P1) directly.

#### S7. Gyroscope aiming

- **What:** tilting the phone turns the camera, using the `deviceorientation` or `devicemotion` events, added on top of touch look. Common in mobile shooters.
- **Helps with:** P2 and P2b strongly (R2). Fine aiming needs **no finger**, so you can aim precisely while both thumbs move and fire. Small wrist movements are very precise for small corrections and tracking. Also P1 a bit.
- **How in this code:**
  - New `input/gyro.js` that reads the rotation rate (`DeviceMotionEvent.rotationRate`) and adds `rate × dt × gain` to yaw and pitch.
  - Use the rotation rate, not absolute orientation, to avoid drift and the problem of which way is "level".
  - Handle landscape-left versus landscape-right with `screen.orientation.angle`, which swaps the axes and their signs.
- **Browser support:**
  - **Android Chrome, Edge, Firefox:** work, on secure pages (GitHub Pages is HTTPS).
  - **iOS Safari:** needs `DeviceMotionEvent.requestPermission()` from a tap. The PLAY button is a natural place.
- **Tuning:**
  - Gain about 1.0–1.5 (1° of phone turns the view 1–1.5°).
  - A small dead zone, about 0.02 rad/s, to stop hand-tremor jitter.
  - A light low-pass filter.
- **Risks:**
  - Some players hate it (when sitting, lying down or on a bus), so it must be a toggle, and defaulting to off may be safer.
  - It complicates parity tests: it must be off when testing.
  - Turning the whole phone 180° isn't practical. Gyro handles fine aim; touch (S1/S6) still handles big turns.
- **Effort:** M.
- **Verdict: Strongly recommended as an option.** It's the most complete answer to "can't aim while firing", because it needs no extra finger.

---

### B. Firing and looking at the same time

These go straight at R2. Note your earlier rule: **the fire stick moves the player only and doesn't turn the camera.** All options except S8 keep it.

#### S8. Fire stick's sideways axis turns the camera (conflicts with your rule)

- **What:** pushing the fire stick left or right turns the view instead of strafing, while firing. This is how some twin-stick mobile FPS games work.
- **Helps with:** P2b, though with stick-rate turning, which is imprecise.
- **Risks:**
  - **It breaks your explicit requirement.**
  - Turning at a rate with a stick is worse for precision than dragging.
  - It loses strafing while firing.
- **Verdict:** Listed for completeness. **Not recommended** given your rule.

#### S9. Fire by dragging on the look area (a "fire-and-look" zone)

- **What:** a defined area on the right side (for example a band above the fire stick, or the right half outside the sticks) where a drag **both looks and fires**. The existing fire stick still moves and fires.
  - The player chooses per moment: the left thumb moves, and the right thumb either drags in the fire-and-look zone (aim and fire) or holds the fire stick (move and fire).
- **Helps with:** P2b (R2): you can fire and aim with the same thumb, like the left-stick-plus-fire-look layout many mobile FPS games use.
- **How in this code:**
  - In `onTouchStart`, a look-drag that begins inside the fire-and-look area sets `lookDrag.fires = true`.
  - `readIntent()` ORs it into `triggerHeld`.
  - Show a subtle outline for the area.
- **Risks:**
  - Accidental firing when you only want to look. It needs a clear, separate area, with normal look still available elsewhere, for example on the left half above the move stick.
  - Visual clutter.
- **Effort:** S–M.
- **Verdict: Recommended** if gyro (S7) isn't wanted. It's the most common mobile pattern for this exact problem.

#### S10. Auto-fire when the crosshair is on an enemy

- **What:** an optional mode where the gun fires on its own while the crosshair is over an enemy (with a short delay, about 0.1 s, and only within range). The fire stick still works.
- **Helps with:** P2b completely (R2): the right thumb only looks, the left thumb only moves, and the gun takes care of firing. Popular in casual mobile shooters.
- **How in this code:**
  - `isAimingAtEnemy()` already exists. In `updatePlaying`, `triggerHeld = intent.triggerHeld || (autoFire && aimedFor > 0.1)`.
  - Use the unshaken aim ray (S13), otherwise shake toggles it on and off.
- **Tuning:** it interacts with recoil. With auto-fire, recoil climb takes the crosshair off the target and stops the fire, which acts like natural burst control.
- **Risks:**
  - It lowers the skill ceiling and removes a lot of the satisfaction of firing a heavy gun. Recoil and heaviness are felt less because you didn't choose to fire.
  - `isAimingAtEnemy` tests enemies only, not walls. Without a wall check, it would fire at enemies behind cover and waste ammo.
- **Effort:** S.
- **Verdict:** A good **accessibility option**, but not a default.

#### S11. Trigger latch (toggle firing)

- **What:** a quick tap on the fire stick (under about 150 ms, without dragging) starts firing that continues until you tap again or the magazine empties, so the right thumb is free to look.
- **Helps with:** P2b.
- **Risks:** confusing and easy to forget, and it wastes ammo. It's the worst of both worlds compared to S9 or S10.
- **Effort:** S.
- **Verdict:** Not recommended.

#### S12. "Claw" grip and layout hints

- **What:** design for three fingers: index finger looks, thumbs on sticks. Move the sticks or buttons so an index finger can reach the top of the screen.
- **Risks:** many players can't or won't use the claw grip, and it's uncomfortable on large phones.
- **Verdict:** Don't depend on it. Don't block it either: the current "drag anywhere else to look" already allows it.

---

### C. Weapon stability

#### S13. Shake is visual only and doesn't move bullets

- **What:** keep screen shake exactly as it looks today, but fire bullets (and run the aim-slowdown check) along the **unshaken** aim direction, built from `player.pitch` and `player.yaw`.
- **Helps with:** P2 (R4, R5). Removes up to about 0.6 m of random error at 30 m, and stops the slowdown flickering.
- **How in this code:**
  - In `weapons.js`, build a quaternion from Euler `(player.pitch, player.yaw, 0, 'YXZ')` (the camera's order) and use it instead of `camera.quaternion` in `firePellet` and `isAimingAtEnemy`.
  - Bullets would still start from `camera.position`.
  - Optionally keep a small share of shake in aim (for example 20%) so it still matters a little.
- **Risks:**
  - When the camera is shaking hard, shots land where the crosshair *was meant* to be, not exactly where it appears. Players don't notice at mobile shake levels.
  - It's a behaviour change: the parity tests' outcomes will differ.
- **Effort:** S.
- **Verdict: Strongly recommended.** Nearly free, invisible, and keeps all the heavy feel.

#### S14. Recoil that comes back down

- **What:** make recoil recover almost fully, raising `RECOIL_RECOVERY_SHARE` from 0.55 to about 0.9–1.0, so a burst kicks the view up but it settles back on the target. Optionally recover faster.
  - **Variant A:** recovery share depends on input. While touch look is idle, recover fully; while the player drags, recover 55% as today.
  - **Variant B:** a fixed recoil *pattern* (up, then slightly right) that the player can learn, with full recovery after the burst.
- **Helps with:** P2 (R3). Today the stream leaves a drone after about 3 shots; with about 95% recovery it stays on for the whole magazine.
- **How in this code:** `CAMERA.RECOIL_RECOVERY_SHARE` and `RECOIL_RECOVERY_RATE` in `config.js`. Variant A needs `touch.js` to say whether the look finger moved this frame.
- **Tuning:** keep the *kick* (0.032) so each shot still punches visibly; only change how much stays.
- **Risks:**
  - A little less heavy feeling, because the climb is part of the weight.
  - Shooting in long bursts becomes stronger than short bursts, so consider keeping a small climb.
- **Effort:** S.
- **Verdict: Strongly recommended**, at least on touch devices.

#### S15. Random sideways kick is visual only

- **What:** keep the random yaw kick (`cameraKickYaw`) as a visual wobble that recovers, not a permanent random walk of aim.
- **Helps with:** P2 (R3). Removes about 0.6 m of sideways drift after 9 shots at 30 m.
- **How in this code:** add the yaw kick to a separate `yawRecoilDebt` that recovers like pitch, or to the camera only (like shake) and not to `player.yaw`.
- **Effort:** S.
- **Verdict: Recommended**, together with S13/S14.

#### S16. First-shot accuracy and range-aware spread

- **What:**
  - The first shot after a pause (more than 0.4 s) is perfectly accurate.
  - Optionally a smaller rifle spread while standing still.
- **Helps with:** P2, by rewarding a careful single shot at range.
- **Risks:** with spread already small, the effect is small. It's more useful if spread is later increased for other reasons.
- **Effort:** S.
- **Verdict:** Low priority.

#### S17. Zoom (aim down sights)

- **What:** a way to narrow the field of view, for example from 75° to 45° vertically (1.7× magnification). Look sensitivity scales down by the same factor. The view model moves to the centre, or a simple scope overlay appears.
- **Ways to trigger it:**
  - **(a)** Automatically while the fire stick is held: kills two birds, since firing becomes precise.
  - **(b)** A separate button, adding to the clutter.
  - **(c)** Automatically after holding fire for over 0.4 s: the first shots are hip-fire, then it zooms in.
- **Helps with:** P2 (R6): a 30 m drone grows from about 13 px to about 22 px, and look becomes 1.7× finer.
- **Risks:**
  - With (a) or (c), awareness drops while firing, making P3 worse. Combine with S24/S25 indicators.
  - Zooming while moving can cause motion sickness; ease it in over about 0.15 s.
  - It affects the FOV punch and sprint FOV bonus, which add on top and need adjusting.
- **How in this code:** `cameraRig.js` already eases `camera.fov` toward a target, so zoom is one more term in `targetFov`. Scale `lookScale` in `touch.js` by `fov / BASE_FOV`.
- **Effort:** M.
- **Verdict: Recommended**, ideally variant (c), and at least for the rifle.

#### S18. Bigger hitboxes, growing with distance

- **What:** give each enemy an invisible hit sphere slightly larger than the model, and grow its radius with distance (for example `0.9 m + 0.02 × distance`).
- **Helps with:** P2 (R6). Hitting at 30–45 m becomes about 1.5× easier, invisibly.
- **How in this code:**
  - Add an invisible sphere mesh to `enemy.root` with `visible = false` and the `userData.enemy` link.
  - Three.js raycasts invisible meshes by default. Rescale it per frame by distance, or test a ray–sphere intersection directly in `firePellet` instead of meshes (simpler and faster).
- **Risks:**
  - Hits that visibly missed feel unfair or "lucky".
  - Walls still have to block shots; that already works because the ray tests solid meshes in the same list.
- **Effort:** S.
- **Verdict: Recommended** as a quiet, low-risk boost.

---

### D. Aim assistance

Aim assist is how controller and touch shooters make fine aiming possible without a mouse. These change behaviour more than C, but they matter most for mobile.

#### S19. Better aim slowdown (friction)

- **What:** replace the on/off centre-ray slowdown with a smooth one:
  - Compute each enemy's angle from the aim direction (`acos(dot)`), versus a cone that grows with closeness (for example 3° plus the target's angular radius).
  - Look speed scales smoothly from 1.0 at the cone edge down to about 0.45 at the centre.
  - Use the unshaken aim (S13) and check walls with `hasLineOfSight` (`bunkerLayout.js`) so walls block it.
- **Helps with:** P1's settling, P2 (R5). No overshoot when you slide off the edge.
- **How in this code:** replace `isAimingAtEnemy()` with `aimFriction()`, returning 0–1, and keep calling `setLookScale` from `main.js`.
- **Effort:** S–M.
- **Verdict: Recommended.** It's the current feature done properly.

#### S20. Aim adhesion (rotational assist)

- **What:** while the aim is near an enemy (in the S19 cone) **and the player is moving or firing**, the view turns a little with the enemy, following part (40–60%) of its sideways movement relative to you.
- **Helps with:** P2 and P2b strongly. Tracking an orbiting drone at 26°/s becomes about 10–15°/s of correction, which is possible even with no finger free (most is done for you) or with gyro (S7).
- **How in this code:**
  - Each frame, compute the target's angle change since the last frame (yaw and pitch toward the enemy's centre) and add `share × change` to `player.yaw` and `pitch`.
  - Apply it only when the target is within the cone, and stop when the player drags away quickly (faster than 600 px/s means they want to leave).
  - Keep the current target for a short time so it doesn't jump between enemies.
- **Tuning:**
  - Share about 0.5 when the player moves; about 0.3 when only firing.
  - Never when the player is still and not firing, so the camera doesn't drift on its own.
- **Risks:**
  - Too strong and it feels like the game aims for you.
  - It must never pull the view through walls or toward enemies you can't see.
  - It changes parity, and the code is more involved than S13/S14.
- **Effort:** M.
- **Verdict: Strongly recommended for touch.** This is the industry standard for exactly this problem.

#### S21. Bullet magnetism

- **What:** when a shot's direction passes within a small cone of an enemy (1–2°, smaller with distance), bend that shot toward the enemy's centre. The view doesn't move.
- **Helps with:** P2 (R6, R3, R4). Near misses become hits.
- **How in this code:** in `firePellet`, before the raycast, find the visible enemy with the smallest angle to `direction`. If it's under the cone, `direction.lerp(toEnemy, strength).normalize()`. Apply it per pellet for the shotgun (or not at all for the shotgun).
- **Risks:**
  - Invisible to the player; at a high strength, impossible-looking hits.
  - It overlaps with S18 (bigger hitboxes), which is the same idea expressed in geometry.
- **Effort:** S.
- **Verdict:** **Pick either S18 or S21**, not both. S18 is simpler to understand; S21 is easier to tune per weapon.

#### S22. Snap toward a target when firing starts

- **What:** when the fire stick is first pressed and an enemy is within a few degrees, rotate partway toward it over about 0.1 s.
- **Helps with:** P1's settling, P2.
- **Risks:** jumpy, and it can grab the wrong target. Console shooters have backed away from strong snapping.
- **Effort:** S.
- **Verdict:** Optional, only weak and small-cone. S20 is better.

#### S23. Lock-on button

- **What:** a button that locks the view onto the nearest visible enemy and keeps tracking until it dies or you swipe away. Tap again to cycle.
- **Helps with:** all three in a blunt way.
- **Risks:**
  - It removes most of the aiming skill.
  - It turns the FPS into a different game, and adds one more button.
- **Verdict:** Not recommended except as an accessibility mode.

---

### E. Knowing where threats are

#### S24. Directional damage indicator

- **What:** when hit, show a red arc around the crosshair (or at the screen edge) pointing toward where the hit came from. It fades out over 1–1.5 s and keeps pointing at the attacker's *original* position.
- **Helps with:** P3 (R8): you immediately know a drone behind-left hit you.
- **How in this code:**
  - `playerHit` events currently carry only `{ amount }`. Add `from: { x, z }`: the projectile's position in `projectiles.js`, the walker's position in `walker.js`.
  - In `hud.js`, show a pooled arc element rotated by `atan2` of that offset relative to `player.yaw`.
- **Risks:** none significant; it's a standard feature in every FPS.
- **Effort:** S–M.
- **Verdict: Strongly recommended.** The cheapest high-value fix for P3.

#### S25. Off-screen enemy arrows

- **What:** for each enemy outside the view (or only those within 25 m, or only those about to fire), show an arrow at the screen edge pointing toward it. Colour by type, and grow or brighten as it gets closer. Tap to turn (S6).
- **Helps with:** P3 (R8), P1 (you see where to turn before you're hit).
- **How in this code:**
  - In `hud.js` or a new `ui/threats.js`, project each enemy into camera space.
  - If it's behind or outside the view, compute its direction on screen and place it on an ellipse inside the screen edge.
  - Pool a few DOM elements, or draw on a full-screen canvas.
  - Keep arrows clear of the sticks and the radar.
- **Tuning:** to avoid clutter in later waves, show at most about 4 arrows: the nearest, plus any drone whose shot timer is under 0.8 s.
- **Risks:** clutter, and some overlap with the radar. The radar could then become smaller, or be removed.
- **Effort:** M.
- **Verdict: Strongly recommended**, together with S6.

#### S26. Warning before an enemy fires

- **What:** about 0.5 s before a drone fires, it shows a visible charge-up (its eye glows bigger, or a rising tone plays) and its edge arrow (S25) pulses. The shot itself gets a short trail so it's easy to see.
- **Helps with:** P3 (R8). It also gives a skill path: you can step aside, since the shot is 20 m/s and you can sprint at 9.5 m/s.
- **How in this code:** `drone.cooldown` already counts down. When it drops under 0.5 s, raise `enemyEye` scale or emissive and play `sfx.charge` (spatial, S27). In `projectiles.js` give each shot a short stretched mesh or particle trail.
- **Effort:** S–M.
- **Verdict: Recommended.** It makes being shot feel fair.

#### S27. Directional (spatial) audio

- **What:** position the drone `zap`, walker footsteps, hits and the charge-up sound in 3D, so a shot from behind-left sounds behind-left (on headphones especially, a bit even on phone speakers).
- **Helps with:** P3 (R8), with no screen space used.
- **How in this code:**
  - `audio/sfx.js` builds sounds from oscillators. Route each sound through a `PannerNode` (HRTF model), or at least a `StereoPannerNode` panned by `sin(relative angle)`.
  - Update `audioContext().listener` position and orientation from the camera each frame.
  - Add a low-pass filter on sounds from behind, since sounds behind you are naturally duller; this gives a front/back cue even on stereo speakers.
- **Risks:** phone speakers give little stereo, and many people play muted. Spatial audio supports the visual fixes but doesn't replace them.
- **Effort:** M.
- **Verdict:** Recommended as a second step.

#### S28. Better radar

- **What:** any of these:
  - Draw your view cone on it.
  - Flash the dot of the enemy that just hit you.
  - Show incoming shots as small dots.
  - Make it bigger or more central (top centre).
  - Pulse dots behind you.
- **Helps with:** P3.
- **Risks:** during a firefight, players don't look at a corner radar. S24/S25 put the information where eyes already are.
- **Effort:** S.
- **Verdict:** Small, cheap improvements. Worth adding the view cone and attacker flash.

#### S29. A small camera nudge toward the hit

- **What:** when hit, kick the view a few degrees (2–4°) toward the hit direction, as well as the shake that already happens.
- **Helps with:** P3: the body reacts toward the threat, and many shooters do this.
- **Risks:**
  - It moves the aim during a fight, which hurts P2.
  - Keep it small, or apply it only when the hit comes from outside the view.
- **Effort:** S.
- **Verdict:** Optional, and only for hits from outside the view.

#### S30. Haptic cues

- **What:** different vibration patterns for hits from the front versus behind.
- **Risks:** iOS Safari doesn't support `navigator.vibrate`, and a pattern can't show direction clearly.
- **Verdict:** Not worth it.

---

### F. Enemy behaviour

#### S31. Off-screen enemies are less dangerous

- **What:** enemies outside your view either fire less often (a longer timer) or with deliberately reduced accuracy. Many shooters do this quietly for fairness.
  - **Variant:** an "attack token" system where only N enemies (for example 2) may be firing at once, and the ones in front get priority.
- **Helps with:** P3 (R9). It limits damage you can't see and makes the fights in front of you the ones that matter.
- **How in this code:**
  - In `drone.js`'s `shootAtPlayer` or `updateDrone`, check whether the drone is in the view (the angle between camera forward and the direction to the drone is under about 60°).
  - If not, multiply the next cooldown by about 1.8, or add an aim offset of about 1.5 m so it often misses, ideally passing visibly by.
  - Tokens are kept in `enemies.js`.
- **Risks:**
  - Too obvious and enemies feel toothless or "waiting their turn".
  - The game gets easier overall, so waves may need to be tuned up again.
- **Effort:** S–M.
- **Verdict: Recommended.** Combined with S24/S25, it changes P3 from frustrating to fair.

#### S32. Drones move into view before firing

- **What:** when a drone's timer is close to firing and it's behind you, it moves toward your view edge first, or delays the shot until it's at least at the edge of your view.
- **Helps with:** P3.
- **Risks:** looks unnatural if obvious, and makes enemies predictable.
- **Verdict:** S31 does the same job more simply.

#### S33. Drones circle slower and stop to shoot

- **What:**
  - A lower orbit speed (`orbitTurnRate` from 0.45 down to about 0.25).
  - A "hover and fire" pause: about 0.8 s before and after each shot the drone stays almost still.
- **Helps with:**
  - P2 (R7): a window when the drone is easy to hit.
  - P1: drones leave the view less often.
  - P3: fewer drones end up behind you.
- **How in this code:** `ENEMIES.drone.orbitTurnRate`, and a `hoverTimer` in `updateDrone` that holds the goal position near `cooldown ≈ 0`.
- **Risks:** drones become more predictable. That's usually good design: it gives a rhythm of dodging and punishing.
- **Effort:** S.
- **Verdict: Recommended.** One of the most effective changes for P2 at range, and fits "heavy weapons", since heavy guns reward a target that pauses.

#### S34. Visible, dodgeable shots

- **What:** keep the shot speed (or lower it slightly, from 20 to 16 m/s) and make shots very visible (bigger glow, a trail, light on the ground).
- **Helps with:** P3 (seeing where shots come from).
- **Effort:** S.
- **Verdict:** Pairs with S26.

#### S35. Spawn enemies in front

- **What:** spawn new waves biased toward the direction you face (in front ±70°) at their minimum distance, so a wave starts in view.
- **Helps with:** P3 at the start of each wave; orbiting will still bring drones around later.
- **How in this code:** `findSpawnPoint` in `world/spawnPoints.js` takes a preferred direction.
- **Effort:** S.
- **Verdict:** Small, cheap, a good addition.

#### S36. Walkers announce themselves

- **What:** walker footsteps get directional sound (S27), and a walker charging from outside the view gets an edge arrow (S25) and a roar sound at about 15 m.
- **Helps with:** P3 for melee damage.
- **Effort:** S once S25/S27 exist.

---

### G. View and camera

#### S37. Field of view

- **What:** today 75° vertical is about 118° horizontal on a wide phone, which is very wide. Options:
  - A narrower base, about 65° vertical (about 105° horizontal): bigger targets, less awareness.
  - A *wider* one: more awareness, smaller targets.
  - Choose the FOV by horizontal angle (for example keep 100° horizontal) so very wide phones don't get a giant FOV.
- **Helps with:** P2 or P3, but **trades one against the other**. Not a fix by itself.
- **Verdict:** Consider setting FOV from a horizontal value, so all phones behave the same. Otherwise use S17 zoom for the range problem and S24/S25 for awareness.

#### S38. Third-person or top-down camera

- **Verdict:** a different game. Rejected; listed only to say it was considered.

---

### H. Settings

#### S39. Settings menu

- **What:** a small menu on the start screen with:
  - Look sensitivity, and the curve strength (S1).
  - Gyro on/off and its sensitivity (S7).
  - Aim assist strength: off / low / standard (S19–S21).
  - Auto-fire (S10).
  - Left-handed swap (fire stick on the left).
  - Saved in `localStorage`.
- **Helps with:** everything, since players differ a lot in what they find comfortable, especially with gyro and aim assist.
- **Effort:** M.
- **Verdict: Recommended** once two or more of the optional features exist.

---

## 6. How solutions interact

| | Works well with | Overlaps or conflicts with |
|---|---|---|
| S1 response curve | S6, S7, S19 | S3 (both change turning feel; S3 may be unnecessary) |
| S6 tap to turn | S24, S25 (needs one of them) | S5 (S6 is better) |
| S7 gyro | S13, S14, S20, S39 | Parity tests (must be off in tests) |
| S9 fire-and-look zone | S13, S14, S19 | S10 (two solutions to the same problem; can co-exist as options) |
| S10 auto-fire | S13 (needed), S19 | Lowers the feel of heavy weapons |
| S13 shake visual only | everything | none |
| S14 recoil recovers | S13, S15 | Slightly less heavy feel |
| S17 zoom while firing | S24, S25 (to offset the narrower view) | Makes P3 worse without them |
| S18 bigger hitboxes | S13 | S21 (pick one) |
| S20 adhesion | S7, S19, S33 | Too strong with S22 / S23 |
| S24 / S25 indicators | S6, S26, S27, S31 | S28 (radar may become less needed) |
| S31 fewer off-screen shots | S24, S25 | Lower difficulty; may need retuning waves |
| S33 slower drones | S20, S26 | Lower difficulty |

### Notes on heavy feel

You asked for weapons that feel **heavy**. Kick, shake, FOV punch, view-model spring, sound and vibration produce that feel. The changes S13, S14 and S15 keep **all of them on screen** and only stop them from moving where bullets go. That's the right trade: players perceive weight from what they see and hear, and perceive unfairness when shots don't go where the crosshair was.

---

## 7. Suggested packages

### Package 1: quick and invisible (effort S, about 1–2 hours)

Fixes much of P2 with almost no visible change.

- **S13:** shake doesn't move bullets.
- **S14:** recoil recovers about 90% (the camera still kicks).
- **S15:** sideways kick recovers.
- **S18:** slightly larger hitboxes at range.
- **S19:** smooth slowdown instead of on/off.

Expected effect: a rifle burst stays on a drone at 30 m. The firing-while-looking problem (P2b) remains, but needs much less correction.

### Package 2: awareness (effort M)

Fixes P3 and most of the P3 × P1 loop.

- **S24:** damage direction arcs.
- **S25:** off-screen enemy arrows.
- **S6:** tap an arrow to turn toward it.
- **S26:** drone charge-up warning.
- **S31:** off-screen drones fire less often.
- **S35:** waves spawn in front.

### Package 3: aiming while firing (effort M; choose one or more)

Fixes P2b.

- **Option A (most complete): S7 gyro**, plus **S20** adhesion.
- **Option B (no gyro): S9** fire-and-look zone, plus **S20**.
- **Option C (casual): S10** auto-fire, as a setting.
- All three can exist together behind **S39** settings.

### Package 4: turning (effort S)

- **S1** response curve (with **S2** if wanted).

### Package 5: enemy rhythm (effort S)

- **S33:** drones circle slower and pause to fire.
- **S34:** more visible shots.

**Suggested order:** 1 → 4 → 2 → 5 → 3 → S39 settings.
Package 1 and Package 4 are cheap and change the most per hour. Package 2 is the clearest fix for the reported "clueless about why I'm losing health". Package 3 needs a decision from you (see section 9).

---

## 8. How to measure whether it worked

### A test harness for aiming

The existing `tools/parity-test.js` checks that the game hasn't changed. These solutions **change** the game on purpose, so they need a different kind of test.

- **Seeded scenarios with Playwright:** the same fake clock and seeded random.
  - **Range test:** place one drone 30 m in front, hold the trigger for 2 s with no look input. Today the hit rate is close to zero after the third shot; after Package 1 most shots should hit.
  - **Acquire test:** place a drone 8 m away at 140° to the side, then simulate a human-like swipe (or a tap on its edge arrow) and measure the time until the crosshair is on it.
  - **Behind test:** count how much damage comes from enemies outside the view per minute of a scripted run.
- **Debug readout (behind a flag):** keep a running hit rate per range band (0–10 m, 10–25 m, 25 m+), the average time to acquire a target, and the share of damage from off-screen. Show it in a corner with `?debug=aim`.

### Play tests

- **Ask the same questions as the reported problems:**
  - Is turning to a close enemy fast?
  - Can you hit a drone at the edge of radar range?
  - When you lose health, do you know from where?
- **Test on real phones, both Android and iPhone, and in both landscape directions.** Gyro axes flip between them.

---

## 9. Open questions for you

1. **Fire stick rule:** keep "the fire stick moves only, never turns the camera"? Everything recommended here keeps it; only S8 would break it.
2. **Gyro aiming (S7):** are you open to it? It's the most complete fix for aiming while firing, but some players dislike it. It could default to on or off.
3. **How much aim assist:** subtle (S19 smooth slowdown, S18 hitboxes) or strong (S20 adhesion)? Mobile shooters usually ship strong adhesion; you might prefer the game to stay more manual.
4. **Difficulty:** S31 and S33 make the game easier. Should enemy numbers or damage go up to keep the same challenge?
5. **Zoom (S17):** automatic while firing, a separate button, or none?
6. **Settings menu (S39):** do you want one, or should the game stay with no options?
