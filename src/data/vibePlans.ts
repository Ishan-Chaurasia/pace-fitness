/**
 * vibePlans.ts
 * Rule-based 9-plan matrix (3 energy × 3 space) + time scaling + gentle move swaps.
 * Edit MICRO_PLANS to add/change workouts or STEP_ALTERNATES to customize swaps.
 */
import type {
  DurationOption,
  EnergyLevel,
  MicroPlan,
  ResolvedPlan,
  ResolvedStep,
  SpaceOption,
} from '../types';
import { estimatePlanMeters } from '../lib/meters';

/**
 * 9 hand-written beginner-safe plans (3 energy x 3 space).
 * Time (2 / 5 / 10 min) scales rounds; post-session feedback adjusts intensityLevel (-1 | 0 | 1).
 * Explicitly rule-based local coach — zero LLM API calls, zero medical claims.
 */
export const MICRO_PLANS: MicroPlan[] = [
  // LOW ENERGY
  {
    id: 'low-room',
    energy: 'low',
    space: 'room',
    title: 'Desk Unwind',
    activityLabel: 'Gentle desk stretch',
    rationale: 'Low battery in your room? Easy shoulder rolls and slow breaths count without any soreness strain.',
    baseSteps: [
      { id: 'sh-roll', title: 'Slow shoulder rolls', cue: 'Roll back gently, keep your jaw relaxed.', kind: 'reps', target: 8, maxTarget: 12 },
      { id: 'neck-tilt', title: 'Gentle neck & side stretch', cue: 'Easy side lean — stop if anything feels tight.', kind: 'timed', target: 45 },
      { id: 'calm-breath', title: 'Slow box breathing', cue: 'In for 4, hold softly, out for 4.', kind: 'timed', target: 45 },
    ],
  },
  {
    id: 'low-home',
    energy: 'low',
    space: 'home',
    title: 'Floor Reset',
    activityLabel: 'Easy floor stretch',
    rationale: 'A calm floor reset keeps your rhythm alive on tired days — zero sweat required.',
    baseSteps: [
      { id: 'cat-cow', title: 'Gentle cat-cow flow', cue: 'Move slowly with your breath on hands and knees.', kind: 'reps', target: 6, maxTarget: 10 },
      { id: 'child-pose', title: 'Relaxed child stretch', cue: 'Rest hips back and let shoulders soften.', kind: 'timed', target: 45 },
      { id: 'wrist-ankle', title: 'Wrist & ankle circles', cue: 'Shake out stiffness at an easy pace.', kind: 'timed', target: 45 },
    ],
  },
  {
    id: 'low-out',
    energy: 'low',
    space: 'out',
    title: 'Breeze Stroll',
    activityLabel: 'Easy outdoor walk',
    rationale: 'Just step outside for a light stroll. Fresh air still pushes the crew marker forward.',
    baseSteps: [
      { id: 'easy-walk', title: 'Easy unhurried walk', cue: 'Walk at a talking pace — look up from your phone.', kind: 'timed', target: 90 },
      { id: 'calf-shake', title: 'Pause & calf reach', cue: 'Gently press one heel down at a time.', kind: 'timed', target: 30 },
    ],
  },

  // STEADY ENERGY
  {
    id: 'steady-room',
    energy: 'steady',
    space: 'room',
    title: 'Room Reset Flow',
    activityLabel: 'Short room mobility',
    rationale: 'Steady energy in a small space? A quick no-equipment mix wakes everything up fast.',
    baseSteps: [
      { id: 'chair-squat', title: 'Sit-to-stand squats', cue: 'Tap your chair lightly, then stand tall.', kind: 'reps', target: 8, maxTarget: 14 },
      { id: 'wall-push', title: 'Wall push-ups', cue: 'Hands on the wall, steady elbows, smooth tempo.', kind: 'reps', target: 8, maxTarget: 14 },
      { id: 'march-spot', title: 'Easy march in place', cue: 'Swing your arms loosely to loosen up.', kind: 'timed', target: 40 },
    ],
  },
  {
    id: 'steady-home',
    energy: 'steady',
    space: 'home',
    title: 'Mat Momentum',
    activityLabel: 'Beginner bodyweight flow',
    rationale: 'Simple full-body basics that fit right between classes or chores — no gym needed.',
    baseSteps: [
      { id: 'bw-squat', title: 'Easy bodyweight squats', cue: 'Go only as low as feels comfortable today.', kind: 'reps', target: 8, maxTarget: 14 },
      { id: 'glute-bridge', title: 'Floor glute bridges', cue: 'Press through your heels, pause a beat at top.', kind: 'reps', target: 8, maxTarget: 14 },
      { id: 'arm-reach', title: 'Overhead reach & exhale', cue: 'Lengthen slowly and settle your breathing.', kind: 'timed', target: 40 },
    ],
  },
  {
    id: 'steady-out',
    energy: 'steady',
    space: 'out',
    title: 'Loop & Move',
    activityLabel: 'Brisk-ish walk & steps',
    rationale: 'Steady outdoor pace pairs great with music or a podcast — zero pressure.',
    baseSteps: [
      { id: 'brisk-walk', title: 'Purposeful walk', cue: 'Comfortable stride — warm up naturally.', kind: 'timed', target: 90 },
      { id: 'step-taps', title: 'Curb / stair step-ups', cue: 'Alternate feet slowly, hold a rail if helpful.', kind: 'reps', target: 10, maxTarget: 16 },
    ],
  },

  // GOOD ENERGY
  {
    id: 'good-room',
    energy: 'good',
    space: 'room',
    title: 'Dorm Mini-Spark',
    activityLabel: 'Quick strength set',
    rationale: 'Feeling good today? Stack clean, controlled reps right beside your desk.',
    baseSteps: [
      { id: 'tempo-squat', title: 'Controlled squats', cue: 'Two counts down, smooth stand up.', kind: 'reps', target: 10, maxTarget: 16 },
      { id: 'desk-push', title: 'Incline push-ups', cue: 'Use a sturdy wall or desk edge, keep core steady.', kind: 'reps', target: 8, maxTarget: 14 },
      { id: 'heel-raise', title: 'Standing calf raises', cue: 'Rise slowly on your toes, lower with control.', kind: 'reps', target: 12, maxTarget: 18 },
    ],
  },
  {
    id: 'good-home',
    energy: 'good',
    space: 'home',
    title: 'Full-Body Lift-Off',
    activityLabel: 'Home bodyweight mini-set',
    rationale: 'Good energy calls for an upbeat, beginner-friendly mini circuit with solid breaks.',
    baseSteps: [
      { id: 'home-squat', title: 'Bodyweight squats', cue: 'Chest tall, knees tracking naturally.', kind: 'reps', target: 12, maxTarget: 18 },
      { id: 'knee-push', title: 'Incline or knee push-ups', cue: 'Pick the angle that feels challenging yet clean.', kind: 'reps', target: 8, maxTarget: 14 },
      { id: 'dead-bug', title: 'Slow heel taps (core)', cue: 'Lower one heel softly while keeping your back relaxed.', kind: 'reps', target: 10, maxTarget: 16 },
    ],
  },
  {
    id: 'good-out',
    energy: 'good',
    space: 'out',
    title: 'Park / Gym Starter',
    activityLabel: 'Active outdoor circuit',
    rationale: 'Make use of open space with a light walk-and-move combo — zero weird stares.',
    baseSteps: [
      { id: 'power-walk', title: 'Warm-up brisk walk', cue: 'Easy shoulders, quick comfortable steps.', kind: 'timed', target: 75 },
      { id: 'bench-squat', title: 'Bench tap squats', cue: 'Use any park bench or step as a friendly guide.', kind: 'reps', target: 10, maxTarget: 16 },
      { id: 'bench-push', title: 'Bench incline push-ups', cue: 'Hands firmly placed, steady breathing.', kind: 'reps', target: 8, maxTarget: 14 },
    ],
  },
];

