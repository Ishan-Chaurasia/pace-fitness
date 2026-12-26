import { CheckCircle, Lightning, Sparkle } from '@phosphor-icons/react';
import type {
  FeedbackChoice,
  MeterBreakdown,
  MoodTag,
  SessionLog,
  TrailCheckpoint,
} from '../types';
import { getNextCheckpoint } from '../lib/meters';
import { formatReadableDate } from '../lib/dates';
import { ProofSticker } from '../components/ProofSticker';

interface CompleteScreenProps {
  session: SessionLog;
  breakdown: MeterBreakdown;
  crewTotal: number;
  crewGoal: number;
  unlockedCheckpoint: TrailCheckpoint | null;
  onUpdateMood: (mood: MoodTag) => void;
  onUpdateFeedback: (feedback: FeedbackChoice) => void;
  onDone: () => void;
  onNotify: (msg: string) => void;
}

const MOODS: MoodTag[] = ['Energized', 'Proud', 'Survived', 'Calm'];
const FEEDBACK_OPTS: Array<{ id: FeedbackChoice; label: string }> = [
  { id: 'easy', label: 'Too easy' },
  { id: 'right', label: 'Just right' },
  { id: 'much', label: 'Too much' },
];

export function CompleteScreen({
  session,
  breakdown,
  crewTotal,
  crewGoal,
  unlockedCheckpoint,
  onUpdateMood,
  onUpdateFeedback,
  onDone,
  onNotify,
}: CompleteScreenProps) {
  const nextInfo = getNextCheckpoint(crewTotal, crewGoal);
  const nextLabel = nextInfo
    ? `${nextInfo.remaining.toLocaleString()} m to ${nextInfo.checkpoint.name}`
    : 'Summit Camp reached — bonus loop open!';

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-3 pb-7 space-y-3 pace-enter">
      {/* Celebration header */}
      <div className="text-center space-y-2 pt-1">
        <div className="w-12 h-12 rounded-full bg-[#B7FF00] text-[#101800] mx-auto flex items-center justify-center">
          <CheckCircle size={28} weight="fill" aria-hidden="true" />
        </div>
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#F4F7F2] leading-tight">
          {session.finishedEarly ? 'Every bit counts.' : 'You moved it forward.'}
        </h1>
        <p className="text-[13px] text-[#A4AEA5]">
          {session.finishedEarly
            ? 'Finishing early still banks every meter you actually earned.'
            : 'Added permanently to your progress and pushed your crew trail.'}
        </p>
      </div>

      {/* Checkpoint unlocked banner */}
      {unlockedCheckpoint && (
        <div className="rounded-[16px] bg-[#B7FF00]/[0.12] border border-[#B7FF00]/45 p-3.5 flex items-center gap-3">
          <Sparkle size={22} weight="fill" className="text-[#B7FF00] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[13px] font-extrabold text-[#F4F7F2]">
              Checkpoint unlocked: {unlockedCheckpoint.name}
            </p>
            <p className="text-[12px] text-[#A4AEA5]">{unlockedCheckpoint.rewardLine}</p>
          </div>
        </div>
      )}

      {/* Transparent meter breakdown */}
      <section className="pace-card p-3.5 space-y-1.5 text-[12px]" aria-label="Meter breakdown">
        <div className="flex justify-between text-[#A4AEA5]">
          <span>Daily show-up bonus</span>
          <span className="font-bold text-[#F4F7F2] tabular-nums">+{breakdown.showUpBonus} m</span>
        </div>
        <div className="flex justify-between text-[#A4AEA5]">
          <span>Movement earned</span>
          <span className="font-bold text-[#F4F7F2] tabular-nums">
            +{breakdown.repMeters + breakdown.timedMeters} m
          </span>
        </div>
        {breakdown.draftingBonus > 0 && (
          <div className="flex justify-between text-[#B7FF00]">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Lightning size={13} weight="fill" aria-hidden="true" />
              Drafting comeback (+50%)
            </span>
            <span className="font-bold tabular-nums">+{breakdown.draftingBonus} m</span>
          </div>
        )}
        <div className="flex justify-between pt-2 mt-1 border-t border-white/[0.09] text-[13px]">
          <span className="font-bold text-[#F4F7F2]">Total pushed forward</span>
          <span className="font-extrabold text-[#B7FF00] tabular-nums">+{breakdown.total} m</span>
        </div>
      </section>

      {/* Mood Picker */}
      <section className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5]">
          How did that feel? (shows on your sticker)
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {MOODS.map((m) => {
            const active = session.mood === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateMood(m)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-full text-[11px] font-bold border transition-colors ${
                  active
                    ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                    : 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5] hover:text-[#F4F7F2]'
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </section>

      {/* Adapts-to-you rule-based feedback */}
      <section className="pace-card p-3.5 space-y-2">
        <p className="text-[12px] font-bold text-[#F4F7F2]">
          Tune next session <span className="font-normal text-[#A4AEA5]">(rule-based)</span>
        </p>
        <div className="grid grid-cols-3 gap-2">
          {FEEDBACK_OPTS.map((opt) => {
            const active = session.feedback === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateFeedback(opt.id)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-[11px] text-[12px] font-bold border transition-colors ${
                  active
                    ? 'bg-[#B7FF00]/[0.16] border-[#B7FF00]/55 text-[#B7FF00]'
                    : 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5] hover:text-[#F4F7F2]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Zero-Flex Proof Sticker */}
      <ProofSticker
        data={{
          activityLabel: session.activityLabel,
          mood: session.mood,
          metersAdded: session.meters,
          draftingApplied: session.draftingApplied,
          crewTotal,
          crewGoal,
          nextLabel,
          dateLabel: formatReadableDate(session.dateIso),
        }}
        onNotify={onNotify}
      />

      {/* Primary exit CTA */}
      <button type="button" onClick={onDone} className="pace-btn-primary">
        Back to Trail
      </button>
    </div>
  );
}
