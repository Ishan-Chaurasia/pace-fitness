import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Lightning,
  Microphone,
  MicrophoneSlash,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import type { PaceState } from '../types';
import {
  QUICK_LOG_EXAMPLES,
  parseQuickLogText,
  type ParsedQuickLog,
} from '../lib/quickLogParser';
import { toLocalDateIso } from '../lib/dates';

interface QuickLogSheetProps {
  state: PaceState;
  onSave: (parsed: ParsedQuickLog) => void;
  onCancel: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionErrorLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
}

function getSpeechErrorMessage(code?: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission blocked — allow mic access in your browser bar, or type below.';
    case 'no-speech':
      return 'No speech detected — tap Speak it and talk closer to the mic.';
    case 'audio-capture':
      return 'No microphone found on this device — type your move below instead.';
    case 'network':
      return 'Voice dictation needs an internet connection in this browser — type below anytime.';
    case 'aborted':
      return '';
    default:
      return 'Voice dictation stopped — try again or type below.';
  }
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function QuickLogSheet({ state, onSave, onCancel }: QuickLogSheetProps) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef<string>('');

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort?.();
        recRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      recRef.current = null;
    };
  }, []);

  const showUpEligible = state.lastShowUpDate !== toLocalDateIso();
  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const parsed = useMemo(
    () => parseQuickLogText(text, { showUpEligible, draftingActive: state.draftingActive }),
    [text, showUpEligible, state.draftingActive],
  );

  function toggleVoice() {
    setVoiceNote(null);
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNote('Voice dictation is not supported in this browser (try Chrome or Edge) — or type below.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = navigator.language || 'en-US';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      baseTextRef.current = text.trim();

      rec.onstart = () => {
        setListening(true);
        setVoiceNote('Listening… speak naturally (e.g. "walked 10 mins").');
      };

      rec.onresult = (event) => {
        let finalPart = '';
        let interimPart = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i];
          const chunk = item?.[0]?.transcript ?? '';
          if (item?.isFinal) finalPart += chunk;
          else interimPart += chunk;
        }
        const spoken = `${finalPart}${interimPart}`.trim();
        const combined = [baseTextRef.current, spoken].filter(Boolean).join(' ');
        setText(combined);
      };

      rec.onerror = (event) => {
        const msg = getSpeechErrorMessage(event?.error);
        if (msg) setVoiceNote(msg);
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
        recRef.current = null;
        setVoiceNote((prev) => (prev?.startsWith('Listening…') ? null : prev));
      };

      recRef.current = rec;
      rec.start();
    } catch {
      setVoiceNote('Could not access microphone — allow mic permission or type below.');
      setListening(false);
    }
  }

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-3 pb-6 space-y-3.5 pace-enter">
      <header className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Back to Trail"
          className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[#F4F7F2] hover:bg-white/[0.1]"
        >
          <ArrowLeft size={18} weight="bold" aria-hidden="true" />
        </button>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B7FF00]/[0.1] border border-[#B7FF00]/30 text-[11px] font-bold text-[#B7FF00]">
          <Sparkle size={12} weight="fill" aria-hidden="true" />
          Smart Quick Log · local parser
        </span>
      </header>

      <div>
        <h1 className="text-[24px] font-extrabold tracking-[-0.02em] text-[#F4F7F2] leading-tight">
          Already moved today?
        </h1>
        <p className="text-[13px] text-[#A4AEA5] mt-1">
          Type or use voice dictation — we’ll parse your activity, mood, and fair trail meters live.
        </p>
      </div>

      {/* Input box + built-in browser dictation */}
      <div className="pace-card p-3.5 space-y-2.5">
        <label htmlFor="quick-log-input" className="sr-only">
          Describe what movement you did
        </label>
        <textarea
          id="quick-log-input"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='e.g. "walked 12 mins after dinner, feeling calm" or "15 squats and 8 wall pushups"'
          className="w-full rounded-[12px] bg-[#050706] border border-white/[0.12] p-3 text-[14px] text-[#F4F7F2] placeholder:text-[#A4AEA5]/60 resize-none leading-relaxed focus:outline-none focus:border-[#B7FF00]"
        />

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleVoice}
            className={`min-h-[40px] px-3.5 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 border transition-colors ${
              listening
                ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                : 'bg-white/[0.05] border-white/[0.12] text-[#F4F7F2] hover:bg-white/[0.1]'
            }`}
          >
            {listening ? (
              <>
                <MicrophoneSlash size={15} weight="bold" aria-hidden="true" />
                Listening… tap to stop
              </>
            ) : (
              <>
                <Microphone size={15} weight="bold" className="text-[#B7FF00]" aria-hidden="true" />
                {speechSupported ? 'Speak it' : 'Voice (fallback)'}
              </>
            )}
          </button>

          {text && (
            <button
              type="button"
              onClick={() => setText('')}
              className="text-[12px] font-semibold text-[#A4AEA5] hover:text-[#F4F7F2]"
            >
              Clear
            </button>
          )}
        </div>

        {voiceNote && (
          <p className="text-[11px] text-[#A4AEA5]">{voiceNote}</p>
        )}
      </div>

      {/* One-tap example prompts */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5]">
          Try an example
        </p>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_LOG_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setText(ex)}
              className="min-h-[34px] px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.1] text-[11px] font-medium text-[#F4F7F2] hover:border-[#B7FF00]/50 hover:text-[#B7FF00] transition-colors"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {/* Live Parsed Preview */}
      {parsed && (
        <section className="pace-card pace-card-glow p-4 space-y-2.5 pace-enter" aria-label="Live parsed summary">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#B7FF00]">
                Parsed live · {parsed.confidence === 'high' ? 'Exact match' : parsed.confidence === 'medium' ? 'Estimated' : 'General move'}
              </p>
              <h2 className="text-[17px] font-extrabold text-[#F4F7F2] mt-0.5 capitalize">
                {parsed.summaryLabel}
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-[11px] font-bold text-[#F4F7F2]">
              {parsed.mood}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="rounded-[10px] bg-black/30 border border-white/[0.08] py-2 px-1">
              <p className="text-[10px] uppercase text-[#A4AEA5] font-semibold">Show-up</p>
              <p className="text-[14px] font-extrabold text-[#F4F7F2] tabular-nums">+{parsed.showUpBonus} m</p>
            </div>
            <div className="rounded-[10px] bg-black/30 border border-white/[0.08] py-2 px-1">
              <p className="text-[10px] uppercase text-[#A4AEA5] font-semibold">Movement</p>
              <p className="text-[14px] font-extrabold text-[#F4F7F2] tabular-nums">+{parsed.movementMeters} m</p>
            </div>
            <div className="rounded-[10px] bg-[#B7FF00]/[0.1] border border-[#B7FF00]/35 py-2 px-1">
              <p className="text-[10px] uppercase text-[#B7FF00] font-semibold">Total</p>
              <p className="text-[14px] font-extrabold text-[#B7FF00] tabular-nums">+{parsed.totalMeters} m</p>
            </div>
          </div>

          {parsed.draftingBonus > 0 && (
            <p className="text-[12px] text-[#B7FF00] font-semibold flex items-center gap-1.5">
              <Lightning size={13} weight="fill" aria-hidden="true" />
              Includes +{parsed.draftingBonus} m Drafting comeback bonus (×1.5)!
            </p>
          )}

          {parsed.safetyFlag && parsed.safetyNote && (
            <div className="rounded-[12px] bg-white/[0.05] border border-[#B7FF00]/35 p-2.5 flex items-start gap-2 text-[12px] text-[#F4F7F2]">
              <WarningCircle size={16} className="text-[#B7FF00] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{parsed.safetyNote}</span>
            </div>
          )}
        </section>
      )}

      <div className="space-y-2 pt-1 pb-2">
        <button
          type="button"
          disabled={!parsed}
          onClick={() => {
            try {
              recRef.current?.stop();
            } catch {
              // Ignore stop errors
            }
            if (parsed) onSave(parsed);
          }}
          className="pace-btn-primary"
        >
          <Check size={18} weight="bold" aria-hidden="true" />
          <span>{parsed ? `Bank +${parsed.totalMeters} m to Trail` : 'Type what you did'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              recRef.current?.abort?.();
            } catch {
              // Ignore abort errors
            }
            onCancel();
          }}
          className="pace-btn-secondary"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
