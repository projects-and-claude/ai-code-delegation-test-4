# Wildlands Sweep

A first-person shooter for phone browsers: a concrete bunker in the middle of
open countryside, waves of drones and walkers, and a heavy rifle and shotgun.
How to play is in [GAME.md](GAME.md).

## Running it locally

The game uses ES modules, so open it through a local web server rather than
as a file:

```sh
python3 -m http.server 8000
# then open http://localhost:8000 (on your phone: http://<your-computer-ip>:8000)
```

There is no build step and nothing to install. The game is fully self-contained:
three.js r128 is bundled in `vendor/three/`, so it runs on any static host
(GitHub Pages, Netlify, your own server) and even offline once loaded, with no
dependency on Claude or any CDN.

## Working on it

- Read [CODING_GUIDELINES.md](CODING_GUIDELINES.md) first. It covers the
  layout, the rules for state and dependencies, and checklists for adding
  weapons, enemies and map pieces.
- Every tunable number is in [`src/config.js`](src/config.js).
- To check that a refactor didn't change anything:
  `node tools/parity-test.js <copy-of-previous-version> . parity-output`
