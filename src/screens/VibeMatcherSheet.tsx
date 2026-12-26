import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lightning,
  Shuffle,
  Sparkle,
} from '@phosphor-icons/react';
import type {
  DurationOption,
  EnergyLevel,
  PaceState,
  ResolvedPlan,
  SpaceOption,
} from '../types';
import {
  ENERGY_LABELS,
  SPACE_LABELS,
  getSwapCandidates,
  resolvePlan,
} from '../data/vibePlans';
import { toLocalDateIso } from '../lib/dates';

interface VibeMatcherSheetProps {
  state: PaceState;
  onBegin: (plan: ResolvedPlan) => void;
  onCancel: () => void;
}

const ENERGY_OPTS: EnergyLevel[] = ['low', 'steady', 'good'];
const TIME_OPTS: DurationOption[] = [2, 5, 10];
const SPACE_OPTS: SpaceOption[] = ['room', 'home', 'out'];

export function VibeMatcherSheet({ state, onBegin, onCancel }: VibeMatcherSheetProps) {
  const [energy, setEnergy] = useState<EnergyLevel>(state.draftingActive ? 'low' : 'steady');
  const [time, setTime] = useState<DurationOption>(
    state.draftingActive ? 2 : state.preferences.defaultTime,
  );
  const [space, setSpace] = useState<SpaceOption>(state.preferences.defaultSpace);
  const [swapIndex, setSwapIndex] = useState(0);

  const todayIso = toLocalDateIso();
  const showUpEligible = state.lastShowUpDate !== todayIso;

  const candidates = useMemo(() => getSwapCandidates(energy, space), [energy, space]);
  const overridePlanId = swapIndex > 0 ? candidates[swapIndex % candidates.length]?.id : undefined;

  const plan = useMemo(
    () =>
      resolvePlan({
        energy,
        time,
        space,
        intensityLevel: state.intensityLevel,
        draftingActive: state.draftingActive,
        showUpEligible,
        overridePlanId,
      }),
    [energy, time, space, state.intensityLevel, state.draftingActive, showUpEligible, overridePlanId],
  );

  function handleChangeEnergy(next: EnergyLevel) {
    setEnergy(next);
    setSwapIndex(0);
  }

  function handleChangeSpace(next: SpaceOption) {
    setSpace(next);
    setSwapIndex(0);
  }

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-2 pb-6 space-y-3 pace-enter">
      {/* Header */}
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
          Smart Local Coach · rule-based
        </span>
      </header>

      <div>
        <h1 className="text-[24px] font-extrabold tracking-[-0.02em] text-[#F4F7F2] leading-tight">
          Match today’s vibe
        </h1>
        <p className="text-[13px] text-[#A4AEA5] mt-1">
          Three quick taps. Runs locally in your browser — no API keys, no pressure.
        </p>
      </div>

      {/* 3-tap selectors */}
      <div className="space-y-2.5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5] mb-1.5">
            Energy right now
          </p>
          <div className="grid grid-cols-3 gap-2">
            {ENERGY_OPTS.map((opt) => {
              const active = energy === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleChangeEnergy(opt)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-[12px] text-[13px] font-bold border transition-colors ${
                    active
                      ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#F4F7F2] hover:border-white/[0.22]'
                  }`}
                >
                  {ENERGY_LABELS[opt]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5] mb-1.5">
            Time you have
          </p>
          <div className="grid grid-cols-3 gap-2">
            {TIME_OPTS.map((opt) => {
              const active = time === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTime(opt)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-[12px] text-[13px] font-bold border transition-colors tabular-nums ${
                    active
                      ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#F4F7F2] hover:border-white/[0.22]'
                  }`}
                >
                  {opt} min
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5] mb-1.5">
            Where you are
          </p>
          <div className="grid grid-cols-3 gap-2">
            {SPACE_OPTS.map((opt) => {
              const active = space === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleChangeSpace(opt)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-[12px] px-1 text-[12px] font-bold border transition-colors ${
                    active
                      ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#F4F7F2] hover:border-white/[0.22]'
                  }`}
                >
                  {SPACE_LABELS[opt].split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Matched Micro-Session Card */}
      <section className="pace-card pace-card-glow p-3.5 space-y-2.5" aria-label="Matched session preview">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[18px] font-extrabold text-[#F4F7F2]">{plan.title}</h2>
              {state.draftingActive && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#B7FF00]/[0.15] text-[10px] font-bold text-[#B7FF00]">
                  <Lightning size={11} weight="fill" aria-hidden="true" />
                  +50% Drafting
                </span>
              )}
            </div>
            <p className="text-[12px] text-[#A4AEA5] mt-0.5">
              {plan.steps.length} step{plan.steps.length === 1 ? '' : 's'} · up to{' '}
              <strong className="text-[#F4F7F2] tabular-nums">+{plan.estimatedMeters} m</strong>
              {showUpEligible ? ' (incl. +25 m daily show-up)' : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSwapIndex((i) => i + 1)}
            className="min-h-[34px] px-2.5 rounded-full bg-white/[0.05] border border-white/[0.12] text-[11px] font-semibold text-[#F4F7F2] inline-flex items-center gap-1 hover:bg-white/[0.1] shrink-0"
          >
            <Shuffle size={12} aria-hidden="true" />
            Swap vibe
          </button>
        </div>

        <p className="text-[12px] text-[#A4AEA5] leading-relaxed">{plan.rationale}</p>

        <ul className="space-y-1.5 pt-1 border-t border-white/[0.08]">
          {plan.steps.slice(0, 4).map((st, idx) => (
            <li key={st.id} className="flex items-center justify-between text-[12px] gap-2">
              <span className="text-[#F4F7F2] truncate">
                <span className="text-[#A4AEA5] mr-1.5 tabular-nums">{idx + 1}.</span>
                {st.title}
              </span>
              <span className="text-[#B7FF00] font-bold tabular-nums shrink-0">
                {st.kind === 'reps' ? `${st.target} reps` : `${st.target}s`}
              </span>
            </li>
          ))}
          {plan.steps.length > 4 && (
            <li className="text-[11px] text-[#A4AEA5]">
              + {plan.steps.length - 4} more guided step{plan.steps.length - 4 === 1 ? '' : 's'}
            </li>
          )}
        </ul>

        <p className="text-[11px] text-[#A4AEA5]/90 pt-1">
          General movement for fun — move at your own pace and stop if anything hurts.
        </p>
      </section>

      {/* Primary + Secondary actions */}
      <div className="space-y-2 pt-1 pb-2">
        <button type="button" onClick={() => onBegin(plan)} className="pace-btn-primary">
          <span>Begin session</span>
          <ArrowRight size={18} weight="bold" aria-hidden="true" />
        </button>
        <button type="button" onClick={onCancel} className="pace-btn-secondary">
          Cancel
        </button>
      </div>
    </div>
  );
}
