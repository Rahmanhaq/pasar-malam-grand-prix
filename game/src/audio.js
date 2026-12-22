// Procedural WebAudio: countdown beeps, pickup chime, sambal whoosh, durian
// thud, petasan crackle, finish jingle and a little two-stroke engine whose
// pitch follows speed. No audio files, starts only after a user gesture.
let ctx = null, engine = null, engineGain = null, muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; }
export function isMuted() { return muted; }

export function engineSound(speedRatio, racing) {
  if (!ctx || muted) return;
  engine.frequency.value = 55 + speedRatio * 165;
  engineGain.gain.value = racing ? 0.028 + speedRatio * 0.03 : 0;
}

function tone(freq, dur, type = 'square', vol = 0.08, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.1, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(g).connect(ctx.destination); src.start(t);
}

export const sfx = {
  countBeep() { tone(440, 0.14, 'square', 0.07); },
  goBeep() { tone(880, 0.4, 'square', 0.09); },
  pickup() { tone(880, 0.09, 'sine', 0.09); tone(1320, 0.14, 'sine', 0.09, null, 0.07); },
  boost() { noise(0.45, 0.12); tone(220, 0.45, 'sawtooth', 0.05, 720); },
  drop() { tone(300, 0.16, 'sine', 0.08, 120); },
  shield() { tone(660, 0.2, 'triangle', 0.09, 990); },
  fire() { noise(0.25, 0.1); tone(1200, 0.3, 'square', 0.04, 2400); },
  hit() { noise(0.2, 0.14); tone(160, 0.3, 'square', 0.09, 60); },
  shieldSave() { tone(990, 0.12, 'triangle', 0.1); tone(1480, 0.18, 'triangle', 0.08, null, 0.08); },
  lap() { tone(784, 0.12, 'square', 0.07); tone(1046, 0.2, 'square', 0.07, null, 0.1); },
  click() { tone(700, 0.05, 'square', 0.05); },
  finish(win) {
    const notes = win ? [523, 659, 784, 1046, 784, 1046] : [392, 330, 262, 330];
    notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.1, null, i * 0.16));
  },
};
