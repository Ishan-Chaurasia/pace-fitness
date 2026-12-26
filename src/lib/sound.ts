/**
 * sound.ts
 * Built-in browser synth chimes (zero audio files, zero external services).
 * Safely stays silent when muted or unsupported.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(freq: number, durationMs: number, volume = 0.08, delayMs = 0, type: OscillatorType = 'sine'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;

    const start = ctx.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  } catch {
    // Ignore audio errors
  }
}

export function playRepChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 95, 0.06, 0, 'triangle'); // C5
  try { navigator.vibrate?.(16); } catch { /* ignore */ }
}

export function playStepCompleteChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 130, 0.07, 0, 'sine');   // C5
  playTone(659.25, 170, 0.075, 90, 'sine'); // E5
  try { navigator.vibrate?.([22, 40, 22]); } catch { /* ignore */ }
}

export function playFinishChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 150, 0.07, 0, 'sine');   // C5
  playTone(659.25, 160, 0.07, 90, 'sine');  // E5
  playTone(783.99, 260, 0.085, 180, 'sine'); // G5
  try { navigator.vibrate?.([30, 45, 55]); } catch { /* ignore */ }
}
