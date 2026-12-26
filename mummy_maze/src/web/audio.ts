/**
 * No audio assets in this project, so effects are synthesized tones
 * (oscillator + gain envelope) via the Web Audio API rather than sample
 * playback. Browsers require a user gesture before audio can start; every
 * call here originates from a keyboard/click handler, so that's satisfied.
 */
export type SoundId = 'step' | 'monsterStep' | 'key' | 'explode' | 'trap' | 'caught' | 'win';

let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.12,
  delay = 0,
): void {
  const audioCtx = getCtx();
  const start = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Filtered noise that closes down as it fades: a dusty boom. */
function boom(duration: number, peakGain: number): void {
  const audioCtx = getCtx();
  const start = audioCtx.currentTime;
  const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * duration, audioCtx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1800, start);
  filter.frequency.exponentialRampToValueAtTime(90, start + duration);
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(peakGain, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(gain).connect(audioCtx.destination);
  source.start(start);
}

export function setMuted(value: boolean): void {
  muted = value;
}

export function playSound(id: SoundId): void {
  if (muted) return;
  switch (id) {
    case 'step':
      tone(220, 0.05, 'square', 0.05);
      break;
    case 'monsterStep':
      tone(130, 0.06, 'square', 0.06);
      break;
    case 'key':
      tone(660, 0.1, 'sine', 0.12);
      tone(880, 0.14, 'sine', 0.1, 0.07);
      break;
    case 'explode':
      boom(0.6, 0.4);
      tone(70, 0.35, 'sine', 0.3);
      break;
    case 'trap':
      tone(100, 0.28, 'sawtooth', 0.14);
      break;
    case 'caught':
      tone(140, 0.15, 'sawtooth', 0.15);
      tone(90, 0.3, 'sawtooth', 0.15, 0.1);
      break;
    case 'win':
      tone(523, 0.12, 'triangle', 0.14);
      tone(659, 0.12, 'triangle', 0.14, 0.11);
      tone(784, 0.22, 'triangle', 0.14, 0.22);
      break;
  }
}
