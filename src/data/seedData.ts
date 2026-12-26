import type { CheckIn, MoodTag, PaceState } from '../types';
import { addDaysIso, getLocalMondayIso, toLocalDateIso } from '../lib/dates';

export function createSeedState(now: Date = new Date()): PaceState {
  const todayIso = toLocalDateIso(now);
  const weekStartIso = getLocalMondayIso(now);
  const yesterdayIso = addDaysIso(todayIso, -1);
  const threeDaysAgoIso = addDaysIso(todayIso, -3);
  const fiveDaysAgoIso = addDaysIso(todayIso, -5);
  const eightDaysAgoIso = addDaysIso(todayIso, -8);
  const elevenDaysAgoIso = addDaysIso(todayIso, -11);

  return {
    version: 2,
    weekStartIso,
    nickname: 'You',
    lastShowUpDate: null,
    lastDraftingWeekIso: null,
    draftingActive: false,
    intensityLevel: 0,
    firstVisitDismissed: false,
    preferences: {
      defaultTime: 5,
      defaultSpace: 'room',
      soundEnabled: true,
      voiceEnabled: true,
    },
    activeChallenge: {
      id: 'ch-move-pact',
      title: '3-day Move Pact',
      subtitle: 'Any 2+ min check-in before Sunday counts',
      targetCheckIns: 6,
      currentCheckIns: 3,
      memberIdsDone: ['demo-aarav', 'demo-meera', 'you'],
    },
    friends: [
      {
        id: 'demo-aarav',
        name: 'Aarav',
        initial: 'A',
        tagline: 'Morning stretch fan',
        source: 'demo',
        status: 'active',
        lastSeenLabel: '2h ago',
        circleTag: 'Hostel',
      },
      {
        id: 'demo-meera',
        name: 'Meera',
        initial: 'M',
        tagline: 'Evening breeze walker',
        source: 'demo',
        status: 'active',
        lastSeenLabel: 'Today',
        circleTag: 'Walkers',
      },
      {
        id: 'demo-kabir',
        name: 'Kabir',
        initial: 'K',
        tagline: 'Resting · spot saved',
        source: 'demo',
        status: 'resting',
        lastSeenLabel: '4d pause',
        circleTag: 'Hostel',
      },
    ],
    // Combined fictional weekly contribution (never broken down per person in Crew UI!)
    demoCrewWeekMeters: 860,
    importedMembers: [],
    importedSessions: [],
    importedPassIds: [],
    checkIns: [
      {
        id: 'ci-aarav-1',
        memberId: 'demo-aarav',
        memberName: 'Aarav',
        initial: 'A',
        source: 'demo',
        activityLabel: '5-min desk stretch',
        mood: 'Survived',
        note: 'Low battery after lab, still showed up.',
        timestampLabel: '2h ago',
        createdAt: now.getTime() - 2 * 60 * 60 * 1000,
        myCheer: null,
        cheerCount: 2,
      },
      {
        id: 'ci-meera-1',
        memberId: 'demo-meera',
        memberName: 'Meera',
        initial: 'M',
        source: 'demo',
        activityLabel: '10-min easy walk',
        mood: 'Calm',
        note: 'Headphones on, looped the hostel lane.',
        timestampLabel: 'Yesterday',
        createdAt: now.getTime() - 20 * 60 * 60 * 1000,
        myCheer: 'nice_step',
        cheerCount: 2,
      },
      {
        id: 'ci-kabir-1',
        memberId: 'demo-kabir',
        memberName: 'Kabir',
        initial: 'K',
        source: 'demo',
        activityLabel: 'Resting this week',
        mood: 'Resting',
        note: 'Spot saved — no rush whenever you are back.',
        timestampLabel: '4d ago',
        createdAt: now.getTime() - 4 * 24 * 60 * 60 * 1000,
        myCheer: null,
        cheerCount: 1,
      },
    ],
    sessions: [
      {
        id: 'seed-s1',
        dateIso: yesterdayIso,
        weekStartIso: getLocalMondayIso(new Date(`${yesterdayIso}T12:00:00`)),
        createdAt: now.getTime() - 24 * 60 * 60 * 1000,
        planTitle: 'Room Reset Flow',
        activityLabel: '5-min short room mobility',
        durationMin: 5,
        energy: 'steady',
        space: 'room',
        mood: 'Proud',
        meters: 145,
        showUpAwarded: true,
        draftingApplied: false,
        finishedEarly: false,
        feedback: 'right',
      },
      {
        id: 'seed-s2',
        dateIso: threeDaysAgoIso,
        weekStartIso: getLocalMondayIso(new Date(`${threeDaysAgoIso}T12:00:00`)),
        createdAt: now.getTime() - 3 * 24 * 60 * 60 * 1000,
        planTitle: 'Desk Unwind',
        activityLabel: '2-min gentle desk stretch',
        durationMin: 2,
        energy: 'low',
        space: 'room',
        mood: 'Calm',
        meters: 70,
        showUpAwarded: true,
        draftingApplied: false,
        finishedEarly: false,
        feedback: 'easy',
      },
    ],
    rhythmDays: {
      [yesterdayIso]: 'moved',
      [threeDaysAgoIso]: 'moved',
      [fiveDaysAgoIso]: 'moved',
      [eightDaysAgoIso]: 'moved',
      [elevenDaysAgoIso]: 'moved',
    },
    fuelCheckedDate: null,
    circleName: 'Hostel Squad',
    activeCircleTag: 'All',
    circleTags: ['All', 'Hostel', 'Walkers'],
    restingTodayDate: null,
    wavedMemberIds: [],
    socialActionDate: null,
  };
}

