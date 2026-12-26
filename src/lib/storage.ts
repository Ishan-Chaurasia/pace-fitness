/**
 * storage.ts
 * Browser localStorage wrapper. Falls back to seed data if empty/corrupt,
 * resets the shared trail every Monday, and turns on Drafting after 2+ missed days.
 */
import type { PaceState } from '../types';
import { createSeedState } from '../data/seedData';
import { getLocalMondayIso, toLocalDateIso } from './dates';
import { shouldActivateDrafting } from './meters';

export const STORAGE_KEY = 'pace_demo_state_v1';

/**
 * Loads saved state safely. Corrupt or missing storage gracefully falls back to seed data.
 * Also applies Monday weekly trail reset (personal all-time meters never reset)
 * and automatic Drafting detection (2+ full calendar days missed, max once/week).
 */
export function loadPaceState(): PaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();

    const parsed = JSON.parse(raw) as Partial<PaceState>;
    if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.sessions) || !Array.isArray(parsed.friends)) {
      return createSeedState();
    }

    const seed = createSeedState();
    const merged: PaceState = {
      ...seed,
      ...parsed,
      preferences: {
        ...seed.preferences,
        ...(parsed.preferences ?? {}),
      voiceEnabled: typeof parsed.preferences?.voiceEnabled === 'boolean' ? parsed.preferences.voiceEnabled : true,
      },
      activeChallenge: parsed.activeChallenge && typeof parsed.activeChallenge.title === 'string'
        ? parsed.activeChallenge
        : seed.activeChallenge,
      friends: parsed.friends.map((friend) => {
        if (friend.circleTag) return friend;
        const seedMatch = seed.friends.find((sf) => sf.id === friend.id);
        return { ...friend, circleTag: seedMatch?.circleTag ?? 'Hostel' };
      }),
      rhythmDays: parsed.rhythmDays && typeof parsed.rhythmDays === 'object' ? parsed.rhythmDays : seed.rhythmDays,
      importedMembers: Array.isArray(parsed.importedMembers) ? parsed.importedMembers : [],
      importedSessions: Array.isArray(parsed.importedSessions) ? parsed.importedSessions : [],
      importedPassIds: Array.isArray(parsed.importedPassIds) ? parsed.importedPassIds : [],
      circleName: typeof parsed.circleName === 'string' && parsed.circleName.trim() ? parsed.circleName : seed.circleName,
      activeCircleTag: typeof parsed.activeCircleTag === 'string' && parsed.activeCircleTag.trim() ? parsed.activeCircleTag : 'All',
      circleTags: Array.isArray(parsed.circleTags) && parsed.circleTags.length > 0 ? parsed.circleTags : seed.circleTags,
      restingTodayDate: typeof parsed.restingTodayDate === 'string' ? parsed.restingTodayDate : null,
      wavedMemberIds: Array.isArray(parsed.wavedMemberIds) ? parsed.wavedMemberIds : [],
      socialActionDate: typeof parsed.socialActionDate === 'string' ? parsed.socialActionDate : null,
    };

    const currentWeek = getLocalMondayIso();
    const todayIso = toLocalDateIso();

    // Weekly Monday reset: trail resets cleanly, personal session history stays forever.
    if (merged.weekStartIso !== currentWeek) {
      merged.weekStartIso = currentWeek;
      merged.demoCrewWeekMeters = 0;
      merged.importedSessions = [];
      merged.draftingActive = false;
      merged.checkIns = merged.checkIns.filter((ci) => ci.source === 'you').slice(0, 6);
    }

    if (shouldActivateDrafting(merged, todayIso)) {
      merged.draftingActive = true;
    }

    return merged;
  } catch {
    return createSeedState();
  }
}

export function savePaceState(state: PaceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/private-mode storage errors silently
  }
}

export function resetPaceState(): PaceState {
  const fresh = createSeedState();
  savePaceState(fresh);
  return fresh;
}