const ENERGY_ORDER: EnergyLevel[] = ['low', 'steady', 'good'];

const STEP_ALTERNATES: Record<string, { title: string; cue: string; kind: 'reps' | 'timed'; target: number }> = {
  'chair-squat': { title: 'Seated leg extensions', cue: 'Sit tall, slowly extend one leg out at a time — knee-friendly.', kind: 'reps', target: 8 },
  'bw-squat': { title: 'Glute squeezes (standing)', cue: 'Hold a wall for balance, gently squeeze and release.', kind: 'reps', target: 10 },
  'tempo-squat': { title: 'Slow heel raises', cue: 'Easy on knees — rise softly onto toes and lower slowly.', kind: 'reps', target: 10 },
  'home-squat': { title: 'Standing hip hinges', cue: 'Soft knees, push hips back gently with a flat back.', kind: 'reps', target: 8 },
  'bench-squat': { title: 'Easy marching steps', cue: 'Lightly lift knees in place at a relaxed pace.', kind: 'timed', target: 40 },
  'wall-push': { title: 'Chest opener stretch', cue: 'Clasp hands lightly behind your back and breathe.', kind: 'timed', target: 35 },
  'desk-push': { title: 'Seated arm presses', cue: 'Press palms gently upward overhead — wrist-friendly.', kind: 'reps', target: 10 },
  'knee-push': { title: 'Wall push-ups', cue: 'Higher angle feels much easier on wrists & shoulders.', kind: 'reps', target: 8 },
  'bench-push': { title: 'Shoulder roll & reach', cue: 'Loosen your upper back smoothly without floor pressure.', kind: 'reps', target: 10 },
  'cat-cow': { title: 'Seated spine wave', cue: 'Same gentle back flow, right from a chair.', kind: 'reps', target: 6 },
  'child-pose': { title: 'Standing forward soften', cue: 'Rest hands on knees or a chair back and exhale long.', kind: 'timed', target: 40 },
  'dead-bug': { title: 'Standing knee-to-palm tap', cue: 'Lift one knee lightly to tap opposite hand.', kind: 'reps', target: 8 },
};

