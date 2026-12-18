# Sound: why it sounds like a mini-game, and how to fix it

**The problem, as reported:** the sounds come across as irritating and "mini-game-ish" rather than like real game sounds.

This document:

- looks at how sound works today (`src/audio/sfx.js` and where it's called), with measurements;
- lists every cause found;
- evaluates every fix that's practical here, including recorded sounds you could provide.

Nothing in the game was changed.

**An honest limitation first:** I can't listen to audio. I can measure it: peak level, clipping, frequency content, length, overlap. I can also read the code and apply sound-design knowledge. But "does this sound good?" has to be judged by your ears. Every plan below therefore includes a way for you to compare versions quickly (section 6.1).

---

## Contents

1. [How sound works today](#1-how-sound-works-today)
2. [Measurements](#2-measurements)
3. [Why it sounds like a mini-game](#3-why-it-sounds-like-a-mini-game)
4. [What "real game sound" needs](#4-what-real-game-sound-needs)
5. [Possible fixes](#5-possible-fixes)
   - A. [Audio engine: needed whatever the source of sounds](#a-audio-engine-needed-whatever-the-source-of-sounds)
   - B. [Better synthesis: no files needed](#b-better-synthesis-no-files-needed)
   - C. [Recorded sounds: assets from you](#c-recorded-sounds-assets-from-you)
   - D. [Hybrid: recordings plus synthesis](#d-hybrid-recordings-plus-synthesis)
   - E. [Missing sounds](#e-missing-sounds)
   - F. [Libraries](#f-libraries)
   - G. [AI-generated sounds](#g-ai-generated-sounds)
6. [Process: how we'd get there](#6-process-how-wed-get-there)
7. [Asset wish list (if you want to look for sounds)](#7-asset-wish-list-if-you-want-to-look-for-sounds)
8. [Recommendation](#8-recommendation)
9. [Questions for you](#9-questions-for-you)

---

## 1. How sound works today

All sound is **synthesised in the browser** with the Web Audio API. The game has no audio files.

### Building blocks (`src/audio/sfx.js`)

- **`noise()`:** a one-second buffer of white noise, played through a low-pass filter that closes as the sound fades. Used for blasts, booms and mechanical clicks.
- **`tone()`:** a single oscillator (sine, square or sawtooth) sliding between two pitches while fading out. Used for everything else.
- **Mixing:** every sound connects **straight to the speakers** (`ctx.destination`). There is no master volume, no limiter, no reverb, no mixing groups and no 3D positioning.
- **Variation:** none, apart from noise starting at a random point in the buffer. Every rifle shot is the same rifle shot.

### The sounds

| Sound | Plays when | Made from |
|---|---|---|
| `rifle` | each rifle shot (5.3 per second when held) | noise 3.2 kHz + sine 140→38 Hz + low noise tail 0.9 s |
| `shotgun` | each shotgun shot | noise 2.2 kHz + sine 95→28 Hz + noise tail 1.4 s + two pump clicks |
| `click` | empty magazine | 50 ms resonant noise |
| `reload` | reload starts | three resonant noise ticks |
| `hit` | **every pellet that hits** an enemy | **square wave 900→600 Hz**, 60 ms |
| `boom` | enemy dies | noise 900 Hz + sine 80→25 Hz |
| `zap` | a drone fires within 40 m | **sawtooth 700→1400 Hz upward sweep** |
| `hurt` | player is hit | **sawtooth 160→60 Hz** |
| `heal` | health pickup | **sine 660→880, then 880→1320 Hz** (two rising notes) |
| `wave` | new wave starts | **square 220 Hz, then 330 Hz** (two beeps a musical fifth apart) |

### What's silent

Footsteps, jumping and landing, walker footsteps (they shake the camera but make no sound), the drone motor, enemy shots in flight, bullets hitting walls or ground, spent casings landing, weapon swap, ambience (wind, birds, the bunker's hum), and music.

---

## 2. Measurements

I rendered each sound offline in Chromium using the game's own code, with no changes, and measured:

- **peak:** maximum level, where 1.0 is the most the output can carry before clipping;
- **RMS:** average loudness over the first 0.2 s;
- **length:** time until the sound drops below −60 dB;
- **low share:** the share of energy below 150 Hz.

| Sound | Peak | RMS (0.2 s) | Length | Energy below 150 Hz |
|---|---|---|---|---|
| rifle | 0.89 | 0.109 | 0.45 s | **55%** |
| shotgun | **1.34 (clips)** | 0.207 | 0.69 s | **70%** |
| boom | 0.87 | 0.213 | 0.49 s | **77%** |
| hurt | 0.26 | 0.041 | 0.17 s | 35% |
| wave | 0.14 | 0.041 | 0.59 s | 28% |
| heal | 0.12 | 0.030 | 0.25 s | 4% |
| reload | 0.13 | 0.007 | 1.13 s | 3% |
| hit | 0.08 | 0.010 | 0.04 s | 3% |
| click | 0.08 | 0.006 | 0.03 s | 3% |
| zap | 0.04 | 0.005 | 0.09 s | 3% |
| **shotgun + 9 pellet hits** | **1.70 (clips)** | 0.224 | 0.68 s | 58% |
| **3 rifle shots overlapping** | **2.20 (clips)** | 0.328 | 0.47 s | 58% |

### What the numbers mean

1. **Clipping:**
   - **Where it happens:**
     - The shotgun clips **on its own**.
     - A shotgun hit plays 9 extra `hit` sounds at the same moment.
     - Rifle shots overlap (each lasts 0.45 s, and they come every 0.19 s), and stacked shots go far past 1.0.
     - Explosions add more on top.
   - **What it does:** past 1.0 the browser clips, producing harsh crackle and distortion. Phones, especially cheap ones, often get louder and harsher at that point, not just louder. That alone is a strong source of "irritating".
2. **Phone speakers can't play most of the guns' energy:**
   - **What the speakers reproduce:** phone speakers reproduce little below about 200–300 Hz.
   - **What's lost:** 55–77% of the gun and explosion energy sits below 150 Hz. That low sine "thump" is **mostly inaudible on a phone**.
   - **What's left:** the hissy noise layer, so guns sound like "pssh" instead of "BOOM".
   - **On headphones:** they sound much better, which may explain why the problem seems inconsistent.
3. **The quiet sounds are pure tones, the worst kind of repetition:**
   - `hit`, `zap`, `heal` and `wave` are simple waveforms at fixed musical pitches.
   - They are quiet in level, but sit at 600–1400 Hz, where hearing is most sensitive, so they cut through anyway.

---

## 3. Why it sounds like a mini-game

These are the specific traits that make it sound like a mini-game, from most to least important.

### 3.1 Pure waveforms with pitch sweeps

- **The signature:** square, sawtooth and sine oscillators gliding in pitch are the signature of 8-bit and "sfxr"-style browser games. Our ears connect them with arcade machines, not with physical objects.
- **What real sounds have instead:** real-world sounds have **noisy, inharmonic, changing spectra**: metal rings at unrelated frequencies, impacts are broadband, voices and motors vary all the time.
- **The examples here:**
  - `hit`: a square-wave blip from 900 to 600 Hz is essentially the classic "coin" or "menu" blip.
  - `zap`: a rising sawtooth sweep is the cartoon "pew".
  - `hurt`: a falling sawtooth is the classic "lose a life".

### 3.2 Musical intervals in effects

- **`heal`:** rises through 660 → 880 → 1320 Hz, a perfect fourth then a perfect fifth.
- **`wave`:** plays 220 Hz then 330 Hz, a perfect fifth.
- **Why it matters:** these are **musical jingles**. Clean musical intervals in effects are the strongest "casual game" signal, because real-world sounds are rarely in tune.

### 3.3 Identical repetition (the "machine-gun effect")

- **The problem:** every rifle shot is the same sound. The ear notices an exact repeat within two or three plays and hears it as artificial, then as irritating. Real sounds always vary slightly in pitch, timing, tone and loudness.
- **Where it's worst:**
  - the rifle, at 5 shots per second;
  - the `hit` blip, which repeats 9 times at once for a shotgun hit.

### 3.4 No space

- **The problem:**
  - No sound has reverb or echo except a rough noise "tail" on the guns.
  - Indoors (the concrete bunker) and outdoors (open terrain) sound exactly the same.
- **Why it matters:** dry sounds feel stuck to the screen rather than placed in a world. Room sound is what makes a gun shot feel real: a short, harsh slap in a concrete corridor; a long rolling echo outdoors.

### 3.5 No position

- **The problem:** everything plays in the middle. A drone firing behind you, an explosion 40 m away and your own gun all come from the same place.
- **Why it matters:** this adds to the flat feel, and also to the aiming problem of not knowing where threats are (see `aiming-analysis.md`, S27).

### 3.6 No mixing

- **No master limiter:** loud moments clip (section 2).
- **No priority:**
  - Your own gun, the most important sound, gets no space.
  - UI blips play at the same time and frequency range as combat.
- **No limit on simultaneous sounds:**
  - 9 hit blips at once.
  - Every drone's zap within 40 m.

### 3.7 Silence between events

- **The problem:**
  - No ambience, footsteps or motors, so each effect pops out of silence.
  - Sound only happens when something game-like happens: a shot, a blip, a jingle.
- **Why it matters:** that pattern is itself typical of small arcade games. Real game worlds keep a quiet "bed" of sound going all the time, so effects sit *in* something.

### 3.8 Gun anatomy is missing pieces

- **What the gun sound has:** a noise burst plus a low sine is essentially a drum machine kick with hiss.
- **What's missing:** a recorded gunshot has several parts that the synthesis lacks (section 4.1). Without the first sharp crack and the mechanical layer, it reads as a "drum hit".

---

## 4. What "real game sound" needs

### 4.1 Parts of a convincing gunshot

| Part | Time | What it is | Today |
|---|---|---|---|
| **Transient** | first 1–5 ms | a very sharp, broadband crack that gives the sense of "impact" | missing (the noise starts soft through a filter) |
| **Body / punch** | 5–80 ms | low-mid energy, 100–400 Hz, felt as weight | sine at 38–140 Hz, too low for phones |
| **Mechanics** | 20–150 ms | bolt, spring and metal rattle of the gun's action | missing |
| **Tail / space** | 0.2–2 s | reflections and echo from the surroundings | a crude low noise tail, the same everywhere |
| **Distortion / saturation** | throughout | gunshots overload the microphone; that crunch is part of the expected sound | missing (clean signal, then hard clipping) |
| **Variation** | per shot | small differences in every part | none |

### 4.2 Other qualities that make a game sound like a "real game"

- **Sounds from the world, not from the interface:** hits as metal sparks, pickups as a medical kit snapping on, a wave starting as a radio voice or siren, rather than chimes.
- **A mix with priorities:** your gun loudest, threats next, background last. A limiter keeps the total under control.
- **Space:** reverb that matches the place you're in.
- **Position:** sounds come from where they happen.
- **Continuity:** ambience and movement sounds fill the silence.
- **Restraint:** UI sounds are rare, short and quiet.

---

## 5. Possible fixes

Each fix covers what it is, what it would solve, how it would work in this code, effort (S: under an hour, M: an afternoon, L: a day or more), risks, and a verdict.

---

### A. Audio engine: needed whatever the source of sounds

These improve sound **whatever the source** (synthesised or recorded). They're needed for every option below.

#### A1. Master bus with a limiter

- **What:** route everything into one master gain, then into a `DynamicsCompressorNode` set as a limiter (threshold about −6 dB, high ratio, fast attack), then to the speakers.
- **Solves:** clipping (section 2, item 1). Loud moments become loud but clean, not crackling.
- **Effort:** S.
- **Risks:** overly hard limiting "pumps" (background sounds dip when the gun fires). Mild settings avoid it, and a little pumping actually adds to the heavy feel.
- **Verdict: Essential.** The single cheapest improvement.

#### A2. Mixing groups

- **What:** separate gain nodes for player weapons, enemies, impacts, UI, ambience and music, each with its own level, all feeding the master.
- **Solves:** priorities (section 3.6). It also prepares for a later volume setting.
- **Effort:** S.
- **Verdict: Essential**, together with A1.

#### A3. Limits on simultaneous sounds

- **What:** a limit per sound type: `hit` at most 1 per 50 ms, so a shotgun hit plays **one** louder hit sound instead of 9; `zap` at most 2 at once; and so on. When the limit is reached, drop the quietest or the oldest.
- **Solves:** pile-ups (sections 3.3, 3.6, and part of the clipping).
- **How in this code:** track the last play time and active count per sound in `sfx.js`. Alternatively call `sfx.hit()` once per shot in `weapons.js`, not once per pellet in `damageEnemy`, which also makes the hit sound depend on how many pellets landed.
- **Effort:** S.
- **Verdict: Essential.**

#### A4. Random variation per play

- **What:** each play changes pitch (±3–6%), volume (±1.5 dB), filter cutoff (±10%) and timing of layers (±5 ms) slightly. With recordings, also pick randomly from 3–5 versions without repeating the last one.
- **Solves:** the machine-gun effect (section 3.3).
- **Effort:** S.
- **Risks:** too much variation sounds sloppy. Small amounts are better.
- **Verdict: Essential.**

#### A5. 3D position

- **What:** sounds from the world (enemy shots, explosions, hits on enemies, walker steps, drone motors) go through a `PannerNode` (HRTF model, distance falloff), placed where the event happened. Update the listener from the camera every frame. Add a low-pass filter for sounds behind and far away, so front and back differ even on stereo speakers.
- **Solves:** no position (section 3.5), and helps the "enemies behind me" problem in `aiming-analysis.md`.
- **How in this code:** `sfx` functions take an optional position. Callers already know it: the drone in `shootAtPlayer`, `center` in `killEnemy`, `hitPoint` in `damageEnemy`.
- **Effort:** M.
- **Risks:**
  - Phone speakers are nearly mono, so the benefit is mostly on headphones; distance (volume and muffling) still works on speakers.
  - HRTF processing costs a little CPU; limit it to about 8 voices.
- **Verdict: Recommended.**

#### A6. Room sound (reverb and echo) that changes with location

- **What:**
  - **Outdoors:** one or two slapback echoes (`DelayNode`, about 120–300 ms, filtered, quiet), like sound bouncing off distant hills, plus a long soft tail.
  - **In the bunker:** a short, dense, bright reverb (concrete), with no long echo.
  - Use a `ConvolverNode` with an impulse response generated in code (exponentially decaying filtered noise, needing no files), or a recorded one if you supply it.
  - The game knows the player is inside (`isInsideBunker`); crossfade the two over about 0.3 s when passing through a door.
- **Solves:** no space (section 3.4). This is where the bunker-versus-open-world design starts to *sound* different.
- **Effort:** M.
- **Risks:** too much reverb muddies a fast fight. Keep it on a send, mostly for guns and explosions.
- **Verdict: Strongly recommended.** One of the biggest jumps in realism.

#### A7. Saturation and phone-speaker optimisation

- **What:**
  - A `WaveShaperNode` (soft clipping) on guns and explosions adds **harmonics of the low thump** at 200–600 Hz. Phone speakers *can* play those, and the ear reconstructs the missing bass from them (the "missing fundamental" effect).
  - Raise the guns' body from 38–140 Hz up to about 80–250 Hz.
  - Optionally use a gentle high-shelf cut above about 8 kHz to soften the hiss.
- **Solves:**
  - Weak guns on phones (section 2, item 2).
  - The "drum machine" feel (section 3.8): saturation is the crunch that real gunshot recordings have.
- **Effort:** S–M.
- **Verdict: Strongly recommended.** It's the fix that targets the device you actually play on.

#### A8. Ducking and the "deafening" effect

- **What:**
  - Each of your own shots briefly lowers everything else (by about 3–4 dB for 100 ms), making the gun feel louder without being louder.
  - When you take a big hit, apply a low-pass on the master for about 1 s and a faint high-pitched ring. Movies and modern shooters use this to sell impact.
- **Effort:** S.
- **Risks:** a ringing tone can itself be irritating. Keep it very quiet and short, or leave it out.
- **Verdict: Recommended**, the ducking especially.

#### A9. Fade-in shaping

- **What:** today sounds start at full level instantly. That's correct for gun transients, but for tones it causes small clicks. Use a 2–5 ms fade-in where needed.
- **Effort:** S.
- **Verdict:** A small polish item.

---

### B. Better synthesis: no files needed

**Idea:** keep everything generated in code (no files, nothing to license, tiny size), but use real sound-design techniques instead of single oscillators.

#### B1. Gunshots rebuilt in layers

- **Transient:** 2–4 ms of unfiltered noise or a single-sample click, very loud, high-passed.
- **Body:** a noise burst band-passed at about 150–400 Hz, plus a pitched "thump" at about 80–200 Hz, through saturation (A7).
- **Mechanics:** 2–3 short, resonant band-passed noise ticks at about 2–5 kHz, 20–80 ms after the shot. For the rifle, the bolt; for the shotgun, the existing pump clicks rebuilt more metallic.
- **Tail:** taken from the room (A6) instead of a fixed noise tail.
- **Different guns:**
  - **Rifle:** tighter and brighter.
  - **Shotgun:** a wider, lower body, a longer tail, and two "click-clack" pump sounds made of metallic inharmonic partials (several sines at unrelated frequencies, 1 : 2.76 : 5.4 : 8.9, which is how struck metal rings).
- **Effort:** M.
- **Realism ceiling:** medium to good. Synthesised gunshots can be convincing, especially with room and saturation, but rarely match a good recording.

#### B2. Hit sound from the world

- **What:** replace the square blip with a metal "tink" or "thunk": a short noise burst plus 3–4 inharmonic sine partials at 1–4 kHz with fast decay, plus a few random spark crackles. Play once per shot (A3), louder when more pellets hit.
- **Optional:** a separate, slightly different confirmation sound when an enemy dies.
- **Effort:** S.

#### B3. Explosion

- **What:** today it's low noise plus a sine sweep. Rebuild it as:
  - a transient crack;
  - a band-passed body;
  - a low rumble with slow, random amplitude changes (two detuned low noises);
  - a few delayed "debris" ticks (random metal clatters for 0.3–1 s);
  - the room (A6) and distance filtering (A5).
- **Effort:** M.

#### B4. Drone shot

- **What:** replace the sawtooth "pew" with:
  - a charge-up (0.4 s rising filtered noise and a detuned FM tone, with no clean intervals);
  - a "thoomp" release (noise and low tone);
  - a whoosh as the shot flies past (noise moving through a panner with a Doppler-like filter change).
- **Effort:** M.
- **Note:** the charge-up also serves the aiming notes' S26 (warning before a drone fires).

#### B5. Player hurt

- **What:** replace the sawtooth slide with:
  - a dull body impact (low thud, band-passed noise around 200 Hz);
  - a short muffled master (A8);
  - optionally a breath or grunt. A voice sounds bad when synthesised, so a grunt needs a recording.
- **Effort:** S.

#### B6. Pickup and wave start: no jingles

- **Health pickup:** a medical-kit snap made of plastic clicks, a short "hiss" (filtered noise like an injector), and a soft low tone. No melody.
- **New wave:**
  - a distant siren (two slowly detuned saws through a low-pass and long reverb, gliding *slowly*, not in intervals);
  - or a radio-static burst plus a low drone;
  - or simply silence plus the banner, letting the enemies' arrival be the sound.
- **Effort:** S–M.

#### B7. Reload, empty click, swap

- **What:** rebuild from metallic inharmonic partials plus resonant noise: magazine out (sliding scrape: noise sweeping a band-pass), magazine in (heavy click), bolt (two-part metal clack). Empty click becomes a dry, small metal click. Add a swap sound: cloth rustle plus a metal clack.
- **Effort:** S–M.

#### B8. Ambience and movement

- **Outdoors:** wind (filtered noise with slow random changes in cutoff and volume, stereo by using two slightly different noises), plus occasional distant random gusts.
- **Bunker:** a low electrical hum (about 50–60 Hz with harmonics, very quiet) and occasional drips or creaks.
- **Footsteps:** short filtered-noise thumps timed to the camera's walk bob (`cameraFx.bobPhase` already exists), with different filters for grass, concrete and water.
- **Drone motor:** a quiet, 3D-positioned, slightly wobbling buzz per drone. It's very useful for finding drones by ear.
- **Walker footsteps:** low thuds, 3D-positioned, already "felt" today through camera shake.
- **Effort:** M.

#### B. Overall

- **Pros:**
  - No files, nothing to license or credit.
  - The game stays tiny and loads instantly.
  - Everything is adjustable in code.
  - I can do it all myself.
- **Cons:**
  - The realism ceiling is lower than recordings, mainly for guns, explosions and voices.
  - It's the most iteration-heavy option, since sound design by numbers needs your ears in the loop.
- **Effort:** L in total, but it can be done step by step.

---

### C. Recorded sounds: assets from you

**Idea:** play recorded sound files, ideally several versions per sound, through the engine from section A.

#### C1. How it would work in this code

- **Loading:** a new `audio/samples.js` fetches each file at startup, decodes it with `decodeAudioData` into memory, and plays it with `AudioBufferSourceNode` through A1–A6.
- **Folder:** files go in `assets/audio/`. They load during the menu, so there's no delay when you press PLAY.
- **Fallback:** if a file is missing or fails to load, play the synthesised version. The game never breaks over a missing file, and we can switch sound by sound.
- **Format:** **MP3** or **AAC (.m4a)** work in every browser, including iPhone. Ogg is good but missing in some older iPhone browsers; WAV is far too large. Use mono for most sounds (the 3D engine positions them), at 96–128 kbit/s.
- **Size budget:** about 40 short sounds × 3 versions at roughly 15 KB each is about 2 MB, plus an ambience loop of about 1 MB. That's fine for GitHub Pages.
- **Offline:** everything stays in the repository, so the game still needs no outside servers (it was made fully self-contained earlier).

#### C2. Where you could find sounds

I can't browse these sites from here (my network access doesn't reach them), so you'd have to download the files. In each case **check the licence on the page of each sound you take**, since a site can host several licences.

| Source | Licence (in general) | Fits | Notes |
|---|---|---|---|
| **Freesound.org** | per sound: CC0, CC BY, or CC BY-NC | very good | Filter by "Creative Commons 0" to avoid credits. Huge range: gun foley, metal hits, wind. Quality varies. **Avoid "NC" (non-commercial)** if you might ever monetise. |
| **Sonniss "GDC Game Audio Bundle"** | royalty-free, commercial use allowed, no credit required | excellent | Professional quality: real gun recordings, explosions, ambiences. Downloads are large (tens of GB per year). The licence forbids redistributing the sounds *as a sound library*. Shipping them inside a game is allowed, but a **public repository** makes the raw files downloadable, which is a grey area; read the licence text. |
| **Kenney.nl audio packs** | CC0 | partial | Free and safe, but much of it is itself game-like or casual (UI, sci-fi), so pick carefully. "Impact Sounds" and some sci-fi packs may fit. |
| **OpenGameArt.org** | per item: CC0, CC BY, GPL… | partial | Many FPS sounds; quality and licence vary a lot. |
| **Pixabay sound effects** | Pixabay Content License | good | Usable in games without credit, but not redistributable as standalone files. Same grey area as Sonniss for a public repo. |
| **Zapsplat** | free tier requires credit; standard licence | good | Read the terms on redistribution. |
| **BBC Sound Effects** | RemArc licence: **personal, educational or research only** | no | Not for a published game. |

**Safest choice for a public repository:** CC0 (Freesound with the CC0 filter, Kenney). Next best: CC BY, with a credits file. Avoid NC licences and anything that forbids redistribution, unless the repository is private.

#### C3. What I'd do with files you provide

- Trim silence, normalise levels, convert to the right format, and create variations (pitch or EQ changes) if there's only one version.
- Layer them with synthesis if they need more punch on phones (D).
- Measure and fix clipping and loudness the same way as in section 2.
- Keep a `CREDITS.md` with source, author and licence for each file.

#### C. Overall

- **Pros:** by far the biggest jump in realism for guns, explosions and voices.
- **Cons:**
  - Depends on you finding and choosing sounds.
  - Licensing has to be tracked.
  - About 2–3 MB extra to download.
  - Less adjustable than synthesis.
- **Effort:** M for the loading engine; the rest depends on the assets.

---

### D. Hybrid: recordings plus synthesis

- **What:**
  - Use recordings where synthesis is weakest: gun transients and bodies, explosions, mechanical gun sounds, any voice.
  - Keep synthesis where it's strong or flexible: room tails (A6), wind, hum, drone motors, the drone's charge-up, distance effects, variation.
  - Even a few recordings (1–3 per gun) give most of the benefit, combined with A4 variation and A6 room sound.
- **Pros:** high realism with few files and little size; graceful fallback.
- **Effort:** M–L.
- **Verdict: The best quality-for-effort option, if you're willing to find a small number of files.**

---

### E. Missing sounds

Whichever way the sounds are made, these are missing and would make the world feel alive. Ordered by value:

1. **Bullet impacts on the world:** dirt, stone and metal hits where shots land. The game already knows where: `burst(...)` in `firePellet`. They tell you *where* your shots land, which helps at range too.
2. **Footsteps:** your own, timed to the walk bob, with the surface as described in B8.
3. **Enemy presence:** the drone motor and walker steps, both in 3D.
4. **Ambience:** wind outdoors, hum in the bunker.
5. **Enemy shot flying past:** a whoosh.
6. **Shell casings landing:** a little metal tinkle. Casings are already ejected (`ejectCasing`).
7. **Jump and landing:** cloth and boots. `applyLandingImpact` already exists.
8. **Weapon swap.**
9. **Music:** optional. Many shooters use none and rely on the soundscape. A low, tense ambient drone that grows with the number of enemies could be generated in code, or a track could be provided.

---

### F. Libraries

| Library | What it does | Fits? |
|---|---|---|
| **Howler.js** | plays sound files, with sprites and fallbacks | not needed; the Web Audio API does the same in ~50 lines, and we already use it |
| **Tone.js** | music and synthesis framework | too big (hundreds of KB) for what we need |
| **ZzFX / jsfxr** | tiny generators of sfxr-style sounds | **the wrong direction**: they make exactly the arcade sounds we want to get away from |

**Verdict:** no library needed. Everything above uses built-in Web Audio nodes, which keeps the game self-contained.

---

### G. AI-generated sounds

- **What:** some services generate sound effects from text ("heavy rifle shot in a concrete bunker").
- **Status:** I can't reach them from here, so you would generate the files and give them to me. They'd then go through section C.
- **Risks:**
  - Quality varies, and gunshot results are sometimes mushy.
  - **Licences depend on the service and plan:** some free plans don't allow commercial use.
- **Verdict:** a reasonable source if you already use such a service; treat its output like any other asset.

---

## 6. Process: how we'd get there

### 6.1 A sound test page

- **What:** a page in the repository, for example `tools/sound-lab.html`, that lists every sound with buttons:
  - play the current version;
  - play the new version;
  - play a "burst" (5 rifle shots, for example);
  - play indoors or outdoors;
  - play at distance or position (left, right, behind).
- **Why:** you'd judge on your phone, through its own speakers, which is what matters. It's the main tool for closing the loop when I can't hear.

### 6.2 Automatic checks

- **What:** the offline render I used for section 2, made into a tool that measures every sound and a few loud scenarios (shotgun hit, 3 explosions, full rifle burst) for peak, loudness and the share of energy phones can play. It flags anything that clips or that's mostly sub-bass.
- **Effect on the game test:** the existing game parity test is unaffected, since sound never affected the picture.

### 6.3 Order

1. **Engine (A1–A4).** No change in sound design, just clean, varied and mixed. You'd hear less harshness straight away.
2. **Phone-speaker optimisation (A7) and room sound (A6).**
3. **Replace the most mini-game sounds** (hit, zap, hurt, heal, wave), via synthesis (B2, B4–B6) or files.
4. **Guns and explosions:** synthesis (B1, B3) or recordings (C/D).
5. **3D position (A5) and missing sounds (E).**

Each step would be a separate commit with the sound lab updated, so you can stop at any point and keep what you like.

---

## 7. Asset wish list (if you want to look for sounds)

If you'd like to look for files, here's what helps most, in priority order:

| Priority | Sound | Versions wanted | Length | Search terms |
|---|---|---|---|---|
| 1 | Rifle shot (assault rifle, outdoors, close mic) | 3–5 | 0.3–1 s | "rifle shot", "AR15 single", "gunshot close" |
| 1 | Shotgun shot | 2–3 | 0.5–1.5 s | "shotgun blast" |
| 1 | Shotgun pump | 1–2 | 0.4 s | "shotgun pump", "shotgun rack" |
| 2 | Explosion, small or medium | 2–3 | 1–2 s | "explosion medium", "metal explosion debris" |
| 2 | Bullet hit on metal | 3–5 | <0.3 s | "bullet impact metal", "ricochet" |
| 2 | Rifle reload (magazine out, in, bolt) | 1 | 1–2 s | "rifle reload", "magazine insert" |
| 2 | Empty click (dry fire) | 1–2 | <0.2 s | "dry fire click" |
| 3 | Bullet hit on dirt or concrete | 3 each | <0.3 s | "bullet impact dirt", "impact concrete" |
| 3 | Footsteps on grass or dirt, and on concrete | 4–6 each | <0.3 s | "footstep gravel", "footstep concrete" |
| 3 | Wind ambience loop | 1 | 30–60 s, loopable | "wind ambience", "field wind loop" |
| 3 | Bunker or industrial room tone loop | 1 | 30–60 s, loopable | "room tone industrial", "bunker hum" |
| 4 | Player hurt (grunt) | 3–4 | <0.5 s | "male grunt pain" (or any voice you like) |
| 4 | Drone hum loop | 1 | 2–5 s, loopable | "drone hum", "servo hover loop" |
| 4 | Heavy mechanical footsteps (walker) | 3–4 | <0.5 s | "robot footstep heavy", "mech step" |
| 4 | Medical pickup | 1–2 | <0.5 s | "bandage", "medkit", "syringe" |
| 5 | Impulse responses for reverb: concrete room, outdoor | 1 each | 1–3 s | "impulse response concrete", "IR outdoor" (OpenAIR library has free ones; check licences) |
| optional | Music | 1 | loopable | your choice |

**For each file, please note:** where it came from (link), the author, and the licence. Any format is fine (WAV, MP3, FLAC, OGG); I'll convert. **Don't worry about levels or trimming**; I'll handle that.

---

## 8. Recommendation

1. **Do the engine fixes (A1–A4, A7) first, whatever else you decide.** They remove the clipping, the 9-blip pile-ups and the identical repetition, which are the main sources of "irritating" by the measurements. They also make the guns audible on phone speakers. No files needed.
2. **Then replace the five most mini-game sounds** (`hit`, `zap`, `hurt`, `heal`, `wave`) with world sounds via synthesis (B2, B4–B6). These carry the "mini-game" signature most clearly (pure waveforms, musical intervals), and synthesis can do them well.
3. **For the guns and explosions, the hybrid approach (D) is best** if you can find **even 5–10 files** from the top of the wish list (section 7). If not, layered synthesis (B1, B3) with room sound (A6) and saturation (A7) gets to "decent".
4. **Add room sound (A6), 3D position (A5) and the missing sounds (E)** to make the world feel alive and help find threats.

---

## 9. Questions for you

1. **Files or no files?** Are you willing to look for some sound files (section 7), or should everything stay generated in code?
2. **Licence strictness:** is the repository staying public? That decides whether "royalty-free but no redistribution" sources (Sonniss, Pixabay) are acceptable, or only CC0 and CC BY.
3. **Music:** none, generated ambient tension, or a track you choose?
4. **Voice:** should the player character make sounds (grunts when hurt), or stay silent?
5. **Style:** realistic military (dry, loud, harsh), or slightly sci-fi to match the drones (realistic guns, but the drones and pickups more futuristic, though not arcade)?
