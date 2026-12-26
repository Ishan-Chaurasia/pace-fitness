export type TabId = 'trail' | 'crew' | 'progress' | 'you';

export type EnergyLevel = 'low' | 'steady' | 'good';
export type DurationOption = 2 | 5 | 10;
export type SpaceOption = 'room' | 'home' | 'out';
export type MoodTag = 'Energized' | 'Proud' | 'Survived' | 'Calm';
export type CheerType = 'got_you' | 'nice_step' | 'join_later';
export type FeedbackChoice = 'easy' | 'right' | 'much';

export interface PlanStep {
  id: string;
  title: string;
  cue: string;
  kind: 'reps' | 'timed';
  /** Base target per round (reps count or seconds) */
  target: number;
  maxTarget?: number;
}

export interface MicroPlan {
  id: string;
  energy: EnergyLevel;
  space: SpaceOption;
  title: string;
  activityLabel: string;
  rationale: string;
  baseSteps: PlanStep[];
}

export interface ResolvedStep {
  id: string;
  title: string;
  cue: string;
  kind: 'reps' | 'timed';
  target: number;
}

export interface ResolvedPlan {
  id: string;
  energy: EnergyLevel;
  space: SpaceOption;
  durationMin: DurationOption;
  rounds: number;
  title: string;
  activityLabel: string;
  rationale: string;
  steps: ResolvedStep[];
  estimatedMeters: number;
}

export interface StepCompletion {
  stepId: string;
  kind: 'reps' | 'timed';
  completed: boolean;
  /** Reps logged (capped) OR seconds elapsed (capped) */
  amount: number;
}

export interface MeterBreakdown {
  showUpBonus: number;
  repMeters: number;
  timedMeters: number;
  subtotal: number;
  draftingBonus: number;
  total: number;
  completedStepsCount: number;
  hasRealWork: boolean;
}

export interface CrewMember {
  id: string;
  name: string;
  initial: string;
  tagline: string;
  source: 'you' | 'demo' | 'pass' | 'local';
  status: 'active' | 'resting';
  lastSeenLabel: string;
  circleTag?: string;
}

export interface CheckIn {
  id: string;
  memberId: string;
  memberName: string;
  initial: string;
  source: 'you' | 'demo' | 'pass';
  activityLabel: string;
  mood: MoodTag | 'Resting';
  note: string;
  timestampLabel: string;
  createdAt: number;
  myCheer: CheerType | null;
  cheerCount: number;
}

export interface SessionLog {
  id: string;
  dateIso: string;      // local YYYY-MM-DD
  weekStartIso: string; // local Monday YYYY-MM-DD
  createdAt: number;
  planTitle: string;
  activityLabel: string;
  durationMin: DurationOption;
  energy: EnergyLevel;
  space: SpaceOption;
  mood: MoodTag;
  meters: number;
  showUpAwarded: boolean;
  draftingApplied: boolean;
  finishedEarly: boolean;
  feedback: FeedbackChoice | null;
}

export interface ImportedSession {
  id: string;
  memberName: string;
  dateIso: string;
  weekStartIso: string;
  meters: number;
}

export interface TrailCheckpoint {
  id: string;
  fraction: number; // 0..1 so goal scales cleanly with active crew size
  name: string;
  rewardLine: string;
}

export interface CrewChallenge {
  id: string;
  title: string;
  subtitle: string;
  targetCheckIns: number;
  currentCheckIns: number;
  /** Fictional member IDs who contributed — presence only, never ranked */
  memberIdsDone: string[];
}

export interface Preferences {
  defaultTime: DurationOption;
  defaultSpace: SpaceOption;
  soundEnabled: boolean;
  voiceEnabled: boolean;
}

export interface PaceState {
  version: 2;
  weekStartIso: string;
  nickname: string;
  lastShowUpDate: string | null;
  lastDraftingWeekIso: string | null;
  draftingActive: boolean;
  intensityLevel: -1 | 0 | 1;
  firstVisitDismissed: boolean;
  preferences: Preferences;
  activeChallenge: CrewChallenge;
  friends: CrewMember[];
  demoCrewWeekMeters: number;
  importedMembers: CrewMember[];
  importedSessions: ImportedSession[];
  importedPassIds: string[];
  checkIns: CheckIn[];
  sessions: SessionLog[];
  rhythmDays: Record<string, 'moved'>;
  fuelCheckedDate: string | null;
  /** Friend Circle & Daily Quests additions (auto-defaulted on old saves) */
  circleName: string;
  activeCircleTag: string;
  circleTags: string[];
  restingTodayDate: string | null;
  wavedMemberIds: string[];
  socialActionDate: string | null;
}

export interface CrewPassPayload {
  v: 1;
  n: string;
  w: string;
  s: Array<{
    i: string;
    d: string;
    m: number;
  }>;
}

export type ActiveOverlay =
  | { kind: 'none' }
  | { kind: 'vibe' }
  | { kind: 'quicklog' }
  | { kind: 'coach' }
  | { kind: 'squatcam' }
  | { kind: 'player'; plan: ResolvedPlan }
  | { kind: 'complete'; session: SessionLog; breakdown: MeterBreakdown; prevCrewTotal: number; newCrewTotal: number; unlockedCheckpoint: TrailCheckpoint | null }
  | { kind: 'invite' };
