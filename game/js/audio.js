// Emberfall sound: tiny WebAudio bleeps, no audio files.
// The context is created lazily on the first user gesture.

let context = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, duration, type = 'sine', gain = 0.08) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  amp.gain.setValueAtTime(gain, ctx.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.02);
}

const SOUNDS = {
  play: () => tone(520, 0, 0.12, 'triangle'),
  hit: () => { tone(140, 0, 0.18, 'sawtooth', 0.1); tone(90, 0.02, 0.2, 'square', 0.06); },
  block: () => tone(300, 0, 0.14, 'triangle'),
  hurt: () => tone(180, 0, 0.22, 'sawtooth', 0.09),
  death: () => { tone(400, 0, 0.15, 'square', 0.05); tone(200, 0.12, 0.25, 'square', 0.05); },
  reward: () => { tone(660, 0, 0.12); tone(880, 0.1, 0.16); tone(1320, 0.2, 0.22); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle', 0.1)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.35, 'triangle', 0.09)),
  click: () => tone(700, 0, 0.06, 'triangle', 0.04),
  coin: () => { tone(988, 0, 0.08, 'square', 0.04); tone(1319, 0.07, 0.14, 'square', 0.04); },
};

export function playSound(name) {
  if (muted || typeof window === 'undefined') return;
  try { (SOUNDS[name] || SOUNDS.click)(); } catch { /* sound is decoration */ }
}