export function getAlternateStep(step: ResolvedStep): ResolvedStep {
  const baseKey = step.id.replace(/-r\d+$/, '');
  const alt = STEP_ALTERNATES[baseKey];
  if (alt) {
    return { id: `${step.id}-alt`, title: alt.title, cue: `Gentle swap · ${alt.cue}`, kind: alt.kind, target: alt.target };
  }
  return {
    id: `${step.id}-alt`,
    title: 'Slow shoulder & breath reset',
    cue: 'Gentle swap · Roll shoulders slowly while breathing out longer than in.',
    kind: 'timed',
    target: 40,
  };
}

export function getSwapCandidates(energy: EnergyLevel, space: SpaceOption): MicroPlan[] {
  const maxIdx = ENERGY_ORDER.indexOf(energy);
  const exact = MICRO_PLANS.find((p) => p.energy === energy && p.space === space);
  // Always place the exact default plan first so swapIndex=1 immediately shows a different plan
  const others = MICRO_PLANS.filter(
    (p) => p.id !== exact?.id && ENERGY_ORDER.indexOf(p.energy) <= maxIdx,
  ).sort((a, b) => {
    const aSameSpace = a.space === space ? 0 : 1;
    const bSameSpace = b.space === space ? 0 : 1;
    if (aSameSpace !== bSameSpace) return aSameSpace - bSameSpace;
    return ENERGY_ORDER.indexOf(b.energy) - ENERGY_ORDER.indexOf(a.energy);
  });
  return exact ? [exact, ...others] : others;
}

export function resolvePlan(params: {
  energy: EnergyLevel;
  time: DurationOption;
  space: SpaceOption;
  intensityLevel: -1 | 0 | 1;
  draftingActive: boolean;
  showUpEligible: boolean;
  overridePlanId?: string;
}): ResolvedPlan {
  const { energy, time, space, intensityLevel, draftingActive, showUpEligible, overridePlanId } = params;

  const basePlan =
    (overridePlanId ? MICRO_PLANS.find((p) => p.id === overridePlanId) : undefined) ??
    MICRO_PLANS.find((p) => p.energy === energy && p.space === space) ??
    MICRO_PLANS[0];

  // Time scales number of rounds
  const rounds = time === 2 ? 1 : time === 5 ? 2 : 3;

  // Rule-based adaptation from prior session feedback (-1 softer, 0 base, +1 slight nudge)
  const scaleFactor = intensityLevel === -1 ? 0.8 : intensityLevel === 1 ? 1.2 : 1;

  const steps: ResolvedStep[] = [];
  for (let r = 1; r <= rounds; r++) {
    for (const st of basePlan.baseSteps) {
      const scaledRaw = Math.round(st.target * scaleFactor);
      const target =
        st.kind === 'reps'
          ? Math.max(4, Math.min(st.maxTarget ?? st.target + 4, scaledRaw))
          : Math.max(25, Math.min(180, Math.round(scaledRaw / 5) * 5));
      steps.push({
        id: `${st.id}-r${r}`,
        title: rounds > 1 ? `${st.title}` : st.title,
        cue: rounds > 1 ? `Round ${r}/${rounds} · ${st.cue}` : st.cue,
        kind: st.kind,
        target,
      });
    }
  }

  // Keep 2-minute sessions super compact (max 2 steps for effortless start)
  const finalSteps = time === 2 && steps.length > 2 ? steps.slice(0, 2) : steps;

  const draftRationale = draftingActive
    ? `Welcome back — Drafting is active (+50% trail push). ${basePlan.rationale}`
    : basePlan.rationale;

  const plan: ResolvedPlan = {
    id: basePlan.id,
    energy: basePlan.energy,
    space: basePlan.space,
    durationMin: time,
    rounds,
    title: basePlan.title,
    activityLabel: `${time}-min ${basePlan.activityLabel.toLowerCase()}`,
    rationale: draftRationale,
    steps: finalSteps,
    estimatedMeters: 0,
  };

  plan.estimatedMeters = estimatePlanMeters(plan, draftingActive, showUpEligible);
  return plan;
}

export const ENERGY_LABELS: Record<EnergyLevel, string> = {
  low: 'Low',
  steady: 'Steady',
  good: 'Good',
};

export const SPACE_LABELS: Record<SpaceOption, string> = {
  room: 'Desk / Room',
  home: 'Home / Floor',
  out: 'Outside / Gym',
};
