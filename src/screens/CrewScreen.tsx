import { useState } from 'react';
import {
  Check,
  LinkSimple,
  MoonStars,
  PaperPlaneTilt,
  Shuffle,
  Trash,
  Trophy,
  UsersThree,
} from '@phosphor-icons/react';
import type { CheerType, CrewChallenge, MoodTag, PaceState } from '../types';
import { CHALLENGE_PRESETS } from '../data/seedData';
import { getActiveCrewCount, getCrewGoalMeters, getCrewWeekTotalMeters } from '../lib/meters';
import { FriendCircleCard } from '../components/FriendCircleCard';

interface CrewScreenProps {
  state: PaceState;
  onCheerCheckIn: (checkInId: string, cheer: CheerType) => void;
  onOpenInvite: () => void;
  onPingCrew: () => void;
  isPinging: boolean;
  onSwitchChallenge: (next: CrewChallenge) => void;
  onSelectCircleTag: (tag: string) => void;
  onAddFriend: (params: { name: string; tagline: string; circleTag: string; resting: boolean }) => void;
  onRemoveFriend: (friendId: string) => void;
  onWaveFriend: (memberId: string, name: string) => void;
  onToggleResting: () => void;
  onPostNote: (note: string, mood: MoodTag | 'Resting') => void;
  onDeleteCheckIn: (checkInId: string) => void;
}

const CHEER_OPTIONS: Array<{ id: CheerType; label: string }> = [
  { id: 'got_you', label: 'Got you' },
  { id: 'nice_step', label: 'Nice step' },
  { id: 'join_later', label: 'Join later?' },
];

