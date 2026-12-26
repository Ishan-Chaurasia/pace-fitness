/**
 * meters.ts
 * Single source of truth for trail math, checkpoints, and Drafting comeback logic.
 * Want to tweak rewards or goal size? Edit the constants right at the top.
 */
import type {
  MeterBreakdown,
  PaceState,
  ResolvedPlan,
  StepCompletion,
  TrailCheckpoint,
} from '../types';
import { calendarDaysBetween, toLocalDateIso } from './dates';

export const SHOW_UP_BONUS = 25;
export const METERS_PER_REP = 4;
export const METERS_PER_MINUTE = 30;
export const DRAFTING_MULTIPLIER = 1.5;
export const METERS_PER_MEMBER = 500;
export const MAX_SINGLE_SESSION_METERS = 600;

export const TRAIL_CHECKPOINTS: TrailCheckpoint[] = [
  { id: 'base', fraction: 0, name: 'Basecamp', rewardLine: 'Everyone starts here' },
  { id: 'spark', fraction: 0.2, name: 'First Spark', rewardLine: 'Early crew rhythm unlocked' },
  { id: 'ridge', fraction: 0.45, name: 'Hostel Ridge', rewardLine: 'Midweek momentum rolling' },
  { id: 'lookout', fraction: 0.725, name: 'Night Lookout', rewardLine: 'Weekend stretch in sight' },
  { id: 'summit', fraction: 1, name: 'Summit Camp', rewardLine: 'Crew goal reached — bonus loop open' },
];

export function getActiveCrewCount(state: PaceState): number {
  return 1 + state.friends.length + state.importedMembers.length;
}

export function getCrewGoalMeters(state: PaceState): number {
  return Math.max(1000, getActiveCrewCount(state) * METERS_PER_MEMBER);
}

export function getUserWeekMeters(state: PaceState): number {
  return state.sessions
    .filter((s) => s.weekStartIso === state.weekStartIso)
    .reduce((sum, s) => sum + s.meters, 0);
}

export function getUserAllTimeMeters(state: PaceState): number {
  return state.sessions.reduce((sum, s) => sum + s.meters, 0);
}

export function getImportedWeekMeters(state: PaceState): number {
  return state.importedSessions
    .filter((s) => s.weekStartIso === state.weekStartIso)
    .reduce((sum, s) => sum + s.meters, 0);
}

/** Combined shared trail total (keeps individual friend totals hidden from Crew UI). */
export function getCrewWeekTotalMeters(state: PaceState): number {
  return state.demoCrewWeekMeters + getImportedWeekMeters(state) + getUserWeekMeters(state);
}

export function getCheckpointTarget(checkpoint: TrailCheckpoint, goalMeters: number): number {
  return Math.round(checkpoint.fraction * goalMeters);
}

export function getNextCheckpoint(totalMeters: number, goalMeters: number): {
  checkpoint: TrailCheckpoint;
  target: number;
  remaining: number;
} | null {
  for (const cp of TRAIL_CHECKPOINTS) {
    if (cp.fraction === 0) continue;
    const target = getCheckpointTarget(cp, goalMeters);
    if (totalMeters < target) {
      return { checkpoint: cp, target, remaining: target - totalMeters };
    }
  }
  return null;
}

export function getUnlockedCheckpointBetween(
  prevTotal: number,
  newTotal: number,
  goalMeters: number,
): TrailCheckpoint | null {
  let latest: TrailCheckpoint | null = null;
  for (const cp of TRAIL_CHECKPOINTS) {
    if (cp.fraction === 0) continue;
    const target = getCheckpointTarget(cp, goalMeters);
    if (prevTotal < target && newTotal >= target) {
      latest = cp;
    }
  }
  return latest;
}

/**
 * Checks whether Drafting should activate based on 2+ full calendar days missed
 * (i.e., latest session date is at least 3 calendar days before today, so >=2 full empty days between).
 * Limited to at most once per Monday week.
 */
export function shouldActivateDrafting(
  state: PaceState,
  todayIso: string = toLocalDateIso(),
): boolean {
  if (state.draftingActive) return true;
  if (state.lastDraftingWeekIso === state.weekStartIso) return false;
  if (state.sessions.length === 0) return false;

  const latest = state.sessions.reduce((acc, s) => (s.dateIso > acc ? s.dateIso : acc), state.sessions[0].dateIso);
  const gapDays = calendarDaysBetween(latest, todayIso);
  return gapDays >= 3;
}

export function estimatePlanMeters(plan: ResolvedPlan, draftingActive: boolean, showUpEligible: boolean): number {
  let repMeters = 0;
  let timedMeters = 0;
  for (const step of plan.steps) {
    if (step.kind === 'reps') {
      repMeters += step.target * METERS_PER_REP;
    } else {
      timedMeters += Math.round((step.target / 60) * METERS_PER_MINUTE);
    }
  }
  const subtotal = (showUpEligible ? SHOW_UP_BONUS : 0) + repMeters + timedMeters;
  const total = draftingActive ? Math.round(subtotal * DRAFTING_MULTIPLIER) : subtotal;
  return Math.min(MAX_SINGLE_SESSION_METERS, total);
}

/**
 * Abuse-proof meter calculation:
 * - Starting and quitting with zero work done = 0 m
 * - Show-up bonus (+25 m) fires once per local day, after >= 1 completed step or > 0 work
 * - Reps capped at planned target
 * - Timed seconds proportional to elapsed seconds, capped at planned target
 * - Drafting (1.5x) applies only if draftingActive and there is real work
 */
export function calculateSessionMeters(
  plan: ResolvedPlan,
  completions: StepCompletion[],
  opts: { draftingActive: boolean; showUpEligible: boolean },
): MeterBreakdown {
  let repMeters = 0;
  let timedMeters = 0;
  let completedStepsCount = 0;

  for (const step of plan.steps) {
    const entry = completions.find((c) => c.stepId === step.id);
    if (!entry) continue;
    const clampedAmount = Math.max(0, Math.min(step.target, entry.amount));
    if (entry.completed && clampedAmount > 0) {
      completedStepsCount += 1;
    }
    if (step.kind === 'reps') {
      repMeters += Math.round(clampedAmount) * METERS_PER_REP;
    } else {
      timedMeters += Math.round((clampedAmount / 60) * METERS_PER_MINUTE);
    }
  }

  const hasRealWork = repMeters > 0 || timedMeters > 0 || completedStepsCount > 0;
  if (!hasRealWork) {
    return {
      showUpBonus: 0,
      repMeters: 0,
      timedMeters: 0,
      subtotal: 0,
      draftingBonus: 0,
      total: 0,
      completedStepsCount: 0,
      hasRealWork: false,
    };
  }

  const showUpBonus = opts.showUpEligible && completedStepsCount >= 1 ? SHOW_UP_BONUS : 0;
  const subtotal = showUpBonus + repMeters + timedMeters;
  const rawTotal = opts.draftingActive ? Math.round(subtotal * DRAFTING_MULTIPLIER) : subtotal;
  const total = Math.min(MAX_SINGLE_SESSION_METERS, rawTotal);
  const draftingBonus = Math.max(0, total - subtotal);

  return {
    showUpBonus,
    repMeters,
    timedMeters,
    subtotal,
    draftingBonus,
    total,
    completedStepsCount,
    hasRealWork: true,
  };
}
