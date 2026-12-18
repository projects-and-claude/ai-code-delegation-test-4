/**
 * Synthesised sound effects: filtered noise for blasts and oscillator sweeps
 * for tones. There are no audio files. Every effect fails silently if audio
 * is unavailable.
 */

let context;
let noiseBuffer;

/**
 * Returns the audio context, creating it (and one second of white noise) on
 * first use. Call it from a user gesture so browsers allow sound.
 */
export function audioContext() {
  if (!context) {
    context = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  return context;
}

/**
 * A burst of low-passed noise starting at `start` seconds, lasting
 * `duration`. The filter closes as it fades, which reads as a "boom" tail.
 */
function noise(start, duration, cutoffHz, volume, resonance = 0.7) {
  const ctx = audioContext();
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = noiseBuffer;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoffHz, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(60, cutoffHz * 0.15), start + duration);
  filter.Q.value = resonance;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start, Math.random() * 0.5);
  source.stop(start + duration);
}

/** An oscillator sweeping from `fromHz` to `toHz` while fading out. */
function tone(start, duration, fromHz, toHz, volume, type = 'sine') {
  const ctx = audioContext();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(fromHz, start);
  oscillator.frequency.exponentialRampToValueAtTime(toHz, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

/** Runs `play(now)` and swallows audio errors so sound can never crash the game. */
function safely(play) {
  return () => {
    try {
      play(audioContext().currentTime);
    } catch (error) {
      // Audio is optional.
    }
  };
}

export const sfx = {
  // Crack, chest thump, outdoor echo.
  rifle: safely((t) => {
    noise(t, 0.18, 3200, 0.55);
    tone(t, 0.16, 140, 38, 0.7);
    noise(t + 0.02, 0.9, 500, 0.18);
  }),
  // Bigger blast and thump, long echo, then the pump: two short clacks.
  shotgun: safely((t) => {
    noise(t, 0.35, 2200, 0.8);
    tone(t, 0.3, 95, 28, 0.95);
    noise(t + 0.03, 1.4, 380, 0.3);
    noise(t + 0.42, 0.06, 2500, 0.15, 4);
    noise(t + 0.6, 0.07, 1800, 0.18, 4);
  }),
  click: safely((t) => noise(t, 0.05, 3000, 0.15, 5)),
  reload: safely((t) => {
    noise(t, 0.06, 2500, 0.15, 5);
    noise(t + 0.5, 0.08, 1500, 0.2, 5);
    noise(t + 1.1, 0.06, 3000, 0.2, 5);
  }),
  hit: safely((t) => tone(t, 0.06, 900, 600, 0.08, 'square')),
  boom: safely((t) => {
    noise(t, 0.9, 900, 0.7);
    tone(t, 0.6, 80, 25, 0.7);
  }),
  zap: safely((t) => tone(t, 0.15, 700, 1400, 0.04, 'sawtooth')),
  hurt: safely((t) => tone(t, 0.25, 160, 60, 0.3, 'sawtooth')),
  heal: safely((t) => {
    tone(t, 0.15, 660, 880, 0.12);
    tone(t + 0.12, 0.2, 880, 1320, 0.12);
  }),
  wave: safely((t) => {
    tone(t, 0.3, 220, 220, 0.15, 'square');
    tone(t + 0.25, 0.5, 330, 330, 0.15, 'square');
  }),
};
