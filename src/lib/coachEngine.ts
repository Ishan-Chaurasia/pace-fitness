/**
 * coachEngine.ts
 * On-device rule-based movement coach (zero external services, zero medical claims).
 * Matches common beginner questions to short supportive replies + 1-tap app actions.
 */
import type { DurationOption, EnergyLevel, SpaceOption } from '../types';

export interface CoachAction {
  label: string;
  kind: 'start_plan' | 'enable_drafting' | 'open_quick_log';
  energy?: EnergyLevel;
  time?: DurationOption;
  space?: SpaceOption;
}

export interface CoachReply {
  id: string;
  intent: string;
  text: string;
  tip: string;
  action?: CoachAction;
}

export const COACH_PROMPTS = [
  'My legs are sore today',
  'Only 2 mins before class',
  'I missed 3 days — ruined it?',
  'Gym feels intimidating',
  'What should I eat after?',
];

/**
 * Honest on-device rule-based Smart Coach.
 * Zero LLM API calls, zero medical claims, zero extreme diets.
 * Maps real beginner barriers to practical, supportive actions inside PACE.
 */
export function getCoachReply(question: string, draftingActive: boolean): CoachReply {
  const q = question.toLowerCase();
  const id = `coach-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (/\b(pain|sharp|injur\w*|dizzy|chest|sprain)\b/.test(q)) {
    return {
      id,
      intent: 'Safety first',
      text: 'Please skip pushing through sharp pain, dizziness, or injury. Taking a rest day is smart — and your crew meters stay safe.',
      tip: 'If pain sticks around, check in with a qualified doctor or physiotherapist.',
    };
  }

  if (/\b(sore|stiff|tired|exhausted|heavy|legs|doms|fatigue)\b/.test(q)) {
    return {
      id,
      intent: 'Soreness-friendly swap',
      text: 'Day-2 soreness is super normal when starting out. Skip heavy squats today and try gentle shoulder rolls, easy stretching, and slow breaths.',
      tip: 'Light movement keeps the habit alive without piling on soreness.',
      action: { label: 'Start 2-min Desk Unwind', kind: 'start_plan', energy: 'low', time: 2, space: 'room' },
    };
  }

  if (/\b(miss|missed|break|skipped|guilt|ruin|streak|behind|days)\b/.test(q)) {
    return {
      id,
      intent: 'Guilt-free comeback',
      text: draftingActive
        ? 'You didn’t ruin anything! Your Drafting boost (+50% push) is already live — even a 2-minute session counts extra today.'
        : 'You didn’t ruin anything. PACE never resets your personal meters — missed days pause quietly instead of breaking a streak.',
      tip: 'After 2+ missed days, Drafting activates (+50% on your next session, max once/week).',
      action: draftingActive
        ? { label: 'Use Drafting on 2-min flow', kind: 'start_plan', energy: 'low', time: 2, space: 'room' }
        : { label: 'Preview Drafting boost', kind: 'enable_drafting' },
    };
  }

  if (/\b(gym|stare|watch|scary|nervous|awkward|intimidat\w*|embarrass\w*|beginner|new)\b/.test(q)) {
    return {
      id,
      intent: 'Zero-stare confidence',
      text: 'Nearly half of non-gym beginners feel nervous about looking clueless — you’re in good company. Start privately in your room or with one familiar move.',
      tip: 'Pick 1 corner, 2 minutes, headphones on. Familiarity kills anxiety fast.',
      action: { label: 'Try private 2-min room flow', kind: 'start_plan', energy: 'low', time: 2, space: 'room' },
    };
  }

  if (/\b(eat|food|meal|diet|protein|calor\w*|hungry|fuel|water|snack|nutrition)\b/.test(q)) {
    return {
      id,
      intent: 'Simple home-food fuel',
      text: 'Skip strict calorie math for now. After moving, keep it simple: drink water and aim for normal balanced home food with a protein source and some color.',
      tip: 'Think dal, eggs, curd, paneer, sprouts, peanuts, or fruit — no crash diets needed.',
    };
  }

  if (/\b(2\s*min|3\s*min|5\s*min|busy|exam|class|hostel|no time|quick|rush|short)\b/.test(q)) {
    return {
      id,
      intent: 'Micro-session match',
      text: 'Busy day? Two minutes literally beats zero. You’ll still bank the daily show-up bonus and push the crew marker forward.',
      tip: 'A quick stretch between lectures keeps the habit warm with zero sweat.',
      action: { label: 'Start 2-min Desk Unwind', kind: 'start_plan', energy: 'steady', time: 2, space: 'room' },
    };
  }

  if (/\b(walk|already|did|earlier|outside|log|ran|cycle|swim)\b/.test(q)) {
    return {
      id,
      intent: 'Count what you already did',
      text: 'Already moved earlier today? Type or speak it straight into Quick Log and we’ll estimate fair trail meters instantly.',
      tip: 'You never have to redo a workout just to count it.',
      action: { label: 'Open Quick Log', kind: 'open_quick_log' },
    };
  }

  return {
    id,
    intent: 'Keep it easy today',
    text: 'On unsure days, shrink the goal until it feels almost too easy. One short room flow or a quick walk pushes your crew pin forward.',
    tip: 'Ask about soreness, short schedules, gym nerves, missed days, or simple post-workout food.',
    action: { label: 'Start 2-min easy session', kind: 'start_plan', energy: 'low', time: 2, space: 'room' },
  };
}
