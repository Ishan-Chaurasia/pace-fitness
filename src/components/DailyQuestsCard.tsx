/**
 * DailyQuestsCard.tsx
 * Three zero-guilt daily mini-quests that auto-complete from real app actions,
 * plus a 1-tap 60s Calm Breath starter using the existing SessionPlayer.
 */
import { ArrowRight, Check, Wind } from '@phosphor-icons/react';
import type { PaceState } from '../types';
import { toLocalDateIso } from '../lib/dates';

interface DailyQuestsCardProps {
  state: PaceState;
  onStartSession: () => void;
  onOpenCrew: () => void;
  onToggleFuelCue: () => void;
  onStartCalmBreath: () => void;
}

export function DailyQuestsCard({
  state,
  onStartSession,
  onOpenCrew,
  onToggleFuelCue,
  onStartCalmBreath,
}: DailyQuestsCardProps) {
  const todayIso = toLocalDateIso();
  const movedDone = state.sessions.some((s) => s.dateIso === todayIso);
  const socialDone = state.socialActionDate === todayIso;
  const fuelDone = state.fuelCheckedDate === todayIso;

  const quests = [
    {
      id: 'q-move',
      label: 'Move 2+ mins or Quick log',
      done: movedDone,
      cta: 'Start',
      onClick: onStartSession,
    },
    {
      id: 'q-social',
      label: 'Cheer or wave to your circle',
      done: socialDone,
      cta: 'Crew',
      onClick: onOpenCrew,
    },
    {
      id: 'q-fuel',
      label: 'Drink water or nourishing bite',
      done: fuelDone,
      cta: 'Check',
      onClick: onToggleFuelCue,
    },
  ];

  const doneCount = quests.filter((q) => q.done).length;
  const pct = Math.round((doneCount / quests.length) * 100);

  return (
    <section className="pace-card p-3.5 space-y-2.5" aria-label="Today's tiny quests">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-extrabold text-[#F4F7F2]">Today&apos;s tiny quests</h2>
          <p className="text-[11px] text-[#A4AEA5]">Optional · zero penalty if skipped</p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#B7FF00]/[0.12] border border-[#B7FF00]/30 text-[11px] font-bold text-[#B7FF00] tabular-nums">
          {doneCount} / {quests.length}
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#B7FF00] transition-all duration-500"
          style={{ width: `${Math.max(doneCount > 0 ? 12 : 0, pct)}%` }}
        />
      </div>

      <ul className="space-y-1.5">
        {quests.map((q) => (
          <li
            key={q.id}
            className="flex items-center justify-between gap-2 rounded-[11px] bg-black/20 border border-white/[0.07] px-3 py-2"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                  q.done
                    ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                    : 'bg-transparent border-white/[0.2] text-transparent'
                }`}
              >
                <Check size={11} weight="bold" aria-hidden="true" />
              </span>
              <span
                className={`text-[12px] font-semibold truncate ${
                  q.done ? 'text-[#A4AEA5] line-through' : 'text-[#F4F7F2]'
                }`}
              >
                {q.label}
              </span>
            </div>
            {!q.done && (
              <button
                type="button"
                onClick={q.onClick}
                className="min-h-[30px] px-2.5 rounded-full bg-white/[0.06] border border-white/[0.12] text-[11px] font-bold text-[#B7FF00] inline-flex items-center gap-0.5 hover:border-[#B7FF00]/50 shrink-0"
              >
                {q.cta}
                <ArrowRight size={10} weight="bold" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onStartCalmBreath}
        className="w-full min-h-[38px] rounded-[12px] bg-[#B7FF00]/[0.08] border border-[#B7FF00]/30 text-[12px] font-bold text-[#B7FF00] inline-flex items-center justify-center gap-1.5 hover:bg-[#B7FF00]/[0.14] transition-colors"
      >
        <Wind size={15} weight="bold" aria-hidden="true" />
        <span>Try 60s Calm Breath reset</span>
      </button>
    </section>
  );
}
