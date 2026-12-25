// Client-side Web Audio API sound effects (zero external files or server required)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType,
  gainValue: number,
  delay = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playStartSound(): void {
  playTone(523.25, 0.11, 'triangle', 0.09, 0);
  playTone(659.25, 0.14, 'triangle', 0.1, 0.07);
}

export function playCorrectSound(): void {
  playTone(587.33, 0.11, 'triangle', 0.1, 0);
  playTone(880, 0.19, 'triangle', 0.11, 0.06);
}

export function playWrongSound(): void {
  playTone(240, 0.13, 'sine', 0.09, 0);
  playTone(180, 0.17, 'sine', 0.08, 0.07);
}

export function playTickSound(): void {
  playTone(740, 0.055, 'sine', 0.045, 0);
}

export function playCompleteSound(isNewRecord: boolean): void {
  if (isNewRecord) {
    playTone(523.25, 0.14, 'triangle', 0.1, 0);
    playTone(659.25, 0.14, 'triangle', 0.1, 0.09);
    playTone(783.99, 0.16, 'triangle', 0.11, 0.18);
    playTone(1046.5, 0.36, 'triangle', 0.12, 0.27);
  } else {
    playTone(523.25, 0.15, 'triangle', 0.09, 0);
    playTone(659.25, 0.15, 'triangle', 0.09, 0.1);
    playTone(783.99, 0.28, 'triangle', 0.1, 0.2);
  }
}
