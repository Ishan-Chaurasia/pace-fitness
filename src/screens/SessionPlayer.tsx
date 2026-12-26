import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Megaphone,
  MegaphoneSimple,
  Metronome,
  Pause,
  Play,
  Plus,
  Shuffle,
  SpeakerHigh,
  SpeakerSlash,
  X,
} from '@phosphor-icons/react';
import type { ResolvedPlan, ResolvedStep, StepCompletion } from '../types';
import { getAlternateStep } from '../data/vibePlans';
import { playFinishChime, playRepChime, playStepCompleteChime } from '../lib/sound';
import { cheerForRep, primeVoice, speakCoach, stopVoice } from '../lib/voiceCoach';

interface SessionPlayerProps {
  plan: ResolvedPlan;
  draftingActive: boolean;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  onToggleSound: () => void;
  onToggleVoice: () => void;
  onFinish: (completions: StepCompletion[], finishedEarly: boolean) => void;
  onQuitNoWork: () => void;
}

export function SessionPlayer({
  plan,
  draftingActive,
  soundEnabled,
  voiceEnabled,
  onToggleSound,
  onToggleVoice,
  onFinish,
  onQuitNoWork,
}: SessionPlayerProps) {
  const [steps, setSteps] = useState<ResolvedStep[]>(plan.steps);
  const [stepIndex, setStepIndex] = useState(0);
  const [repsDone, setRepsDone] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [autoTempo, setAutoTempo] = useState(false);
  const [completedMap, setCompletedMap] = useState<Record<string, StepCompletion>>({});

  const step = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;

  // Stop lingering speech when leaving the player or muting voice
  useEffect(() => {
    if (!voiceEnabled) stopVoice();
  }, [voiceEnabled]);

  useEffect(() => {
    return () => stopVoice();
  }, []);

  // Allow Escape key to exit cleanly (banks partial work or closes with 0 m)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') handleFinishEarly();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Announce each step when it starts
  useEffect(() => {
    if (!step) return;
    const goalText = step.kind === 'reps' ? `${step.target} reps` : `${step.target} seconds`;
    speakCoach(`${step.title}. ${goalText}.`, voiceEnabled, { interrupt: true });
  }, [step, voiceEnabled]);

  // Timed step countdown + halfway cue + 5-second voice countdown
  useEffect(() => {
    if (!step || step.kind !== 'timed' || isPaused) return;
    if (elapsedSec >= step.target) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = Math.min(step.target, prev + 1);
        const left = step.target - next;
        if (next === step.target && prev < step.target) {
          playStepCompleteChime(soundEnabled);
          speakCoach('Done! Great job!', voiceEnabled, { interrupt: true });
        } else if (left > 0 && left <= 5) {
          speakCoach(`${left}`, voiceEnabled, { interrupt: true });
        } else if (step.target >= 30 && next === Math.floor(step.target / 2)) {
          speakCoach('Halfway there — keep breathing easy.', voiceEnabled);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, isPaused, elapsedSec, soundEnabled, voiceEnabled]);

  // Optional auto-cadence tempo pacer for rep steps (1 rep every 2.5s)
  useEffect(() => {
    if (!step || step.kind !== 'reps' || !autoTempo || repsDone >= step.target) return;
    const id = window.setInterval(() => {
      setRepsDone((r) => {
        if (r >= step.target) return r;
        const next = r + 1;
        if (next === step.target) {
          playStepCompleteChime(soundEnabled);
        } else {
          playRepChime(soundEnabled);
        }
        speakCoach(cheerForRep(next, step.target), voiceEnabled, { interrupt: true });
        return next;
      });
    }, 2500);
    return () => window.clearInterval(id);
  }, [step, autoTempo, repsDone, soundEnabled, voiceEnabled]);

  const progressRatio = useMemo(() => {
    if (!step) return 0;
    if (step.kind === 'reps') return Math.min(1, repsDone / Math.max(1, step.target));
    return Math.min(1, elapsedSec / Math.max(1, step.target));
  }, [step, repsDone, elapsedSec]);

  const totalProgressPct = Math.round(((stepIndex + progressRatio) / Math.max(1, steps.length)) * 100);

  // Subtle breathing/cadence cue for timed steps
  const breathCue = useMemo(() => {
    if (!step || step.kind !== 'timed' || isPaused || elapsedSec >= step.target) return null;
    const cycle = elapsedSec % 8;
    if (cycle < 3) return 'Breathe in…';
    if (cycle < 4) return 'Hold softly…';
    return 'Slow exhale…';
  }, [step, isPaused, elapsedSec]);

  function buildAllCompletions(markCurrentComplete: boolean): StepCompletion[] {
    const nextMap: Record<string, StepCompletion> = { ...completedMap };
    if (step) {
      if (step.kind === 'reps') {
        const logged = markCurrentComplete ? Math.max(repsDone, step.target) : Math.min(repsDone, step.target);
        nextMap[step.id] = { stepId: step.id, kind: 'reps', completed: logged > 0, amount: logged };
      } else {
        const loggedSec = markCurrentComplete ? Math.max(elapsedSec, step.target) : Math.min(elapsedSec, step.target);
        nextMap[step.id] = { stepId: step.id, kind: 'timed', completed: loggedSec > 0, amount: loggedSec };
      }
    }
    return Object.values(nextMap);
  }

  function handlePrimaryNext() {
    const updated = buildAllCompletions(true);
    const nextMap: Record<string, StepCompletion> = {};
    for (const c of updated) nextMap[c.stepId] = c;
    setCompletedMap(nextMap);
    if (isLastStep) {
      playFinishChime(soundEnabled);
      speakCoach('Session complete! Meters banked to your trail!', voiceEnabled, { interrupt: true });
      onFinish(updated, false);
    } else {
      playStepCompleteChime(soundEnabled);
      setRepsDone(0);
      setElapsedSec(0);
      setIsPaused(false);
      setAutoTempo(false);
      setStepIndex((i) => i + 1);
    }
  }

  function handleFinishEarly() {
    const updated = buildAllCompletions(false);
    if (!updated.some((c) => c.amount > 0)) {
      onQuitNoWork();
      return;
    }
    playFinishChime(soundEnabled);
    stopVoice();
    onFinish(updated, true);
  }

  function handleSwapCurrentStep() {
    if (!step) return;
    const alt = getAlternateStep(step);
    setSteps((prev) => prev.map((s, idx) => (idx === stepIndex ? alt : s)));
    setRepsDone(0);
    setElapsedSec(0);
    setAutoTempo(false);
    setIsPaused(false);
    playRepChime(soundEnabled);
    speakCoach(`Swapped to ${alt.title}.`, voiceEnabled, { interrupt: true });
  }

  const remainingSec = step?.kind === 'timed' ? Math.max(0, step.target - elapsedSec) : 0;
  const formattedTime = `${Math.floor(remainingSec / 60)}:${String(remainingSec % 60).padStart(2, '0')}`;
  if (!step) return null;

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-3 pb-6 flex flex-col pace-enter">
      <header className="flex items-center justify-between gap-2 pt-1 mb-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B7FF00]">
            Step {stepIndex + 1} of {steps.length}
            {draftingActive ? ' · Drafting ×1.5' : ''}
          </p>
          <p className="text-[14px] font-bold text-[#F4F7F2] truncate">{plan.title}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const turningOn = !voiceEnabled;
              onToggleVoice();
              if (turningOn) {
                primeVoice();
                speakCoach('Voice coach on!', true, { interrupt: true });
              } else {
                stopVoice();
              }
            }}
            aria-label={voiceEnabled ? 'Mute voice coach' : 'Enable voice coach'}
            aria-pressed={voiceEnabled}
            title={voiceEnabled ? 'Voice coach on (tap to mute)' : 'Voice coach muted'}
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
              voiceEnabled
                ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/45 text-[#B7FF00]'
                : 'bg-white/[0.06] border-white/[0.1] text-[#A4AEA5]'
            }`}
          >
            {voiceEnabled ? <Megaphone size={16} weight="bold" aria-hidden="true" /> : <MegaphoneSimple size={16} aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Chimes on' : 'Chimes muted'}
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
              soundEnabled
                ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/40 text-[#B7FF00]'
                : 'bg-white/[0.06] border-white/[0.1] text-[#A4AEA5]'
            }`}
          >
            {soundEnabled ? <SpeakerHigh size={16} weight="bold" aria-hidden="true" /> : <SpeakerSlash size={16} aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={handleFinishEarly}
            aria-label="Exit session"
            className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[#A4AEA5] hover:text-[#F4F7F2]"
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="h-1.5 w-full rounded-full bg-white/[0.09] overflow-hidden mb-5">
        <div className="h-full rounded-full bg-[#B7FF00] transition-all duration-300" style={{ width: `${Math.max(4, totalProgressPct)}%` }} />
      </div>

      <div className="pace-card pace-card-glow p-5 text-center shrink-0 flex flex-col items-center justify-center min-h-[320px]">
        <div className="w-full flex justify-end mb-1">
          <button
            type="button"
            onClick={handleSwapCurrentStep}
            className="min-h-[36px] px-3 rounded-full bg-white/[0.05] border border-white/[0.11] text-[11px] font-semibold text-[#A4AEA5] hover:text-[#F4F7F2] inline-flex items-center gap-1"
          >
            <Shuffle size={12} aria-hidden="true" />
            Swap move
          </button>
        </div>

        <h1 className="text-[23px] font-extrabold tracking-[-0.02em] text-[#F4F7F2] leading-tight">
          {step.title}
        </h1>
        <p className="text-[13px] text-[#A4AEA5] mt-1.5 max-w-[270px] leading-relaxed">{step.cue}</p>

        {/* Big circular progress readout with live breath pulse */}
        <div className="relative w-44 h-44 my-5 flex items-center justify-center">
          {breathCue && (
            <div
              aria-hidden="true"
              className="absolute inset-3 rounded-full bg-[#B7FF00]/[0.07] pace-marker-pulse"
            />
          )}
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90 relative z-10" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="8" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="#B7FF00"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 52}
              strokeDashoffset={2 * Math.PI * 52 * (1 - progressRatio)}
              style={{ transition: 'stroke-dashoffset 300ms ease' }}
            />
          </svg>
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
            {step.kind === 'reps' ? (
              <>
                <span className="text-[46px] font-extrabold text-[#F4F7F2] leading-none tabular-nums">{repsDone}</span>
                <span className="text-[12px] font-semibold text-[#A4AEA5] mt-1 tabular-nums">of {step.target} reps</span>
                {autoTempo && repsDone < step.target && (
                  <span className="text-[10px] font-bold text-[#B7FF00] mt-1 uppercase tracking-[0.06em]">Auto-tempo on</span>
                )}
              </>
            ) : (
              <>
                <span className="text-[42px] font-extrabold text-[#F4F7F2] leading-none tabular-nums">{formattedTime}</span>
                <span className="text-[12px] font-semibold text-[#B7FF00] mt-1">
                  {remainingSec === 0 ? 'Done!' : isPaused ? 'Paused' : breathCue ?? 'remaining'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Controls */}
        {step.kind === 'reps' ? (
          <div className="flex items-center gap-2 flex-wrap justify-center">
            <button
              type="button"
              onClick={() =>
                setRepsDone((r) => {
                  const next = Math.min(step.target, r + 1);
                  if (next === step.target && r < step.target) playStepCompleteChime(soundEnabled);
                  else if (next > r) playRepChime(soundEnabled);
                  if (next > r) speakCoach(cheerForRep(next, step.target), voiceEnabled, { interrupt: true });
                  return next;
                })
              }
              disabled={repsDone >= step.target}
              className="pace-btn-pill min-h-[44px] px-5 text-[14px] disabled:opacity-45"
            >
              {repsDone >= step.target ? (
                <><Check size={16} weight="bold" aria-hidden="true" />Target reached</>
              ) : (
                <><Plus size={16} weight="bold" aria-hidden="true" />Tap +1 rep</>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAutoTempo((v) => !v)}
              disabled={repsDone >= step.target}
              aria-pressed={autoTempo}
              className={`min-h-[44px] px-3.5 rounded-full text-[12px] font-bold border inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                autoTempo
                  ? 'bg-[#B7FF00]/[0.16] border-[#B7FF00]/55 text-[#B7FF00]'
                  : 'bg-white/[0.04] border-white/[0.14] text-[#F4F7F2]'
              }`}
            >
              <Metronome size={15} weight="bold" aria-hidden="true" />
              <span>{autoTempo ? 'Stop pace' : 'Auto-pace'}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              setIsPaused((p) => {
                const next = !p;
                speakCoach(next ? 'Paused.' : 'Resuming.', voiceEnabled, { interrupt: true });
                return next;
              })
            }
            disabled={remainingSec === 0}
            className="pace-btn-pill min-h-[44px] px-6 text-[14px] disabled:opacity-45"
          >
            {isPaused ? (
              <><Play size={16} weight="fill" aria-hidden="true" />Resume timer</>
            ) : (
              <><Pause size={16} weight="fill" aria-hidden="true" />Pause</>
            )}
          </button>
        )}

        <p className="text-[11px] text-[#A4AEA5] mt-3.5">
          Move at your own pace — stop anytime if something feels uncomfortable.
        </p>
      </div>

      <div className="space-y-2 mt-4 shrink-0">
        <button type="button" onClick={handlePrimaryNext} className="pace-btn-primary">
          <Check size={18} weight="bold" aria-hidden="true" />
          <span>{isLastStep ? 'Finish & bank meters' : 'Complete step'}</span>
        </button>
        <button type="button" onClick={handleFinishEarly} className="pace-btn-secondary">
          Finish early (still counts)
        </button>
      </div>
    </div>
  );
}
