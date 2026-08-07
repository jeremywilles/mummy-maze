/**
 * No audio assets in this project, so effects are synthesized tones
 * (oscillator + gain envelope) via the Web Audio API rather than sample
 * playback. Browsers require a user gesture before audio can start; every
 * call here originates from a keyboard/click handler, so that's satisfied.
 */
export type SoundId = 'step' | 'monsterStep' | 'key' | 'collide' | 'trap' | 'caught' | 'win';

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

export function setMuted(value: boolean): void {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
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
    case 'collide':
      tone(90, 0.16, 'square', 0.12);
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