export const CHALLENGE_PRESETS: Array<{
  id: string;
  title: string;
  subtitle: string;
  targetCheckIns: number;
}> = [
  {
    id: 'ch-move-pact',
    title: '3-day Move Pact',
    subtitle: 'Any 2+ min check-in before Sunday counts',
    targetCheckIns: 6,
  },
  {
    id: 'ch-stretch-club',
    title: 'Hostel Stretch Weekend',
    subtitle: 'Unwind shoulders & back together twice',
    targetCheckIns: 4,
  },
  {
    id: 'ch-evening-walk',
    title: 'Evening Walk Club',
    subtitle: 'Step outside for 5+ mins after class',
    targetCheckIns: 5,
  },
];

export const PING_REPLIES: Array<{
  memberId: string;
  memberName: string;
  initial: string;
  note: string;
}> = [
  { memberId: 'demo-meera', memberName: 'Meera', initial: 'M', note: "I'm in for a 5m breeze walk after 8!" },
  { memberId: 'demo-aarav', memberName: 'Aarav', initial: 'A', note: 'Count me in — doing quick desk stretches now.' },
  { memberId: 'demo-kabir', memberName: 'Kabir', initial: 'K', note: 'Saw your ping! Might try a 2-min stretch tonight.' },
];

export const SIMULATED_FRIEND_EVENTS: Array<{
  memberId: string;
  memberName: string;
  initial: string;
  activityLabel: string;
  mood: MoodTag;
  note: string;
  /** Hidden push added to demoCrewWeekMeters (never rendered on Crew card!) */
  metersPush: number;
}> = [
  {
    memberId: 'demo-aarav',
    memberName: 'Aarav',
    initial: 'A',
    activityLabel: '2-min shoulder reset',
    mood: 'Calm',
    note: 'Between lectures — tiny one counts.',
    metersPush: 75,
  },
  {
    memberId: 'demo-meera',
    memberName: 'Meera',
    initial: 'M',
    activityLabel: '5-min breeze walk',
    mood: 'Energized',
    note: 'Stepped out right after chai.',
    metersPush: 130,
  },
  {
    memberId: 'demo-kabir',
    memberName: 'Kabir',
    initial: 'K',
    activityLabel: '2-min comeback stretch',
    mood: 'Survived',
    note: 'Back after 4 days — Drafting boost felt great!',
    metersPush: 110,
  },
  {
    memberId: 'demo-aarav',
    memberName: 'Aarav',
    initial: 'A',
    activityLabel: '5-min room mobility',
    mood: 'Proud',
    note: 'Almost skipped, did round one anyway.',
    metersPush: 120,
  },
];

export function buildSimulatedCheckIn(
  index: number,
  now: number = Date.now(),
): { checkIn: CheckIn; metersPush: number; memberId: string } {
  const pick = SIMULATED_FRIEND_EVENTS[index % SIMULATED_FRIEND_EVENTS.length];
  return {
    memberId: pick.memberId,
    metersPush: pick.metersPush,
    checkIn: {
      id: `sim-${now}-${Math.random().toString(36).slice(2, 6)}`,
      memberId: pick.memberId,
      memberName: pick.memberName,
      initial: pick.initial,
      source: 'demo',
      activityLabel: pick.activityLabel,
      mood: pick.mood,
      note: pick.note,
      timestampLabel: 'Just now',
      createdAt: now,
      myCheer: null,
      cheerCount: 0,
    },
  };
}