export function CrewScreen({
  state,
  onCheerCheckIn,
  onOpenInvite,
  onPingCrew,
  isPinging,
  onSwitchChallenge,
  onSelectCircleTag,
  onAddFriend,
  onRemoveFriend,
  onWaveFriend,
  onToggleResting,
  onPostNote,
  onDeleteCheckIn,
}: CrewScreenProps) {
  const [showChallengePicker, setShowChallengePicker] = useState(false);

  const crewCount = getActiveCrewCount(state);
  const crewTotal = getCrewWeekTotalMeters(state);
  const crewGoal = getCrewGoalMeters(state);
  const pct = Math.min(100, Math.round((crewTotal / Math.max(1, crewGoal)) * 100));

  const ch = state.activeChallenge;
  const chPct = Math.min(100, Math.round((ch.currentCheckIns / Math.max(1, ch.targetCheckIns)) * 100));
  const chComplete = ch.currentCheckIns >= ch.targetCheckIns;

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-3 pb-[112px] space-y-3.5 pace-enter">
      <header className="flex items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-[24px] font-extrabold tracking-[-0.02em] text-[#F4F7F2]">Your crew</h1>
          <p className="text-[12px] text-[#A4AEA5] mt-0.5 flex items-center gap-1.5">
            <span>{crewCount} members</span>
            <span>·</span>
            <span className="text-[#B7FF00] font-semibold">
              {state.importedMembers.length > 0 ? `Demo + ${state.importedMembers.length} synced` : 'Demo crew'}
            </span>
          </p>
        </div>
        <button type="button" onClick={onOpenInvite} className="pace-btn-pill min-h-[40px] px-4">
          <LinkSimple size={14} weight="bold" aria-hidden="true" />
          <span>Invite</span>
        </button>
      </header>

      {/* Interactive Friend Circle (roster, groups, add friend, wave, rest day, post note) */}
      <FriendCircleCard
        state={state}
        onSelectTag={onSelectCircleTag}
        onAddFriend={onAddFriend}
        onRemoveFriend={onRemoveFriend}
        onWaveFriend={onWaveFriend}
        onToggleResting={onToggleResting}
        onPostNote={onPostNote}
      />

      {/* Active Co-op Mini-Challenge */}
      <section className="pace-card pace-card-glow p-4 space-y-2.5" aria-label="Active co-op challenge">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B7FF00] inline-flex items-center gap-1">
              <Trophy size={11} weight="fill" aria-hidden="true" />
              {chComplete ? 'Challenge complete!' : 'Active co-op challenge'}
            </p>
            <h2 className="text-[16px] font-extrabold text-[#F4F7F2] mt-0.5">{ch.title}</h2>
            <p className="text-[12px] text-[#A4AEA5]">{ch.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowChallengePicker((v) => !v)}
            className="min-h-[36px] px-3 rounded-full bg-white/[0.05] border border-white/[0.11] text-[11px] font-semibold text-[#F4F7F2] inline-flex items-center gap-1 shrink-0"
          >
            <Shuffle size={12} aria-hidden="true" />
            Switch
          </button>
        </div>

        <div className="h-2 w-full rounded-full bg-white/[0.09] overflow-hidden">
          <div className="h-full rounded-full bg-[#B7FF00] transition-all duration-500" style={{ width: `${Math.max(5, chPct)}%` }} />
        </div>

        <div className="flex items-center justify-between text-[12px]">
          <span className="font-bold text-[#F4F7F2] tabular-nums">
            {ch.currentCheckIns} / {ch.targetCheckIns} check-ins
          </span>
          <div className="flex items-center gap-1">
            {[state.nickname, ...state.friends.map((f) => f.name)].slice(0, 4).map((name, idx) => {
              const id = idx === 0 ? 'you' : state.friends[idx - 1]?.id ?? '';
              const done = ch.memberIdsDone.includes(id);
              return (
                <span
                  key={id}
                  title={`${name}: ${done ? 'checked in' : 'open spot'}`}
                  className={`w-6 h-6 rounded-full text-[10px] font-extrabold flex items-center justify-center border ${
                    done
                      ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.04] border-white/[0.12] text-[#A4AEA5]'
                  }`}
                >
                  {done ? <Check size={11} weight="bold" aria-hidden="true" /> : name.charAt(0)}
                </span>
              );
            })}
          </div>
        </div>

        {showChallengePicker && (
          <div className="pt-2 border-t border-white/[0.09] space-y-1.5">
            {CHALLENGE_PRESETS.map((preset) => {
              const selected = preset.id === ch.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSwitchChallenge({
                      ...preset,
                      currentCheckIns: selected ? ch.currentCheckIns : 1,
                      memberIdsDone: selected ? ch.memberIdsDone : ['you'],
                    });
                    setShowChallengePicker(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-[11px] border text-[12px] transition-colors ${
                    selected
                      ? 'bg-[#B7FF00]/[0.12] border-[#B7FF00]/45 text-[#F4F7F2]'
                      : 'bg-black/25 border-white/[0.09] text-[#A4AEA5] hover:text-[#F4F7F2]'
                  }`}
                >
                  <p className="font-bold text-[#F4F7F2]">{preset.title}</p>
                  <p className="text-[11px]">{preset.subtitle} · {preset.targetCheckIns} check-ins</p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Shared Goal Strip + Live Ping */}
      <section className="pace-card p-3.5 space-y-2.5" aria-label="Shared weekly goal">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-semibold text-[#F4F7F2] inline-flex items-center gap-1.5">
            <UsersThree size={15} className="text-[#B7FF00]" aria-hidden="true" />
            Shared weekly trail
          </span>
          <span className="font-bold text-[#B7FF00] tabular-nums">{crewTotal.toLocaleString()} / {crewGoal.toLocaleString()} m ({pct}%)</span>
        </div>
        <button
          type="button"
          onClick={onPingCrew}
          disabled={isPinging}
          className="pace-btn-secondary min-h-[42px]"
        >
          <PaperPlaneTilt size={15} className="text-[#B7FF00]" weight="bold" aria-hidden="true" />
          <span>{isPinging ? 'Pinging crew… friend replying' : 'Ping crew for a check-in'}</span>
        </button>
      </section>

      {/* Effort-Blind Check-in Feed (NO per-person meters!) */}
      <section aria-label="Crew check-ins" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A4AEA5]">Recent check-ins</h2>
          <span className="text-[11px] text-[#A4AEA5]">Effort-blind · no ranks</span>
        </div>
        {state.checkIns.map((ci) => {
          const isResting = ci.mood === 'Resting';
          return (
            <article key={ci.id} className="pace-card p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-[14px] font-extrabold shrink-0 border ${isResting ? 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5]' : ci.source === 'you' ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/45 text-[#B7FF00]' : 'bg-white/[0.07] border-white/[0.14] text-[#F4F7F2]'}`}>
                    {isResting ? <MoonStars size={18} aria-hidden="true" /> : ci.initial}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[14px] font-bold text-[#F4F7F2]">{ci.memberName}</span>
                      {ci.source === 'demo' && <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-bold uppercase tracking-[0.06em] text-[#A4AEA5]">Demo</span>}
                      {ci.source === 'pass' && <span className="px-1.5 py-0.5 rounded bg-[#B7FF00]/[0.14] text-[9px] font-bold uppercase tracking-[0.06em] text-[#B7FF00]">Crew Pass</span>}
                    </div>
                    <p className="text-[12px] text-[#A4AEA5]">{ci.activityLabel} · {ci.timestampLabel}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.09] text-[11px] font-semibold text-[#F4F7F2]">{ci.mood}</span>
                  {ci.source === 'you' && (
                    <button
                      type="button"
                      onClick={() => onDeleteCheckIn(ci.id)}
                      aria-label="Delete your check-in note"
                      className="w-7 h-7 rounded-full bg-white/[0.04] border border-white/[0.09] flex items-center justify-center text-[#A4AEA5] hover:text-[#F4F7F2]"
                    >
                      <Trash size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[13px] text-[#F4F7F2]/90 leading-snug">{ci.note}</p>
              {ci.source !== 'you' && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {CHEER_OPTIONS.map((opt) => {
                    const active = ci.myCheer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onCheerCheckIn(ci.id, opt.id)}
                        aria-pressed={active}
                        className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold border transition-colors ${active ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]' : 'bg-transparent border-white/[0.12] text-[#A4AEA5] hover:text-[#F4F7F2] hover:border-white/[0.24]'}`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  {ci.cheerCount > 0 && <span className="ml-auto text-[11px] text-[#A4AEA5] tabular-nums">{ci.cheerCount} cheer{ci.cheerCount === 1 ? '' : 's'}</span>}
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
