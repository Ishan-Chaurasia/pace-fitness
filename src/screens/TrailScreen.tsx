import { useState } from 'react';
import {
  ArrowRight,
  ChatCircleDots,
  Flag,
  HandWaving,
  Lightning,
  NotePencil,
  Sparkle,
  Trophy,
  X,
} from '@phosphor-icons/react';
import type { CheckIn, CheerType, PaceState, TrailCheckpoint } from '../types';
import { TRAIL_CHECKPOINTS, getCheckpointTarget, getCrewGoalMeters, getCrewWeekTotalMeters, getNextCheckpoint, getUserWeekMeters } from '../lib/meters';
import { NeonTrailSvg } from '../components/NeonTrailSvg';
import { DailyQuestsCard } from '../components/DailyQuestsCard';

interface TrailScreenProps {
  state: PaceState;
  onStartSession: () => void;
  onOpenQuickLog: () => void;
  onOpenCoach: () => void;
  onDismissFirstVisit: () => void;
  onCheerCheckIn: (checkInId: string, cheer: CheerType) => void;
  onOpenCrew: () => void;
  onToggleFuelCue: () => void;
  onStartCalmBreath: () => void;
  onNotify: (msg: string) => void;
}

export function TrailScreen({
  state,
  onStartSession,
  onOpenQuickLog,
  onOpenCoach,
  onDismissFirstVisit,
  onCheerCheckIn,
  onOpenCrew,
  onToggleFuelCue,
  onStartCalmBreath,
  onNotify,
}: TrailScreenProps) {
  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string | null>(null);
  const [notTodayReply, setNotTodayReply] = useState(false);

  const crewTotal = getCrewWeekTotalMeters(state);
  const crewGoal = getCrewGoalMeters(state);
  const nextInfo = getNextCheckpoint(crewTotal, crewGoal);
  const userWeekMeters = getUserWeekMeters(state);
  const bonusMeters = Math.max(0, crewTotal - crewGoal);
  const latestFriendCheckIn: CheckIn | undefined = state.checkIns.find((c) => c.source !== 'you' && c.mood !== 'Resting');
  const ch = state.activeChallenge;
  const selectedCpObj: TrailCheckpoint | null =
    selectedCheckpointId ? TRAIL_CHECKPOINTS.find((cp) => cp.id === selectedCheckpointId) ?? null : null;
  const selectedCp = selectedCpObj
    ? (() => {
        const target = getCheckpointTarget(selectedCpObj, crewGoal);
        return { cp: selectedCpObj, target, unlocked: crewTotal >= target };
      })()
    : null;

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-1 pb-[116px] space-y-2 pace-enter">
      <header className="flex items-center justify-between pt-0.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[20px] font-extrabold tracking-[-0.03em] text-[#F4F7F2]">PACE</span>
            <button
              type="button"
              onClick={onOpenCrew}
              className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.09] text-[10px] font-bold text-[#B7FF00] inline-flex items-center gap-1 hover:border-[#B7FF00]/45"
            >
              <Trophy size={10} weight="fill" aria-hidden="true" />
              {ch.currentCheckIns}/{ch.targetCheckIns}
            </button>
          </div>
          <p className="text-[12px] text-[#A4AEA5] mt-0.5">Every rep moves you forward.</p>
        </div>
        <div
          className="w-9 h-9 rounded-full bg-[#151F16] border border-[#B7FF00]/40 flex items-center justify-center text-[13px] font-extrabold text-[#B7FF00]"
          aria-label={`Local profile ${state.nickname}`}
        >
          {state.nickname.charAt(0).toUpperCase()}
        </div>
      </header>

      {!state.firstVisitDismissed && (
        <div className="rounded-[14px] bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 flex items-center justify-between gap-2">
          <p className="text-[11.5px] text-[#A4AEA5] leading-snug">
            You &amp; <strong className="text-[#F4F7F2]">3 demo friends</strong> share this trail. Try <strong className="text-[#F4F7F2]">Quick log</strong> or <strong className="text-[#F4F7F2]">Ask coach</strong> below.
          </p>
          <button
            type="button"
            onClick={onDismissFirstVisit}
            aria-label="Dismiss welcome notice"
            className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[#A4AEA5] hover:text-[#F4F7F2] hover:bg-white/[0.08]"
          >
            <X size={14} weight="bold" aria-hidden="true" />
          </button>
        </div>
      )}

      {state.draftingActive && (
        <div className="rounded-[16px] bg-[#B7FF00]/[0.09] border border-[#B7FF00]/40 p-3 flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-[#B7FF00] text-[#101800] flex items-center justify-center shrink-0">
            <Lightning size={16} weight="fill" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold text-[#F4F7F2]">Drafting active · +50% trail push</p>
            <p className="text-[12px] text-[#A4AEA5] mt-0.5 leading-snug">Welcome back — rest counts as fresh momentum on your next session.</p>
          </div>
        </div>
      )}

      {/* Hero Neon Trail Card */}
      <section className="pace-card pace-card-glow p-3" aria-labelledby="trail-total-heading">
        <div className="flex items-start justify-between gap-2 mb-0.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5]">Shared crew trail</p>
            <h1 id="trail-total-heading" className="text-[32px] font-extrabold tracking-[-0.03em] leading-[1.06] text-[#F4F7F2] tabular-nums mt-0.5">
              {crewTotal.toLocaleString()}
              <span className="text-[16px] font-semibold text-[#A4AEA5]"> / {crewGoal.toLocaleString()} m</span>
            </h1>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-[#B7FF00]/[0.12] border border-[#B7FF00]/30 text-[11px] font-bold text-[#B7FF00] tabular-nums whitespace-nowrap">
            {Math.min(100, Math.round((crewTotal / Math.max(1, crewGoal)) * 100))}%
          </div>
        </div>
        <p className="text-[12px] text-[#A4AEA5] mb-1 flex items-center gap-1.5">
          {nextInfo ? (
            <>
              <Flag size={13} className="text-[#B7FF00]" aria-hidden="true" />
              <span><strong className="text-[#F4F7F2] tabular-nums">{nextInfo.remaining.toLocaleString()} m</strong> to {nextInfo.checkpoint.name}</span>
            </>
          ) : (
            <>
              <Sparkle size={13} className="text-[#B7FF00]" weight="fill" aria-hidden="true" />
              <span>Summit Camp reached! {bonusMeters > 0 ? `+${bonusMeters} m in bonus loop.` : 'Bonus loop open.'}</span>
            </>
          )}
        </p>

        <NeonTrailSvg
          totalMeters={crewTotal}
          goalMeters={crewGoal}
          selectedCheckpointId={selectedCheckpointId}
          onSelectCheckpoint={(cp) =>
            setSelectedCheckpointId((prev) => (prev === cp.id ? null : cp.id))
          }
        />

        {selectedCp && (
          <div
            role="status"
            aria-live="polite"
            className="mt-2.5 rounded-[12px] bg-[#B7FF00]/[0.10] border border-[#B7FF00]/45 px-3 py-2.5 flex items-center justify-between gap-2 text-[12px] pace-enter"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-[#F4F7F2]">{selectedCp.cp.name}</span>
                <span className="text-[#A4AEA5] tabular-nums">({selectedCp.target.toLocaleString()} m)</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    selectedCp.unlocked
                      ? 'bg-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.09] text-[#F4F7F2]'
                  }`}
                >
                  {selectedCp.unlocked
                    ? 'Unlocked'
                    : `${Math.max(0, selectedCp.target - crewTotal).toLocaleString()} m left`}
                </span>
              </div>
              <p className="text-[11px] text-[#F4F7F2]/85 mt-0.5">
                {selectedCp.cp.rewardLine}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCheckpointId(null)}
              aria-label="Close checkpoint details"
              className="w-8 h-8 rounded-full bg-white/[0.08] flex items-center justify-center text-[#F4F7F2] hover:bg-white/[0.14] shrink-0"
            >
              <X size={13} weight="bold" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="mt-2 pt-2 border-t border-white/[0.08] flex items-center justify-between text-[12px]">
          <span className="text-[#A4AEA5]">Your week so far</span>
          <span className="font-bold text-[#F4F7F2] tabular-nums">+{userWeekMeters.toLocaleString()} m pushed</span>
        </div>
      </section>

      {/* ONE primary lime CTA + 2 real interactive tools */}
      <div className="space-y-1.5">
        <button type="button" onClick={onStartSession} className="pace-btn-primary min-h-[48px]">
          <span>Start a session</span>
          <ArrowRight size={18} weight="bold" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onOpenQuickLog} className="pace-btn-secondary min-h-[44px]">
            <NotePencil size={16} className="text-[#B7FF00]" aria-hidden="true" />
            <span>Quick log</span>
          </button>
          <button type="button" onClick={onOpenCoach} className="pace-btn-secondary min-h-[44px]">
            <ChatCircleDots size={16} className="text-[#B7FF00]" aria-hidden="true" />
            <span>Ask coach</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setNotTodayReply(true);
            onNotify("That's fine. Your meters stay.");
          }}
          className="w-full min-h-[30px] flex items-center justify-center text-[12px] font-semibold text-[#A4AEA5] hover:text-[#F4F7F2] transition-colors"
        >
          {notTodayReply ? "That's fine — your meters stay safe." : 'Not today'}
        </button>
      </div>

      {/* Latest Crew Check-in */}
      {latestFriendCheckIn && (
        <section className="pace-card p-3.5" aria-label="Latest crew check-in">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center text-[13px] font-bold text-[#F4F7F2] shrink-0">
                {latestFriendCheckIn.initial}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[#F4F7F2] truncate">
                  {latestFriendCheckIn.memberName}{' '}
                  <span className="font-medium text-[#A4AEA5]">· {latestFriendCheckIn.activityLabel}</span>
                </p>
                <p className="text-[12px] text-[#A4AEA5] leading-snug mt-0.5">“{latestFriendCheckIn.note}”</p>
              </div>
            </div>
            {latestFriendCheckIn.myCheer ? (
              <button
                type="button"
                onClick={onOpenCrew}
                className="min-h-[38px] px-3.5 rounded-full bg-[#B7FF00]/[0.14] border border-[#B7FF00]/40 text-[12px] font-bold text-[#B7FF00] whitespace-nowrap shrink-0"
              >
                Cheered
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onCheerCheckIn(latestFriendCheckIn.id, 'nice_step')}
                className="pace-btn-pill min-h-[38px] shrink-0"
              >
                <HandWaving size={14} weight="bold" aria-hidden="true" />
                <span>Cheer</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Daily zero-guilt tiny quests + 60s Calm Breath */}
      <DailyQuestsCard
        state={state}
        onStartSession={onStartSession}
        onOpenCrew={onOpenCrew}
        onToggleFuelCue={onToggleFuelCue}
        onStartCalmBreath={onStartCalmBreath}
      />
    </div>
  );
}
