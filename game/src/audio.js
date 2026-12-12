// Tiny synthesised sound effects with WebAudio: no audio files, no network, just oscillators.
// Created lazily on the first user gesture, so the page never asks for audio it cannot play.
let context = null;
let muted = false;

function ensureContext() {
  if (context) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    context = new AudioContext();
  } catch {
    context = null;
  }
  return context;
}

function tone(freq, duration, type, volume, delay) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume || 0.12, ctx.currentTime + (delay || 0));
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (delay || 0) + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + (delay || 0));
    osc.stop(ctx.currentTime + (delay || 0) + duration);
  } catch {
    // Audio is decoration: a failure here must never break the game.
  }
}

export const sounds = {
  play() { tone(520, 0.12, 'triangle', 0.12); tone(780, 0.1, 'triangle', 0.08, 0.05); },
  hit() { tone(180, 0.15, 'sawtooth', 0.1); },
  hurt() { tone(140, 0.25, 'sawtooth', 0.12); },
  coin() { tone(880, 0.08, 'sine', 0.1); tone(1320, 0.12, 'sine', 0.1, 0.07); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, i * 0.12)); },
  lose() { [400, 350, 300, 220].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.08, i * 0.15)); },
  click() { tone(600, 0.05, 'square', 0.05); },
};

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
