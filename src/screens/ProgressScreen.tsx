import { useState } from 'react';
import { Check, Drop, Flag, HandWaving, Lightning, Medal, Sparkle, Trash, UsersThree } from '@phosphor-icons/react';
import type { PaceState } from '../types';
import { getCrewGoalMeters, getCrewWeekTotalMeters, getUserAllTimeMeters, getUserWeekMeters } from '../lib/meters';
import { formatReadableDate, formatShortDay, getLastNDatesIso, toLocalDateIso } from '../lib/dates';

interface ProgressScreenProps {
  state: PaceState;
  onToggleFuelCue: () => void;
  onDeleteSession: (sessionId: string) => void;
}

export function ProgressScreen({ state, onToggleFuelCue, onDeleteSession }: ProgressScreenProps) {
  const [showAllSessions, setShowAllSessions] = useState(false);
  const allTimeMeters = getUserAllTimeMeters(state);
  const weekMeters = getUserWeekMeters(state);
  const crewTotal = getCrewWeekTotalMeters(state);
  const crewGoal = getCrewGoalMeters(state);
  const last14 = getLastNDatesIso(14);
  const last7 = last14.slice(7);
  const todayIso = toLocalDateIso();
  const fuelChecked = state.fuelCheckedDate === todayIso;
  const socialDoneToday = state.socialActionDate === todayIso;
  const movedDoneToday = state.sessions.some((s) => s.dateIso === todayIso);
  const dailyTrioDone = movedDoneToday && socialDoneToday && fuelChecked;
  const hasAddedFriend =
    state.importedMembers.length > 0 || state.friends.some((f) => f.source === 'local');

  const dayMeters7 = last7.map((iso) => ({
    iso,
    label: iso === todayIso ? 'Now' : formatShortDay(iso),
    meters: state.sessions
      .filter((s) => s.dateIso === iso)
      .reduce((sum, s) => sum + s.meters, 0),
    moved: Boolean(state.rhythmDays[iso]),
  }));
  const maxDayMeters = Math.max(100, ...dayMeters7.map((d) => d.meters));

  const milestones = [
    { id: 'first', title: 'First Step', desc: 'Completed a session — big or tiny', unlocked: state.sessions.length >= 1, Icon: Flag },
    { id: 'comeback', title: 'Drafting Comeback', desc: 'Returned after a break with +50% boost', unlocked: state.sessions.some((s) => s.draftingApplied), Icon: Lightning },
    { id: 'helper', title: 'Ridge Helper', desc: 'Crew reached Hostel Ridge together', unlocked: crewTotal >= Math.round(crewGoal * 0.45), Icon: Medal },
    { id: 'circle', title: 'Circle Builder', desc: 'Added a friend or synced a Crew Pass', unlocked: hasAddedFriend, Icon: UsersThree },
    { id: 'teammate', title: 'Kind Teammate', desc: 'Sent a wave, cheer, or note to your circle', unlocked: Boolean(state.socialActionDate) || state.wavedMemberIds.length > 0, Icon: HandWaving },
    { id: 'trio', title: 'Daily Trio', desc: 'Moved, cheered, and checked fuel in one day', unlocked: dailyTrioDone, Icon: Sparkle },
  ];

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-3 pb-[112px] space-y-4 pace-enter">
      <header className="pt-1">
        <h1 className="text-[24px] font-extrabold tracking-[-0.02em] text-[#F4F7F2]">Your progress</h1>
        <p className="text-[12px] text-[#A4AEA5] mt-0.5">Every meter is permanent. Nothing resets.</p>
      </header>

      <section className="pace-card pace-card-glow p-4" aria-label="Personal meters summary">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A4AEA5]">All-time forward meters</p>
        <div className="text-[44px] font-extrabold tracking-[-0.03em] leading-[1.06] text-[#F4F7F2] tabular-nums mt-1">
          {allTimeMeters.toLocaleString()}<span className="text-[20px] font-semibold text-[#B7FF00]"> m</span>
        </div>
        <div className="mt-4 pt-3 border-t border-white/[0.08] grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px] text-[#A4AEA5] uppercase font-semibold tracking-[0.05em]">This week</p>
            <p className="text-[20px] font-extrabold text-[#F4F7F2] tabular-nums mt-0.5">+{weekMeters.toLocaleString()} m</p>
          </div>
          <div>
            <p className="text-[11px] text-[#A4AEA5] uppercase font-semibold tracking-[0.05em]">Sessions logged</p>
            <p className="text-[20px] font-extrabold text-[#F4F7F2] tabular-nums mt-0.5">{state.sessions.length}</p>
          </div>
        </div>
      </section>

      {/* 7-day Personal Pace Bar Sparkline (zero red X's) */}
      <section className="pace-card p-4 space-y-3" aria-label="7-day personal pace chart">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-bold text-[#F4F7F2]">7-day pace</h2>
          <span className="text-[11px] font-semibold text-[#B7FF00] tabular-nums">
            {dayMeters7.reduce((sum, d) => sum + d.meters, 0).toLocaleString()} m
          </span>
        </div>
        <div className="grid grid-cols-7 gap-2 items-end h-[88px] pt-2">
          {dayMeters7.map((d) => {
            const pct = d.meters > 0 ? Math.max(18, Math.round((d.meters / maxDayMeters) * 100)) : 0;
            return (
              <div key={d.iso} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full flex-1 flex items-end justify-center">
                  {d.meters > 0 ? (
                    <div
                      title={`${formatReadableDate(d.iso)}: +${d.meters} m`}
                      className="w-full max-w-[26px] rounded-t-[7px] rounded-b-[4px] bg-[#B7FF00] transition-all duration-500"
                      style={{ height: `${pct}%` }}
                    />
                  ) : (
                    <div
                      title={`${formatReadableDate(d.iso)}: ${d.moved ? 'Moved' : 'Rest'}`}
                      className={`w-full max-w-[26px] h-[6px] rounded-full ${
                        d.moved ? 'bg-[#B7FF00]/55' : 'bg-white/[0.12]'
                      }`}
                    />
                  )}
                </div>
                <span className="text-[10px] font-medium text-[#A4AEA5]">{d.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="pace-card p-4" aria-label="14-day calm rhythm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[14px] font-bold text-[#F4F7F2]">Last 14 days</h2>
          <div className="flex items-center gap-3 text-[11px] text-[#A4AEA5]">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-[4px] bg-[#B7FF00]" aria-hidden="true" />Moved</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-[4px] bg-white/[0.1]" aria-hidden="true" />Rest</span>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {last14.map((iso) => {
            const moved = Boolean(state.rhythmDays[iso]);
            const isToday = iso === todayIso;
            return (
              <div key={iso} className="flex flex-col items-center gap-1">
                <div title={`${iso} · ${moved ? 'Moved' : 'Rest / pause'}`} className={`w-full aspect-square rounded-[9px] flex items-center justify-center border transition-colors ${moved ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]' : 'bg-white/[0.05] border-white/[0.08] text-[#A4AEA5]'} ${isToday ? 'ring-2 ring-[#B7FF00]/60 ring-offset-1 ring-offset-[#0E1410]' : ''}`}>
                  {moved && <Check size={14} weight="bold" aria-hidden="true" />}
                </div>
                <span className="text-[10px] font-medium text-[#A4AEA5]">{isToday ? 'Now' : formatShortDay(iso)}</span>
              </div>
            );
          })}
        </div>
        <p className="text-[12px] text-[#A4AEA5] mt-3">Rest days keep your progress safe — there are no broken streaks here.</p>
      </section>

      {/* Real Editable Session History */}
      <section aria-label="Session history" className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A4AEA5]">Recent sessions</h2>
          <span className="text-[11px] text-[#A4AEA5]">{state.sessions.length} saved</span>
        </div>
        {state.sessions.length === 0 ? (
          <div className="pace-card p-4 text-center text-[12px] text-[#A4AEA5]">
            No sessions yet — start one or use Quick Log from Trail!
          </div>
        ) : (
          <div className="space-y-2">
            {(showAllSessions ? state.sessions : state.sessions.slice(0, 6)).map((s) => (
              <div key={s.id} className="pace-card px-3.5 py-3 flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-[#F4F7F2] truncate">
                    {s.planTitle}
                    {s.draftingApplied && (
                      <span className="ml-1.5 text-[10px] font-bold text-[#B7FF00]">×1.5</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#A4AEA5]">
                    {formatReadableDate(s.dateIso)} · {s.mood} · +{s.meters} m
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSession(s.id)}
                  aria-label={`Delete ${s.planTitle} session`}
                  className="w-9 h-9 rounded-full bg-white/[0.04] border border-white/[0.09] flex items-center justify-center text-[#A4AEA5] hover:text-[#F4F7F2] hover:border-white/[0.24] shrink-0"
                >
                  <Trash size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
            {state.sessions.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllSessions((v) => !v)}
                className="w-full min-h-[36px] text-[12px] font-semibold text-[#B7FF00] hover:underline"
              >
                {showAllSessions ? 'Show fewer' : `Show all ${state.sessions.length} sessions`}
              </button>
            )}
          </div>
        )}
      </section>

      <section aria-label="Milestones" className="space-y-2">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A4AEA5]">Milestones</h2>
        <div className="space-y-2">
          {milestones.map(({ id, title, desc, unlocked, Icon }) => (
            <div key={id} className={`pace-card px-3.5 py-3 flex items-center gap-3 ${unlocked ? '' : 'opacity-60'}`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${unlocked ? 'bg-[#B7FF00] text-[#101800]' : 'bg-white/[0.06] text-[#A4AEA5]'}`}>
                <Icon size={18} weight={unlocked ? 'fill' : 'regular'} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-[#F4F7F2]">{title}</p>
                <p className="text-[12px] text-[#A4AEA5] truncate">{desc}</p>
              </div>
              {unlocked && <span className="text-[11px] font-bold text-[#B7FF00] shrink-0">Unlocked</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="pace-card p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#B7FF00]/[0.12] text-[#B7FF00] flex items-center justify-center shrink-0">
            <Drop size={18} weight={fuelChecked ? 'fill' : 'regular'} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#F4F7F2]">Quick energy cue</p>
            <p className="text-[12px] text-[#A4AEA5]">Had water or a nourishing bite today? Zero math.</p>
          </div>
        </div>
        <button type="button" onClick={onToggleFuelCue} className={fuelChecked ? 'min-h-[38px] px-3.5 rounded-full bg-[#B7FF00]/[0.16] border border-[#B7FF00]/45 text-[12px] font-bold text-[#B7FF00] shrink-0' : 'pace-btn-pill min-h-[38px] shrink-0'}>
          {fuelChecked ? 'Done' : 'Check'}
        </button>
      </section>
    </div>
  );
}
