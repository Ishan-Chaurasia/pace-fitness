/**
 * crewPass.ts
 * Serverless friend-progress sync: packs nickname + this week's sessions into
 * a compact base64url link (?pass=...), validates bounds, and skips duplicates.
 */
import type { CrewPassPayload, ImportedSession, PaceState } from '../types';
import { isDateInWeek } from './dates';
import { MAX_SINGLE_SESSION_METERS } from './meters';

/**
 * Crew Pass: serverless friend progress sync via a compact URL-safe link.
 * Carries nickname + this week's sessions (id, date, meters) with zero login/backend.
 * Strict validation: version check, current week only, clamped meter range, deduplicated IDs.
 */

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned || 'Friend';
}

export function buildCrewPassToken(state: PaceState): string {
  const weekSessions = state.sessions
    .filter((s) => s.weekStartIso === state.weekStartIso && s.meters > 0)
    .slice(0, 14)
    .map((s) => ({
      i: s.id.slice(0, 20),
      d: s.dateIso,
      m: Math.min(MAX_SINGLE_SESSION_METERS, Math.max(1, Math.round(s.meters))),
    }));

  const payload: CrewPassPayload = {
    v: 1,
    n: sanitizeNickname(state.nickname === 'You' ? 'Friend' : state.nickname),
    w: state.weekStartIso,
    s: weekSessions,
  };
  return toBase64Url(JSON.stringify(payload));
}

export function buildDemoFriendPassToken(weekStartIso: string): string {
  const payload: CrewPassPayload = {
    v: 1,
    n: 'Riya',
    w: weekStartIso,
    s: [
      { i: 'riya-walk-1', d: weekStartIso, m: 145 },
      { i: 'riya-stretch-2', d: weekStartIso, m: 95 },
    ],
  };
  return toBase64Url(JSON.stringify(payload));
}

export function buildCrewPassUrl(state: PaceState): string {
  const token = buildCrewPassToken(state);
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('pass', token);
  return url.toString();
}

export type ParsePassResult =
  | { ok: true; payload: CrewPassPayload }
  | { ok: false; reason: string };

export function parseCrewPassToken(rawToken: string, currentWeekStartIso: string): ParsePassResult {
  if (!rawToken || rawToken.length > 2400) {
    return { ok: false, reason: 'This Crew Pass link looks incomplete or too long.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(rawToken.trim()));
  } catch {
    return { ok: false, reason: 'Could not read that Crew Pass link — ask your friend to resend it.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, reason: 'Invalid Crew Pass format.' };
  }

  const obj = parsed as Partial<CrewPassPayload>;
  if (obj.v !== 1) {
    return { ok: false, reason: 'This Crew Pass uses an unsupported version.' };
  }
  if (typeof obj.w !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(obj.w)) {
    return { ok: false, reason: 'This Crew Pass is missing a valid week date.' };
  }
  if (obj.w !== currentWeekStartIso) {
    return { ok: false, reason: 'That Crew Pass is from a different week. Weekly trails reset every Monday.' };
  }
  if (typeof obj.n !== 'string' || !obj.n.trim()) {
    return { ok: false, reason: 'Missing nickname in Crew Pass.' };
  }
  if (!Array.isArray(obj.s)) {
    return { ok: false, reason: 'No session list found in this Crew Pass.' };
  }

  const validSessions: CrewPassPayload['s'] = [];
  for (const item of obj.s.slice(0, 14)) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.i === 'string' ? item.i.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) : '';
    const dateIso = typeof item.d === 'string' ? item.d : '';
    const meters = typeof item.m === 'number' && Number.isFinite(item.m) ? Math.round(item.m) : 0;

    if (!id || !isDateInWeek(dateIso, currentWeekStartIso)) continue;
    if (meters < 1 || meters > MAX_SINGLE_SESSION_METERS) continue;

    validSessions.push({ i: id, d: dateIso, m: meters });
  }

  return {
    ok: true,
    payload: {
      v: 1,
      n: sanitizeNickname(obj.n),
      w: obj.w,
      s: validSessions,
    },
  };
}

export function extractTokenFromInput(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.includes('pass=')) {
    try {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://pace.local/?${trimmed.replace(/^\?/, '')}`);
      return url.searchParams.get('pass') ?? '';
    } catch {
      const match = trimmed.match(/[?&]pass=([^&#]+)/);
      return match ? decodeURIComponent(match[1]) : '';
    }
  }
  return trimmed;
}

export interface MergePassOutcome {
  state: PaceState;
  addedCount: number;
  skippedCount: number;
}

export function mergeCrewPassIntoState(state: PaceState, payload: CrewPassPayload): MergePassOutcome {
  const seen = new Set(state.importedPassIds);
  const newSessions: ImportedSession[] = [];
  let skippedCount = 0;

  for (const s of payload.s) {
    const dedupeKey = `${payload.w}:${payload.n.toLowerCase()}:${s.i}`;
    if (seen.has(dedupeKey)) {
      skippedCount += 1;
      continue;
    }
    seen.add(dedupeKey);
    newSessions.push({
      id: dedupeKey,
      memberName: payload.n,
      dateIso: s.d,
      weekStartIso: payload.w,
      meters: s.m,
    });
  }

  if (newSessions.length === 0) {
    return { state, addedCount: 0, skippedCount };
  }

  const memberId = `pass-${payload.n.toLowerCase().replace(/\s+/g, '-')}`;
  const hasMember = state.importedMembers.some((m) => m.id === memberId);
  const importedMembers = hasMember
    ? state.importedMembers.map((m) =>
        m.id === memberId ? { ...m, status: 'active' as const, lastSeenLabel: 'Via Crew Pass' } : m,
      )
    : [
        ...state.importedMembers,
        {
          id: memberId,
          name: payload.n,
          initial: payload.n.charAt(0).toUpperCase(),
          tagline: 'Synced via Crew Pass',
          source: 'pass' as const,
          status: 'active' as const,
          lastSeenLabel: 'Via Crew Pass',
        },
      ];

  const now = Date.now();
  const checkIn = {
    id: `ci-pass-${now}`,
    memberId,
    memberName: payload.n,
    initial: payload.n.charAt(0).toUpperCase(),
    source: 'pass' as const,
    activityLabel: `${newSessions.length} session${newSessions.length === 1 ? '' : 's'} synced`,
    mood: 'Proud' as const,
    note: 'Joined our trail via Crew Pass link.',
    timestampLabel: 'Just synced',
    createdAt: now,
    myCheer: null,
    cheerCount: 0,
  };

  return {
    addedCount: newSessions.length,
    skippedCount,
    state: {
      ...state,
      importedMembers,
      importedSessions: [...state.importedSessions, ...newSessions],
      importedPassIds: Array.from(seen),
      checkIns: [checkIn, ...state.checkIns].slice(0, 24),
    },
  };
}
