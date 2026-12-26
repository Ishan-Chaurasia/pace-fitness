/**
 * quickLogParser.ts
 * On-device natural-language workout parser (pure regex/rules, zero external services).
 * Extracts activity, minutes, reps, mood, pain/safety cue, and fair trail meters.
 */
import type { DurationOption, EnergyLevel, MoodTag, SpaceOption } from '../types';
import {
  DRAFTING_MULTIPLIER,
  MAX_SINGLE_SESSION_METERS,
  METERS_PER_MINUTE,
  METERS_PER_REP,
  SHOW_UP_BONUS,
} from './meters';

export interface ParsedQuickLog {
  rawText: string;
  activities: string[];
  minutes: number;
  reps: number;
  mood: MoodTag;
  energy: EnergyLevel;
  space: SpaceOption;
  summaryLabel: string;
  safetyFlag: boolean;
  safetyNote: string | null;
  showUpBonus: number;
  movementMeters: number;
  draftingBonus: number;
  totalMeters: number;
  confidence: 'high' | 'medium' | 'fallback';
}

const ACTIVITY_PATTERNS: Array<{ pattern: RegExp; label: string; defaultKind: 'timed' | 'reps'; defaultMin?: number; defaultReps?: number; space?: SpaceOption }> = [
  { pattern: /\b(walk|walked|walking|stroll|strolled)\b/i, label: 'walk', defaultKind: 'timed', defaultMin: 10, space: 'out' },
  { pattern: /\b(jog|jogged|jogging|run|ran|running)\b/i, label: 'easy jog', defaultKind: 'timed', defaultMin: 10, space: 'out' },
  { pattern: /\b(stretch|stretched|stretching|mobility|yoga|foam)\b/i, label: 'stretch', defaultKind: 'timed', defaultMin: 5, space: 'home' },
  { pattern: /\b(breath|breathed|breathing|meditat\w*)\b/i, label: 'breathing', defaultKind: 'timed', defaultMin: 3, space: 'room' },
  { pattern: /\b(cycl\w*|bike|biked|biking)\b/i, label: 'cycling', defaultKind: 'timed', defaultMin: 10, space: 'out' },
  { pattern: /\b(swim|swam|swimming)\b/i, label: 'swim', defaultKind: 'timed', defaultMin: 10, space: 'out' },
  { pattern: /\b(danc\w*|zumba)\b/i, label: 'dance session', defaultKind: 'timed', defaultMin: 10, space: 'home' },
  { pattern: /\b(gym|workout|trained|exercise\w*|cardio)\b/i, label: 'workout', defaultKind: 'timed', defaultMin: 10, space: 'out' },
  { pattern: /\b(stair\w*|step[- ]?ups?)\b/i, label: 'stairs', defaultKind: 'timed', defaultMin: 5, space: 'out' },
  { pattern: /\b(squat\w*)\b/i, label: 'squats', defaultKind: 'reps', defaultReps: 10, space: 'room' },
  { pattern: /\b(push[- ]?ups?|pushups?)\b/i, label: 'push-ups', defaultKind: 'reps', defaultReps: 8, space: 'room' },
  { pattern: /\b(lunge\w*)\b/i, label: 'lunges', defaultKind: 'reps', defaultReps: 10, space: 'home' },
  { pattern: /\b(jumping jack\w*|jacks)\b/i, label: 'jumping jacks', defaultKind: 'reps', defaultReps: 15, space: 'home' },
  { pattern: /\b(burpee\w*)\b/i, label: 'burpees', defaultKind: 'reps', defaultReps: 6, space: 'home' },
  { pattern: /\b(plank\w*)\b/i, label: 'plank hold', defaultKind: 'timed', defaultMin: 2, space: 'home' },
  { pattern: /\b(crunch\w*|sit[- ]?ups?|situps?|core|abs)\b/i, label: 'core reps', defaultKind: 'reps', defaultReps: 10, space: 'home' },
  { pattern: /\b(calf raise\w*|shoulder roll\w*|arm circle\w*)\b/i, label: 'mobility reps', defaultKind: 'reps', defaultReps: 10, space: 'room' },
];

const PAIN_WORDS = /\b(hurt|hurts|hurting|pain|painful|injured|injury|sprain|sharp|dizzy|chest|bleed|faint)\b/i;

const MOOD_RULES: Array<{ pattern: RegExp; mood: MoodTag; energy: EnergyLevel }> = [
  { pattern: /\b(tired|exhausted|sore|sleepy|drained|low|lazy|barely|survived|tough|heavy)\b/i, mood: 'Survived', energy: 'low' },
  { pattern: /\b(energized|pumped|hyped|great|awesome|strong|fast|amazing|fresh|good)\b/i, mood: 'Energized', energy: 'good' },
  { pattern: /\b(calm|chill|relaxed|peaceful|easy|light|breeze|gentle|quiet|slow)\b/i, mood: 'Calm', energy: 'low' },
  { pattern: /\b(proud|happy|done|finished|showed up|yes)\b/i, mood: 'Proud', energy: 'steady' },
];

