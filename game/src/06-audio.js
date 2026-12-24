// 06-audio.js — all sound synthesized live with WebAudio: a pentatonic pluck
// loop that follows the tide (brighter by day, sparse by night), the bell,
// splashes, a puttering engine and pickup chimes. No audio files, no network.

let ctx = null, master = null, engineOsc = null, engineGain = null;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startMusic();
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
function tone(freq, t0, dur, type = 'sine', vol = 0.2, slideTo = null) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(t0, dur, vol, freq) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t0);
}

// Pentatonic plucks over a soft root; night drops an octave and slows down.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
let step = 0, nightMix = 0;
export function setNightMix(v) { nightMix = v; }
function startMusic() {
  const tick = () => {
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.05;
    const base = nightMix > 0.5 ? 0.5 : 1;
    if (step % 8 === 0) tone(131 * base, t0, 2.6, 'sine', 0.10);
    if (step % 8 === 4) tone(196 * base, t0, 2.2, 'sine', 0.07);
    const melody = [4, -1, 5, 4, 2, -1, 3, 2, 4, -1, 6, 5, 4, 3, 2, -1];
    const n = melody[step % melody.length];
    if (n >= 0) tone(SCALE[n] * base, t0, 0.9, 'triangle', 0.13);
    if (step % 2 === 0 && nightMix < 0.5) tone(SCALE[(step * 3) % 5] * 2, t0 + 0.21, 0.4, 'sine', 0.035);
    step++;
    setTimeout(tick, nightMix > 0.5 ? 560 : 430);
  };
  tick();
}

export const sfx = {
  bell(big = false) { if (!ctx) return; const t = ctx.currentTime;
    tone(big ? 196 : 262, t, 3.2, 'sine', 0.32); tone((big ? 196 : 262) * 2.76, t, 1.8, 'sine', 0.10);
    tone((big ? 196 : 262) * 5.4, t, 0.7, 'sine', 0.04); },
  chime() { if (!ctx) return; const t = ctx.currentTime;
    tone(880, t, 0.5, 'sine', 0.16); tone(1318, t + 0.09, 0.7, 'sine', 0.14); },
  pickup() { if (!ctx) return; const t = ctx.currentTime;
    tone(659, t, 0.25, 'triangle', 0.16); tone(988, t + 0.08, 0.4, 'triangle', 0.16); },
  splash() { if (ctx) noise(ctx.currentTime, 0.35, 0.16, 900); },
  thud() { if (!ctx) return; const t = ctx.currentTime;
    tone(90, t, 0.25, 'sine', 0.3, 45); noise(t, 0.15, 0.12, 500); },
  bikeBell() { if (!ctx) return; const t = ctx.currentTime;
    tone(1568, t, 0.6, 'sine', 0.14); tone(2093, t + 0.12, 0.6, 'sine', 0.12); },
  shutter() { if (!ctx) return; const t = ctx.currentTime;
    noise(t, 0.05, 0.2, 4000); noise(t + 0.09, 0.05, 0.16, 3000); },
  fanfare() { if (!ctx) return; const t = ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.13, 0.8, 'triangle', 0.18)); },
};
export function engine(speed01, on) {
  if (!ctx) return;
  if (on && !engineOsc) {
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(f); f.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  }
  if (engineOsc) {
    engineOsc.frequency.value = 55 + speed01 * 130;
    engineGain.gain.value = on ? 0.028 + speed01 * 0.05 : 0;
  }
}
