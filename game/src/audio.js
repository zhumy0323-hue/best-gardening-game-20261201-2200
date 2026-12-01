// Sound: tiny synthesized blips from the Web Audio API, no audio files at all.
// Every effect is a few oscillators, so the game stays silent on disk and still
// answers each action at once. The first user gesture unlocks the context.
let context = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureContext() {
  if (context !== null) return context;
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContextClass) return null;
  context = new AudioContextClass();
  return context;
}

/** Call from any user gesture so the browser lets sound play. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

function tone(freq, at, dur, type, gainValue) {
  const ctx = ensureContext();
  if (ctx === null || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + at);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.05);
}

function noise(at, dur, gainValue) {
  const ctx = ensureContext();
  if (ctx === null || muted) return;
  const length = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, ctx.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1200, ctx.currentTime + at);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(ctx.currentTime + at);
}

const EFFECTS = {
  plant() { tone(420, 0, 0.12, 'triangle', 0.12); tone(620, 0.07, 0.14, 'triangle', 0.1); },
  water() { noise(0, 0.35, 0.1); tone(300, 0.05, 0.2, 'sine', 0.05); },
  hoe() { noise(0, 0.12, 0.14); tone(180, 0, 0.1, 'square', 0.05); },
  harvest() { tone(660, 0, 0.1, 'triangle', 0.12); tone(880, 0.08, 0.16, 'triangle', 0.12); },
  fertilize() { tone(520, 0, 0.1, 'sine', 0.1); tone(780, 0.08, 0.18, 'sine', 0.1); },
  buy() { tone(880, 0, 0.08, 'triangle', 0.1); tone(1174, 0.07, 0.14, 'triangle', 0.1); },
  sell() { tone(784, 0, 0.1, 'triangle', 0.12); tone(1046, 0.09, 0.12, 'triangle', 0.12); tone(1318, 0.18, 0.2, 'triangle', 0.12); },
  star() { tone(1046, 0, 0.12, 'triangle', 0.12); tone(1318, 0.1, 0.14, 'triangle', 0.12); tone(1568, 0.2, 0.3, 'triangle', 0.12); },
  error() { tone(160, 0, 0.16, 'square', 0.06); },
  day() { tone(523, 0, 0.12, 'sine', 0.08); tone(659, 0.1, 0.12, 'sine', 0.08); tone(784, 0.2, 0.2, 'sine', 0.08); },
};

/** Play one named effect; unknown names are silent. */
export function playSound(name) {
  const effect = EFFECTS[name];
  if (effect) effect();
}