export function parseQuickLogText(
  rawInput: string,
  opts: { showUpEligible: boolean; draftingActive: boolean },
): ParsedQuickLog | null {
  const text = rawInput.trim();
  if (text.length < 2) return null;

  // Detect activities
  const matchedActivities: string[] = [];
  let suggestedSpace: SpaceOption = 'room';
  let inferredMinutes = 0;
  let inferredReps = 0;

  for (const rule of ACTIVITY_PATTERNS) {
    if (rule.pattern.test(text)) {
      if (!matchedActivities.includes(rule.label)) {
        matchedActivities.push(rule.label);
      }
      if (rule.space) suggestedSpace = rule.space;
      if (rule.defaultKind === 'timed' && rule.defaultMin) {
        inferredMinutes = Math.max(inferredMinutes, rule.defaultMin);
      }
      if (rule.defaultKind === 'reps' && rule.defaultReps) {
        inferredReps += rule.defaultReps;
      }
    }
  }

  // Extract explicit durations (hours, minutes, seconds)
  let explicitMinutes = 0;
  const hourMatches = text.matchAll(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/gi);
  for (const m of hourMatches) {
    explicitMinutes += Math.round(parseFloat(m[1]) * 60);
  }
  const minMatches = text.matchAll(/(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)\b/gi);
  for (const m of minMatches) {
    explicitMinutes += Math.round(parseFloat(m[1]));
  }
  const secMatches = text.matchAll(/(\d+)\s*(?:s|sec|secs|second|seconds)\b/gi);
  for (const m of secMatches) {
    explicitMinutes += Math.max(1, Math.round(parseInt(m[1], 10) / 60));
  }

  // Extract explicit rep counts near rep-style words (allows modifiers like "8 wall pushups")
  let explicitReps = 0;
  const repMatches = text.matchAll(
    /(\d+)\s*(?:(?:wall|knee|incline|slow|easy|air|bodyweight|assisted)\s+)?(?:reps?|x|squats?|push[- ]?ups?|pushups?|lunges?|jumping jacks?|jacks|burpees?|crunches|sit[- ]?ups?|situps?|calf raises?|shoulder rolls?)\b/gi,
  );
  for (const m of repMatches) {
    explicitReps += Math.min(120, Math.max(0, parseInt(m[1], 10)));
  }

  let minutes = explicitMinutes > 0 ? explicitMinutes : inferredMinutes;
  let reps = explicitReps > 0 ? explicitReps : inferredReps;
  // Don't double-count reps if they explicitly gave only time on a rep activity
  if (explicitMinutes > 0 && explicitReps === 0 && matchedActivities.every((a) => !['squats', 'push-ups', 'lunges', 'jumping jacks', 'burpees', 'core reps', 'mobility reps'].includes(a))) {
    reps = 0;
  }

  // Safe caps so one wild typo can't break the weekly trail
  minutes = Math.min(20, Math.max(0, minutes));
  reps = Math.min(80, Math.max(0, reps));

  if (minutes === 0 && reps === 0) {
    if (matchedActivities.length > 0) {
      minutes = 5;
    } else {
      // Friendly fallback for phrases like "moved around a bit" or "played badminton"
      minutes = 5;
    }
  }

  // Mood & energy detection
  let mood: MoodTag = 'Proud';
  let energy: EnergyLevel = 'steady';
  for (const rule of MOOD_RULES) {
    if (rule.pattern.test(text)) {
      mood = rule.mood;
      energy = rule.energy;
      break;
    }
  }

  // Pain / injury safety cue (non-medical!)
  const safetyFlag = PAIN_WORDS.test(text);
  const safetyNote = safetyFlag
    ? 'Glad you paused to listen to your body. Ease off anything that hurts — rest counts too, and talk to a qualified professional if pain persists.'
    : null;

  const repMeters = reps * METERS_PER_REP;
  const timedMeters = minutes * METERS_PER_MINUTE;
  const movementMeters = repMeters + timedMeters;
  const showUpBonus = opts.showUpEligible ? SHOW_UP_BONUS : 0;
  const subtotal = showUpBonus + movementMeters;
  const rawTotal = opts.draftingActive ? Math.round(subtotal * DRAFTING_MULTIPLIER) : subtotal;
  const totalMeters = Math.min(MAX_SINGLE_SESSION_METERS, Math.max(20, rawTotal));
  const draftingBonus = Math.max(0, totalMeters - subtotal);

  const activities = matchedActivities.length > 0 ? matchedActivities.slice(0, 3) : ['quick movement'];
  const summaryLabel =
    reps > 0 && minutes > 0
      ? `${activities.join(' + ')} (${minutes}m · ${reps} reps)`
      : reps > 0
        ? activities.length > 1
          ? `${reps} reps (${activities.join(' + ')})`
          : `${reps} ${activities[0]}`
        : `${minutes}-min ${activities.join(' + ')}`;

  const confidence: ParsedQuickLog['confidence'] =
    matchedActivities.length > 0 && (explicitMinutes > 0 || explicitReps > 0)
      ? 'high'
      : matchedActivities.length > 0
        ? 'medium'
        : 'fallback';

  return {
    rawText: text,
    activities,
    minutes,
    reps,
    mood,
    energy,
    space: suggestedSpace,
    summaryLabel,
    safetyFlag,
    safetyNote,
    showUpBonus,
    movementMeters,
    draftingBonus,
    totalMeters,
    confidence,
  };
}

export function quickLogDurationBucket(minutes: number): DurationOption {
  if (minutes <= 3) return 2;
  if (minutes <= 7) return 5;
  return 10;
}

export const QUICK_LOG_EXAMPLES = [
  'walked 12 mins, feeling calm',
  '15 squats and 8 wall pushups',
  '5 min stretch, legs feel sore',
  '10 min dance in room, pumped!',
];
