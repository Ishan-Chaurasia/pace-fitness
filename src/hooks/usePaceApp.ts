/**
 * usePaceApp.ts
 * Central state hook for PACE: loads/saves localStorage, validates incoming
 * Crew Pass links, and exposes clean action handlers for every screen.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActiveOverlay,
  CheerType,
  CrewChallenge,
  CrewPassPayload,
  DurationOption,
  EnergyLevel,
  FeedbackChoice,
  MeterBreakdown,
  MoodTag,
  PaceState,
  ResolvedPlan,
  SessionLog,
  SpaceOption,
  StepCompletion,
  TabId,
} from '../types';
import { loadPaceState, resetPaceState, savePaceState } from '../lib/storage';
import {
  calculateSessionMeters,
  getCrewGoalMeters,
  getCrewWeekTotalMeters,
  getUnlockedCheckpointBetween,
} from '../lib/meters';
import { toLocalDateIso } from '../lib/dates';
import { PING_REPLIES, buildSimulatedCheckIn } from '../data/seedData';
import { resolvePlan } from '../data/vibePlans';
import { mergeCrewPassIntoState, parseCrewPassToken } from '../lib/crewPass';
import { quickLogDurationBucket, type ParsedQuickLog } from '../lib/quickLogParser';
import { playFinishChime } from '../lib/sound';

function readInitialCrewPass(weekStartIso: string): {
  pass: CrewPassPayload | null;
  error: string | null;
} {
  const rawPass = new URLSearchParams(window.location.search).get('pass');
  if (!rawPass) return { pass: null, error: null };

  const result = parseCrewPassToken(rawPass, weekStartIso);
  if (!result.ok) return { pass: null, error: result.reason };
  if (result.payload.s.length === 0) {
    return { pass: null, error: `${result.payload.n}'s Crew Pass has no sessions for this week yet.` };
  }
  return { pass: result.payload, error: null };
}

export function usePaceApp() {
  const [state, setState] = useState<PaceState>(() => loadPaceState());
  const [activeTab, setActiveTab] = useState<TabId>('trail');
  const [overlay, setOverlay] = useState<ActiveOverlay>({ kind: 'none' });
  const [toast, setToast] = useState<string | null>(null);
  const [simIndex, setSimIndex] = useState(0);
  const [pingIndex, setPingIndex] = useState(0);
  const [isPinging, setIsPinging] = useState(false);

  const [initialPass] = useState(() => readInitialCrewPass(state.weekStartIso));
  const [incomingPass, setIncomingPass] = useState<CrewPassPayload | null>(initialPass.pass);
  const [incomingPassError, setIncomingPassError] = useState<string | null>(initialPass.error);

  const toastTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Persist every change locally (no backend, no login)
  useEffect(() => {
    savePaceState(state);
  }, [state]);

  // Remove ?pass=... from address bar after reading it once
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('pass')) return;
    window.history.replaceState({}, '', window.location.pathname + window.location.hash);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (pingTimerRef.current) window.clearTimeout(pingTimerRef.current);
    };
  }, []);

  // Close overlays/dialogs cleanly with Escape key
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (incomingPassError) setIncomingPassError(null);
      else if (incomingPass) setIncomingPass(null);
      else if (
        overlay.kind === 'invite' ||
        overlay.kind === 'vibe' ||
        overlay.kind === 'quicklog' ||
        overlay.kind === 'coach' ||
        overlay.kind === 'squatcam'
      ) {
        setOverlay({ kind: 'none' });
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [incomingPass, incomingPassError, overlay.kind]);

  // Shared helper used by both Guided Session Player and Quick Log
  const commitSession = useCallback(
    (session: SessionLog, breakdown: MeterBreakdown, checkInNote: string) => {
      const prevCrewTotal = getCrewWeekTotalMeters(state);
      const crewGoal = getCrewGoalMeters(state);
      const newCrewTotal = prevCrewTotal + breakdown.total;
      const unlockedCheckpoint = getUnlockedCheckpointBetween(prevCrewTotal, newCrewTotal, crewGoal);
      const todayIso = session.dateIso;

      const yourCheckIn = {
        id: `ci-you-${Date.now()}`,
        memberId: 'you',
        memberName: state.nickname,
        initial: state.nickname.charAt(0).toUpperCase(),
        source: 'you' as const,
        activityLabel: session.activityLabel,
        mood: session.mood,
        note: checkInNote,
        timestampLabel: 'Just now',
        createdAt: Date.now(),
        myCheer: null,
        cheerCount: 0,
      };

      setState((prev) => ({
        ...prev,
        lastShowUpDate: breakdown.showUpBonus > 0 ? todayIso : prev.lastShowUpDate,
        draftingActive: false,
        lastDraftingWeekIso: breakdown.draftingBonus > 0 ? prev.weekStartIso : prev.lastDraftingWeekIso,
        sessions: [session, ...prev.sessions],
        rhythmDays: { ...prev.rhythmDays, [todayIso]: 'moved' },
        checkIns: [yourCheckIn, ...prev.checkIns].slice(0, 24),
        activeChallenge: {
          ...prev.activeChallenge,
          currentCheckIns: prev.activeChallenge.currentCheckIns + 1,
          memberIdsDone: prev.activeChallenge.memberIdsDone.includes('you')
            ? prev.activeChallenge.memberIdsDone
            : [...prev.activeChallenge.memberIdsDone, 'you'],
        },
      }));

      setOverlay({ kind: 'complete', session, breakdown, prevCrewTotal, newCrewTotal, unlockedCheckpoint });
    },
    [state],
  );

  const actions = {
    setActiveTab,
    setOverlay,
    notify,
    clearIncomingPass: () => setIncomingPass(null),
    clearIncomingPassError: () => setIncomingPassError(null),

    importCrewPass: (payload: CrewPassPayload) => {
      const outcome = mergeCrewPassIntoState(state, payload);
      setState(outcome.state);
      setIncomingPass(null);
      notify(
        outcome.addedCount === 0
          ? 'Already synced — duplicate Crew Pass skipped.'
          : `Added ${outcome.addedCount} session${outcome.addedCount === 1 ? '' : 's'} from ${payload.n}!`,
      );
    },

    cheerCheckIn: (checkInId: string, cheer: CheerType) => {
      const todayIso = toLocalDateIso();
      setState((prev) => ({
        ...prev,
        socialActionDate: todayIso,
        checkIns: prev.checkIns.map((ci) => {
          if (ci.id !== checkInId) return ci;
          const removing = ci.myCheer === cheer;
          const hadAny = ci.myCheer !== null;
          const cheerCount = removing ? Math.max(0, ci.cheerCount - 1) : hadAny ? ci.cheerCount : ci.cheerCount + 1;
          return { ...ci, myCheer: removing ? null : cheer, cheerCount };
        }),
      }));
      notify('Cheer sent to crew!');
    },

    finishSession: (plan: ResolvedPlan, completions: StepCompletion[], finishedEarly: boolean) => {
      const todayIso = toLocalDateIso();
      const breakdown = calculateSessionMeters(plan, completions, {
        draftingActive: state.draftingActive,
        showUpEligible: state.lastShowUpDate !== todayIso,
      });

      if (!breakdown.hasRealWork || breakdown.total === 0) {
        setOverlay({ kind: 'none' });
        notify('No worries — zero meters banked, come back anytime.');
        return;
      }

      const session: SessionLog = {
        id: `s-${Date.now().toString(36)}`,
        dateIso: todayIso,
        weekStartIso: state.weekStartIso,
        createdAt: Date.now(),
        planTitle: plan.title,
        activityLabel: plan.activityLabel,
        durationMin: plan.durationMin,
        energy: plan.energy,
        space: plan.space,
        mood: 'Proud',
        meters: breakdown.total,
        showUpAwarded: breakdown.showUpBonus > 0,
        draftingApplied: breakdown.draftingBonus > 0,
        finishedEarly,
        feedback: null,
      };
      const note = finishedEarly
        ? 'Shortened it today and still showed up.'
        : session.draftingApplied
          ? 'Back on the trail with a Drafting push!'
          : `Finished ${plan.title}.`;
      commitSession(session, breakdown, note);
    },

    saveQuickLog: (parsed: ParsedQuickLog) => {
      playFinishChime(state.preferences.soundEnabled);
      const todayIso = toLocalDateIso();
      const session: SessionLog = {
        id: `ql-${Date.now().toString(36)}`,
        dateIso: todayIso,
        weekStartIso: state.weekStartIso,
        createdAt: Date.now(),
        planTitle: parsed.summaryLabel,
        activityLabel: parsed.summaryLabel,
        durationMin: quickLogDurationBucket(parsed.minutes),
        energy: parsed.energy,
        space: parsed.space,
        mood: parsed.mood,
        meters: parsed.totalMeters,
        showUpAwarded: parsed.showUpBonus > 0,
        draftingApplied: parsed.draftingBonus > 0,
        finishedEarly: false,
        feedback: null,
      };
      commitSession(
        session,
        {
          showUpBonus: parsed.showUpBonus,
          repMeters: parsed.movementMeters,
          timedMeters: 0,
          subtotal: parsed.showUpBonus + parsed.movementMeters,
          draftingBonus: parsed.draftingBonus,
          total: parsed.totalMeters,
          completedStepsCount: 1,
          hasRealWork: true,
        },
        parsed.rawText.slice(0, 90),
      );
    },

    startCoachPlan: (energy: EnergyLevel, time: DurationOption, space: SpaceOption) => {
      const plan = resolvePlan({
        energy,
        time,
        space,
        intensityLevel: state.intensityLevel,
        draftingActive: state.draftingActive,
        showUpEligible: state.lastShowUpDate !== toLocalDateIso(),
      });
      setOverlay({ kind: 'player', plan });
    },

    updateMood: (mood: MoodTag) => {
      if (overlay.kind !== 'complete') return;
      const updated = { ...overlay.session, mood };
      setOverlay({ ...overlay, session: updated });
      setState((st) => ({
        ...st,
        sessions: st.sessions.map((s) => (s.id === updated.id ? updated : s)),
        checkIns: st.checkIns.map((ci, idx) => (idx === 0 && ci.source === 'you' ? { ...ci, mood } : ci)),
      }));
    },

    updateFeedback: (feedback: FeedbackChoice) => {
      if (overlay.kind !== 'complete') return;
      const prevFeedback = overlay.session.feedback;
      const updated = { ...overlay.session, feedback };
      setOverlay({ ...overlay, session: updated });
      setState((st) => {
        const toStep = (f: FeedbackChoice | null) => (f === 'easy' ? 1 : f === 'much' ? -1 : 0);
        const delta = toStep(feedback) - toStep(prevFeedback);
        return {
          ...st,
          intensityLevel: Math.max(-1, Math.min(1, st.intensityLevel + delta)) as -1 | 0 | 1,
          sessions: st.sessions.map((s) => (s.id === updated.id ? updated : s)),
        };
      });
      notify(
        feedback === 'easy'
          ? 'Got it — nudging next plan slightly up.'
          : feedback === 'much'
            ? 'Got it — next plan will feel gentler.'
            : 'Sweet spot saved for next time!',
      );
    },

    deleteSession: (sessionId: string) => {
      setState((prev) => {
        const removed = prev.sessions.find((s) => s.id === sessionId);
        const remaining = prev.sessions.filter((s) => s.id !== sessionId);
        if (!removed) return { ...prev, sessions: remaining };

        const stillHasDate = remaining.some((s) => s.dateIso === removed.dateIso);
        const nextRhythmDays = { ...prev.rhythmDays };
        if (!stillHasDate) {
          delete nextRhythmDays[removed.dateIso];
        }

        let nextLastShowUp = prev.lastShowUpDate;
        if (removed.showUpAwarded && prev.lastShowUpDate === removed.dateIso) {
          const stillHasShowUp = remaining.some((s) => s.dateIso === removed.dateIso && s.showUpAwarded);
          if (!stillHasShowUp) {
            const latestShowUp = remaining
              .filter((s) => s.showUpAwarded)
              .sort((a, b) => (a.dateIso < b.dateIso ? 1 : -1))[0];
            nextLastShowUp = latestShowUp ? latestShowUp.dateIso : null;
          }
        }

        return {
          ...prev,
          sessions: remaining,
          rhythmDays: nextRhythmDays,
          lastShowUpDate: nextLastShowUp,
          activeChallenge:
            !removed.id.startsWith('seed-') && prev.activeChallenge.currentCheckIns > 0
              ? {
                  ...prev.activeChallenge,
                  currentCheckIns: prev.activeChallenge.currentCheckIns - 1,
                }
              : prev.activeChallenge,
        };
      });
      notify('Session removed — trail total updated.');
    },

    dismissFirstVisit: () => setState((prev) => ({ ...prev, firstVisitDismissed: true })),

    toggleFuelCue: () => {
      const todayIso = toLocalDateIso();
      setState((prev) => ({
        ...prev,
        fuelCheckedDate: prev.fuelCheckedDate === todayIso ? null : todayIso,
      }));
    },

    toggleSound: () =>
      setState((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, soundEnabled: !prev.preferences.soundEnabled },
      })),

    toggleVoice: () =>
      setState((prev) => {
        const next = !prev.preferences.voiceEnabled;
        notify(next ? 'Voice coach turned on.' : 'Voice coach muted.');
        return {
          ...prev,
          preferences: { ...prev.preferences, voiceEnabled: next },
        };
      }),

    finishCameraSquats: (reps: number) => {
      if (reps <= 0) {
        setOverlay({ kind: 'none' });
        return;
      }
      const todayIso = toLocalDateIso();
      const showUpEligible = state.lastShowUpDate !== todayIso;
      const showUpBonus = showUpEligible ? 25 : 0;
      const repMeters = reps * 4;
      const subtotal = showUpBonus + repMeters;
      const rawTotal = state.draftingActive ? Math.round(subtotal * 1.5) : subtotal;
      const total = Math.min(600, rawTotal);
      const draftingBonus = Math.max(0, total - subtotal);

      const session: SessionLog = {
        id: `cam-${Date.now().toString(36)}`,
        dateIso: todayIso,
        weekStartIso: state.weekStartIso,
        createdAt: Date.now(),
        planTitle: `Camera Squats (${reps} reps)`,
        activityLabel: `${reps} live camera squat${reps === 1 ? '' : 's'}`,
        durationMin: 2,
        energy: 'steady',
        space: 'room',
        mood: 'Proud',
        meters: total,
        showUpAwarded: showUpBonus > 0,
        draftingApplied: draftingBonus > 0,
        finishedEarly: false,
        feedback: null,
      };

      commitSession(
        session,
        {
          showUpBonus,
          repMeters,
          timedMeters: 0,
          subtotal,
          draftingBonus,
          total,
          completedStepsCount: 1,
          hasRealWork: true,
        },
        `Counted ${reps} squats live on-device (no video uploaded).`,
      );
    },

    updateNickname: (nickname: string) => {
      setState((prev) => ({ ...prev, nickname }));
      notify(`Display name set to ${nickname}.`);
    },

    updatePreferences: (prefs: Partial<PaceState['preferences']>) => {
      setState((prev) => ({ ...prev, preferences: { ...prev.preferences, ...prefs } }));
      notify('Defaults updated.');
    },

    simulateFriend: () => {
      const sim = buildSimulatedCheckIn(simIndex);
      setSimIndex((i) => i + 1);
      setState((prev) => ({
        ...prev,
        demoCrewWeekMeters: prev.demoCrewWeekMeters + sim.metersPush,
        friends: prev.friends.map((f) =>
          f.id === sim.memberId ? { ...f, status: 'active', lastSeenLabel: 'Just now' } : f,
        ),
        checkIns: [sim.checkIn, ...prev.checkIns].slice(0, 24),
        activeChallenge: {
          ...prev.activeChallenge,
          currentCheckIns: prev.activeChallenge.currentCheckIns + 1,
          memberIdsDone: prev.activeChallenge.memberIdsDone.includes(sim.memberId)
            ? prev.activeChallenge.memberIdsDone
            : [...prev.activeChallenge.memberIdsDone, sim.memberId],
        },
      }));
      notify(`${sim.checkIn.memberName} checked in — the trail moved forward!`);
    },

    pingCrew: () => {
      if (isPinging) return;
      setIsPinging(true);
      notify('Pinged your crew (demo simulation)…');
      const pick = PING_REPLIES[pingIndex % PING_REPLIES.length];
      setPingIndex((i) => i + 1);

      pingTimerRef.current = window.setTimeout(() => {
        setState((prev) => ({
          ...prev,
          checkIns: [
            {
              id: `ping-${Date.now()}`,
              memberId: pick.memberId,
              memberName: pick.memberName,
              initial: pick.initial,
              source: 'demo' as const,
              activityLabel: 'Replied to ping',
              mood: 'Energized' as const,
              note: pick.note,
              timestampLabel: 'Just now',
              createdAt: Date.now(),
              myCheer: null,
              cheerCount: 0,
            },
            ...prev.checkIns,
          ].slice(0, 24),
        }));
        setIsPinging(false);
        notify(`${pick.memberName}: "${pick.note}"`);
      }, 1250);
    },

    startCalmBreath: () => {
      const showUpEligible = state.lastShowUpDate !== toLocalDateIso();
      const baseMeters = (showUpEligible ? 25 : 0) + 30;
      const estimatedMeters = state.draftingActive ? Math.round(baseMeters * 1.5) : baseMeters;
      const plan: ResolvedPlan = {
        id: 'calm-breath-60',
        energy: 'low',
        space: 'room',
        durationMin: 2,
        rounds: 1,
        title: '60s Calm Breath',
        activityLabel: '1-min calm breath reset',
        rationale: 'Unclench your jaw, drop your shoulders, and breathe slow.',
        steps: [
          {
            id: 'calm-60s',
            title: 'Slow 4-second breaths',
            cue: 'Inhale gently, pause softly, exhale longer.',
            kind: 'timed',
            target: 60,
          },
        ],
        estimatedMeters,
      };
      setOverlay({ kind: 'player', plan });
    },

    setActiveCircleTag: (tag: string) => {
      setState((prev) => ({ ...prev, activeCircleTag: tag }));
    },

    addFriendToCircle: (params: { name: string; tagline: string; circleTag: string; resting: boolean }) => {
      const newId = `local-${Date.now().toString(36)}`;
      setState((prev) => {
        const nextTags = prev.circleTags.includes(params.circleTag)
          ? prev.circleTags
          : [...prev.circleTags, params.circleTag];
        return {
          ...prev,
          circleTags: nextTags,
          friends: [
            ...prev.friends,
            {
              id: newId,
              name: params.name,
              initial: params.name.charAt(0).toUpperCase(),
              tagline: params.tagline,
              source: 'local',
              status: params.resting ? 'resting' : 'active',
              lastSeenLabel: 'Just added',
              circleTag: params.circleTag,
            },
          ],
        };
      });
      notify(`${params.name} added to ${params.circleTag} — goal +500 m!`);
    },

    removeFriendFromCircle: (friendId: string) => {
      setState((prev) => {
        const target = prev.friends.find((f) => f.id === friendId);
        if (!target || target.source !== 'local') return prev;
        return {
          ...prev,
          friends: prev.friends.filter((f) => f.id !== friendId),
          wavedMemberIds: prev.wavedMemberIds.filter((id) => id !== friendId),
        };
      });
      notify('Friend removed from your local circle.');
    },

    waveFriend: (memberId: string, name: string) => {
      const todayIso = toLocalDateIso();
      setState((prev) => {
        const already = prev.wavedMemberIds.includes(memberId);
        return {
          ...prev,
          socialActionDate: todayIso,
          wavedMemberIds: already
            ? prev.wavedMemberIds.filter((id) => id !== memberId)
            : [...prev.wavedMemberIds, memberId],
        };
      });
      notify(`Sent a friendly wave to ${name}!`);
    },

    toggleRestingToday: () => {
      const todayIso = toLocalDateIso();
      const turningOn = state.restingTodayDate !== todayIso;
      setState((prev) => ({
        ...prev,
        restingTodayDate: turningOn ? todayIso : null,
        checkIns: turningOn
          ? [
              {
                id: `rest-${Date.now()}`,
                memberId: 'you',
                memberName: prev.nickname,
                initial: prev.nickname.charAt(0).toUpperCase(),
                source: 'you' as const,
                activityLabel: 'Taking a rest day',
                mood: 'Resting' as const,
                note: 'Resting today — spot saved on the trail.',
                timestampLabel: 'Just now',
                createdAt: Date.now(),
                myCheer: null,
                cheerCount: 0,
              },
              ...prev.checkIns,
            ].slice(0, 24)
          : prev.checkIns,
      }));
      notify(turningOn ? 'Rest day set — zero guilt, meters stay safe.' : 'Welcome back to active mode!');
    },

    postCircleNote: (note: string, mood: MoodTag | 'Resting') => {
      const todayIso = toLocalDateIso();
      setState((prev) => ({
        ...prev,
        socialActionDate: todayIso,
        checkIns: [
          {
            id: `note-${Date.now()}`,
            memberId: 'you',
            memberName: prev.nickname,
            initial: prev.nickname.charAt(0).toUpperCase(),
            source: 'you' as const,
            activityLabel: mood === 'Resting' ? 'Rest check-in' : 'Circle note',
            mood,
            note,
            timestampLabel: 'Just now',
            createdAt: Date.now(),
            myCheer: null,
            cheerCount: 0,
          },
          ...prev.checkIns,
        ].slice(0, 24),
      }));
      notify('Note posted to your Friend Circle!');
    },

    deleteCheckIn: (checkInId: string) => {
      setState((prev) => ({
        ...prev,
        checkIns: prev.checkIns.filter((ci) => !(ci.id === checkInId && ci.source === 'you')),
      }));
      notify('Note removed.');
    },

    switchChallenge: (next: CrewChallenge) => {
      setState((prev) => ({ ...prev, activeChallenge: next }));
      notify(`Switched challenge to "${next.title}"`);
    },

    toggleDrafting: () => {
      setState((prev) => {
        const next = !prev.draftingActive;
        notify(next ? 'Drafting activated (+50% boost on next session).' : 'Drafting turned off.');
        return { ...prev, draftingActive: next, lastDraftingWeekIso: next ? null : prev.lastDraftingWeekIso };
      });
    },

    resetDemo: () => {
      if (pingTimerRef.current) {
        window.clearTimeout(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      setIsPinging(false);
      setState(resetPaceState());
      setOverlay({ kind: 'none' });
      setActiveTab('trail');
      notify('Demo data reset to fresh seed state.');
    },
  };

  return {
    state,
    activeTab,
    overlay,
    toast,
    isPinging,
    incomingPass,
    incomingPassError,
    crewTotal: getCrewWeekTotalMeters(state),
    crewGoal: getCrewGoalMeters(state),
    actions,
  };
}
