import { useState } from 'react';
import {
  ArrowCounterClockwise,
  Info,
  Lightning,
  ShieldCheck,
  UserPlus,
} from '@phosphor-icons/react';
import type { DurationOption, PaceState, SpaceOption } from '../types';
import { SPACE_LABELS } from '../data/vibePlans';
import { sanitizeNickname } from '../lib/crewPass';

interface YouScreenProps {
  state: PaceState;
  onUpdateNickname: (nickname: string) => void;
  onUpdatePreferences: (prefs: Partial<PaceState['preferences']>) => void;
  onSimulateFriend: () => void;
  onToggleDrafting: () => void;
  onResetDemo: () => void;
}

const TIME_OPTS: DurationOption[] = [2, 5, 10];
const SPACE_OPTS: SpaceOption[] = ['room', 'home', 'out'];

export function YouScreen({
  state,
  onUpdateNickname,
  onUpdatePreferences,
  onSimulateFriend,
  onToggleDrafting,
  onResetDemo,
}: YouScreenProps) {
  const [nameDraft, setNameDraft] = useState(state.nickname);
  const [showAiDetails, setShowAiDetails] = useState(false);

  const levelLabel =
    state.intensityLevel === -1
      ? 'Gentle'
      : state.intensityLevel === 1
        ? 'Stepped up'
        : 'Balanced';

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-3 pb-[112px] space-y-4 pace-enter">
      <header className="pt-1">
        <h1 className="text-[24px] font-extrabold tracking-[-0.02em] text-[#F4F7F2]">
          You
        </h1>
        <p className="text-[12px] text-[#A4AEA5] mt-0.5">
          Local demo profile · No login required
        </p>
      </header>

      {/* Nickname (used for Crew Pass links) */}
      <section className="pace-card p-4 space-y-2.5">
        <label htmlFor="nickname-input" className="block text-[13px] font-bold text-[#F4F7F2]">
          Display name for Crew Pass
        </label>
        <div className="flex gap-2">
          <input
            id="nickname-input"
            type="text"
            maxLength={16}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            className="flex-1 min-w-0 min-h-[44px] rounded-[12px] bg-[#050706] border border-white/[0.12] px-3 text-[14px] text-[#F4F7F2]"
            placeholder="Your first name"
          />
          <button
            type="button"
            onClick={() => onUpdateNickname(sanitizeNickname(nameDraft))}
            className="pace-btn-pill min-h-[44px] px-4"
          >
            Save
          </button>
        </div>
        <p className="text-[11px] text-[#A4AEA5]">
          Stored only in your browser. Please use a nickname — no real personal data needed.
        </p>
      </section>

      {/* Default Vibe Matcher Preferences */}
      <section className="pace-card p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-bold text-[#F4F7F2]">Session defaults</h2>
          <span className="text-[11px] font-semibold text-[#B7FF00]">
            Pace level: {levelLabel}
          </span>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A4AEA5] mb-2">
            Usual time
          </p>
          <div className="grid grid-cols-3 gap-2">
            {TIME_OPTS.map((t) => {
              const active = state.preferences.defaultTime === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onUpdatePreferences({ defaultTime: t })}
                  className={`min-h-[42px] rounded-[12px] text-[13px] font-bold border transition-colors ${
                    active
                      ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#F4F7F2]'
                  }`}
                >
                  {t} min
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A4AEA5] mb-2">
            Usual space
          </p>
          <div className="grid grid-cols-3 gap-2">
            {SPACE_OPTS.map((s) => {
              const active = state.preferences.defaultSpace === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onUpdatePreferences({ defaultSpace: s })}
                  className={`min-h-[42px] rounded-[12px] px-1 text-[12px] font-bold border transition-colors ${
                    active
                      ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#F4F7F2]'
                  }`}
                >
                  {SPACE_LABELS[s].split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Evaluator Demo Sandbox Controls */}
      <section className="pace-card pace-card-glow p-4 space-y-2.5" aria-label="Demo sandbox">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B7FF00]">
          Solo evaluator sandbox
        </p>
        <p className="text-[12px] text-[#A4AEA5] leading-snug mb-1">
          Test the social loop and guilt-free comeback flow right now without waiting for friends or another day.
        </p>

        <button type="button" onClick={onSimulateFriend} className="pace-btn-secondary">
          <UserPlus size={16} className="text-[#B7FF00]" aria-hidden="true" />
          <span>Simulate friend check-in</span>
        </button>

        <button type="button" onClick={onToggleDrafting} className="pace-btn-secondary">
          <Lightning size={16} className="text-[#B7FF00]" aria-hidden="true" />
          <span>
            {state.draftingActive
              ? 'Turn off Drafting boost'
              : 'Simulate 2+ missed days (Drafting)'}
          </span>
        </button>

        <button
          type="button"
          onClick={onResetDemo}
          className="w-full min-h-[44px] rounded-[12px] text-[13px] font-semibold text-[#A4AEA5] hover:text-[#F4F7F2] inline-flex items-center justify-center gap-1.5"
        >
          <ArrowCounterClockwise size={15} aria-hidden="true" />
          <span>Reset demo data</span>
        </button>
      </section>

      {/* Transparent Local AI & Safety Disclosure */}
      <section className="pace-card p-4 space-y-2">
        <button
          type="button"
          onClick={() => setShowAiDetails((v) => !v)}
          aria-expanded={showAiDetails}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#F4F7F2]">
            <ShieldCheck size={17} className="text-[#B7FF00]" aria-hidden="true" />
            Smart Local Coach & Safety
          </span>
          <Info size={16} className="text-[#A4AEA5]" aria-hidden="true" />
        </button>

        <p className="text-[12px] text-[#A4AEA5] leading-relaxed">
          General movement for fun — move at your own pace and stop if anything hurts. No medical advice, no extreme diets, and no API keys.
        </p>

        {showAiDetails && (
          <div className="pt-2 border-t border-white/[0.08] text-[12px] text-[#A4AEA5] space-y-1.5 leading-relaxed">
            <p>
              <strong className="text-[#F4F7F2]">Rule-based adaptation:</strong> Vibe Matcher maps 9 hand-written plans (3 energy × 3 space) and scales rounds by time. Your post-session rating nudges intensity up or down locally.
            </p>
            <p>
              <strong className="text-[#F4F7F2]">Privacy:</strong> Everything stays in browser storage (localStorage). Crew Pass links share only nickname + this week&apos;s session meters.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
