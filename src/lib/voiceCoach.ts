/**
 * voiceCoach.ts
 * Built-in browser Voice Coach using SpeechSynthesis (zero external services, zero keys).
 *
 * Includes real-world browser reliability fixes:
 *  - Selects an actually installed voice (en-IN -> any English -> system default)
 *    because hardcoding 'en-IN' silently fails when no Indian voice pack is installed.
 *  - Defers speak() slightly after cancel() to avoid Chromium swallowing the utterance.
 *  - Calls resume() in case the browser paused the speech queue in a background tab.
 *  - Retains the active utterance in module scope so Chrome GC never cuts speech mid-line.
 */

let pendingSpeakTimer: number | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let activeUtterance: SpeechSynthesisUtterance | null = null;
let voicesHooked = false;

export function isVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (!isVoiceSupported()) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) {
      cachedVoices = list;
    }
    if (!voicesHooked) {
      voicesHooked = true;
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        try {
          const updated = window.speechSynthesis.getVoices();
          if (updated && updated.length > 0) cachedVoices = updated;
        } catch {
          // Ignore voice list errors
        }
      });
    }
  } catch {
    // Ignore browser speech errors silently
  }
  return cachedVoices;
}

function pickBestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const lower = (v: SpeechSynthesisVoice) => (v.lang || '').toLowerCase();
  return (
    voices.find((v) => lower(v) === 'en-in') ??
    voices.find((v) => lower(v).startsWith('en-gb') || lower(v).startsWith('en-us')) ??
    voices.find((v) => lower(v).startsWith('en')) ??
    voices.find((v) => v.default) ??
    voices[0] ??
    null
  );
}

/** Call inside a direct click handler (mobile Safari/Chrome unlock speech on user gesture). */
export function primeVoice(): void {
  if (!isVoiceSupported()) return;
  loadVoices();
  try {
    window.speechSynthesis.resume();
  } catch {
    // Ignore resume errors
  }
}

export function stopVoice(): void {
  if (pendingSpeakTimer !== null) {
    window.clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  activeUtterance = null;
  if (!isVoiceSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors silently
  }
}

export function speakCoach(
  text: string,
  enabled: boolean,
  opts?: { rate?: number; pitch?: number; interrupt?: boolean },
): void {
  if (!enabled || !isVoiceSupported()) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  const fire = () => {
    try {
      const synth = window.speechSynthesis;
      if (synth.paused) synth.resume();

      const voices = loadVoices();
      const chosen = pickBestVoice(voices);

      const utterance = new SpeechSynthesisUtterance(trimmed);
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = opts?.rate ?? 1.0;
      utterance.pitch = opts?.pitch ?? 1.0;
      utterance.volume = 1.0;

      utterance.onend = () => {
        if (activeUtterance === utterance) activeUtterance = null;
      };
      utterance.onerror = () => {
        if (activeUtterance === utterance) activeUtterance = null;
      };

      activeUtterance = utterance;
      synth.speak(utterance);
    } catch {
      // Never break workouts if browser blocks speech
    }
  };

  if (pendingSpeakTimer !== null) {
    window.clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }

  if (opts?.interrupt) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
    // Wait briefly after cancel() so Chromium doesn't silently drop the new utterance
    pendingSpeakTimer = window.setTimeout(() => {
      pendingSpeakTimer = null;
      fire();
    }, 60);
  } else {
    fire();
  }
}

export function cheerForRep(rep: number, target?: number): string {
  if (target && rep === target) {
    return `Rep ${rep}! Target reached — awesome work!`;
  }
  if (rep === 1) return 'One! Nice start, you showed up!';
  if (rep === 5) return 'Five reps! Steady rhythm!';
  if (rep === 10) return 'Ten! Your crew trail is glowing!';
  if (rep % 5 === 0) return `${rep}! Keep that smooth pace!`;
  return `${rep}`;
}
