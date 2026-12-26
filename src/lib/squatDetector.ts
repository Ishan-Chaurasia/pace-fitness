/**
 * squatDetector.ts
 * Pure, framework-free squat detection state machine for on-device MediaPipe Pose.
 *
 * Fixes the common pitfalls of naive 2D webcam squat counters:
 *  1. Corrects knee angles for video aspect ratio (width/height).
 *  2. Uses BOTH legs when visible (averages left & right) with visibility & in-frame checks.
 *  3. Smooths noisy frames with an Exponential Moving Average (EMA).
 *  4. Tracks a live standing hip baseline so FRONT-FACING squats count even when
 *     2D knee angles foreshorten toward the camera.
 *  5. Requires consecutive confirmation frames + minimum rep timing to stop ghost reps.
 */

export interface PoseLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export type SquatSensitivity = 'standard' | 'gentle';
export type SquatPhase = 'up' | 'down';

export interface SquatThresholds {
  downAngle: number;
  upAngle: number;
  /** Normalized hip drop (fraction of leg length) for front-facing detection */
  downHipDrop: number;
  upHipDrop: number;
  confirmFrames: number;
  minRepMs: number;
  minDownHoldMs: number;
  minVisibility: number;
}

export const SQUAT_PRESETS: Record<SquatSensitivity, SquatThresholds> = {
  standard: {
    downAngle: 122,
    upAngle: 156,
    downHipDrop: 0.16,
    upHipDrop: 0.06,
    confirmFrames: 2,
    minRepMs: 650,
    minDownHoldMs: 100,
    minVisibility: 0.5,
  },
  gentle: {
    // Comfortable for half-squats, beginners & chair squats
    downAngle: 138,
    upAngle: 158,
    downHipDrop: 0.11,
    upHipDrop: 0.045,
    confirmFrames: 2,
    minRepMs: 600,
    minDownHoldMs: 80,
    minVisibility: 0.45,
  },
};

export interface SquatDetectorState {
  phase: SquatPhase;
  emaAngle: number | null;
  emaDrop: number | null;
  standHipY: number | null;
  standLegLen: number | null;
  downFrames: number;
  upFrames: number;
  enteredDownMs: number;
  lastRepMs: number;
  stillFrames: number;
  calibrated: boolean;
}

export interface SquatFrameResult {
  visible: boolean;
  /** Human-friendly hint for the camera HUD */
  hint: string;
  kneeAngle: number | null;
  /** 0..1 progress toward bottom squat position */
  depthPct: number;
  phase: SquatPhase;
  countedRep: boolean;
  leftLegActive: boolean;
  rightLegActive: boolean;
}

export function createSquatDetectorState(): SquatDetectorState {
  return {
    phase: 'up',
    emaAngle: null,
    emaDrop: null,
    standHipY: null,
    standLegLen: null,
    downFrames: 0,
    upFrames: 0,
    enteredDownMs: 0,
    lastRepMs: 0,
    stillFrames: 0,
    calibrated: false,
  };
}

function inFrame(p: PoseLandmark | undefined): p is PoseLandmark {
  if (!p) return false;
  return p.x >= 0.02 && p.x <= 0.98 && p.y >= 0.02 && p.y <= 0.98;
}

/**
 * Aspect-ratio-corrected 2D joint angle in degrees (at vertex `b`).
 * Multiplying by videoWidth / videoHeight prevents wide frames from distorting angles.
 */
export function computeCorrectedAngleDeg(
  a: PoseLandmark,
  b: PoseLandmark,
  c: PoseLandmark,
  videoWidth: number,
  videoHeight: number,
): number {
  const aspectX = videoWidth / Math.max(1, videoHeight);
  const abX = (a.x - b.x) * aspectX;
  const abY = a.y - b.y;
  const cbX = (c.x - b.x) * aspectX;
  const cbY = c.y - b.y;
  const dot = abX * cbX + abY * cbY;
  const magAB = Math.hypot(abX, abY);
  const magCB = Math.hypot(cbX, cbY);
  if (magAB < 1e-5 || magCB < 1e-5) return 180;
  const cos = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function processSquatFrame(
  detector: SquatDetectorState,
  landmarks: PoseLandmark[] | undefined,
  videoWidth: number,
  videoHeight: number,
  nowMs: number,
  sensitivity: SquatSensitivity = 'standard',
): SquatFrameResult {
  const cfg = SQUAT_PRESETS[sensitivity];

  if (!landmarks || landmarks.length < 29) {
    detector.downFrames = 0;
    detector.upFrames = 0;
    return {
      visible: false,
      hint: 'Step back so hips & knees show',
      kneeAngle: detector.emaAngle !== null ? Math.round(detector.emaAngle) : null,
      depthPct: 0,
      phase: detector.phase,
      countedRep: false,
      leftLegActive: false,
      rightLegActive: false,
    };
  }

  const lHip = landmarks[23];
  const lKnee = landmarks[25];
  const lAnkle = landmarks[27];
  const rHip = landmarks[24];
  const rKnee = landmarks[26];
  const rAnkle = landmarks[28];

  const lVis = Math.min(lHip?.visibility ?? 0, lKnee?.visibility ?? 0, lAnkle?.visibility ?? 0);
  const rVis = Math.min(rHip?.visibility ?? 0, rKnee?.visibility ?? 0, rAnkle?.visibility ?? 0);

  const leftOk = lVis >= cfg.minVisibility && inFrame(lHip) && inFrame(lKnee) && inFrame(lAnkle);
  const rightOk = rVis >= cfg.minVisibility && inFrame(rHip) && inFrame(rKnee) && inFrame(rAnkle);

  if (!leftOk && !rightOk) {
    detector.downFrames = 0;
    detector.upFrames = 0;
    return {
      visible: false,
      hint: 'Show hips, knees & ankles in frame',
      kneeAngle: detector.emaAngle !== null ? Math.round(detector.emaAngle) : null,
      depthPct: 0,
      phase: detector.phase,
      countedRep: false,
      leftLegActive: false,
      rightLegActive: false,
    };
  }

  // Average both visible legs for stability; fall back to the clearer leg for side views
  let rawAngle: number;
  let hipY: number;
  let ankleY: number;
  if (leftOk && rightOk) {
    const lAng = computeCorrectedAngleDeg(lHip, lKnee, lAnkle, videoWidth, videoHeight);
    const rAng = computeCorrectedAngleDeg(rHip, rKnee, rAnkle, videoWidth, videoHeight);
    rawAngle = (lAng + rAng) / 2;
    hipY = (lHip.y + rHip.y) / 2;
    ankleY = (lAnkle.y + rAnkle.y) / 2;
  } else if (leftOk) {
    rawAngle = computeCorrectedAngleDeg(lHip, lKnee, lAnkle, videoWidth, videoHeight);
    hipY = lHip.y;
    ankleY = lAnkle.y;
  } else {
    rawAngle = computeCorrectedAngleDeg(rHip, rKnee, rAnkle, videoWidth, videoHeight);
    hipY = rHip.y;
    ankleY = rAnkle.y;
  }

  // Exponential moving average to eliminate single-frame landmark jitter
  const alpha = 0.42;
  detector.emaAngle =
    detector.emaAngle === null ? rawAngle : detector.emaAngle * (1 - alpha) + rawAngle * alpha;

  const legLen = Math.max(0.12, ankleY - hipY);

  // Auto-calibrate standing baseline (works for any height/camera distance)
  if (detector.standHipY === null || detector.standLegLen === null) {
    detector.standHipY = hipY;
    detector.standLegLen = legLen;
  }

  const rawDrop = (hipY - detector.standHipY) / Math.max(0.12, detector.standLegLen);
  detector.emaDrop =
    detector.emaDrop === null ? rawDrop : detector.emaDrop * (1 - alpha) + rawDrop * alpha;

  // Gently adapt baseline only while standing upright & steady
  if (detector.phase === 'up' && detector.emaAngle >= cfg.upAngle - 4) {
    detector.stillFrames += 1;
    if (detector.stillFrames >= 8) {
      detector.calibrated = true;
    }
    // If hips drift higher (user stepped back or stood straighter), snap baseline upward faster
    if (hipY < detector.standHipY) {
      detector.standHipY = detector.standHipY * 0.78 + hipY * 0.22;
      detector.standLegLen = detector.standLegLen * 0.8 + legLen * 0.2;
    } else if (detector.emaDrop < cfg.upHipDrop) {
      detector.standHipY = detector.standHipY * 0.96 + hipY * 0.04;
      detector.standLegLen = detector.standLegLen * 0.96 + legLen * 0.04;
    }
  } else {
    detector.stillFrames = 0;
  }

  // Compute dual-signal squat depth (0 = standing, 1 = bottom threshold reached)
  const angleDepth = clamp01((cfg.upAngle - detector.emaAngle) / Math.max(1, cfg.upAngle - cfg.downAngle));
  const dropDepth = clamp01(detector.emaDrop / Math.max(0.05, cfg.downHipDrop));
  const depthPct = Math.round(Math.max(angleDepth, detector.calibrated ? dropDepth : 0) * 100);

  // Decide down / up using BOTH knee angle (side view) and hip drop (front view rescue)
  const isAngleDown = detector.emaAngle <= cfg.downAngle;
  const isDropDown = detector.calibrated && detector.emaDrop >= cfg.downHipDrop;
  const isDownSignal = isAngleDown || isDropDown;

  const isAngleUp = detector.emaAngle >= cfg.upAngle;
  const isDropUp = !detector.calibrated || detector.emaDrop <= cfg.upHipDrop;
  const isUpSignal = isAngleUp && isDropUp;

  let countedRep = false;

  if (detector.phase === 'up') {
    detector.upFrames = 0;
    if (isDownSignal) {
      detector.downFrames += 1;
      if (detector.downFrames >= cfg.confirmFrames) {
        detector.phase = 'down';
        detector.downFrames = 0;
        detector.enteredDownMs = nowMs;
      }
    } else {
      detector.downFrames = 0;
    }
  } else {
    detector.downFrames = 0;
    const heldLongEnough = nowMs - detector.enteredDownMs >= cfg.minDownHoldMs;
    if (isUpSignal && heldLongEnough) {
      detector.upFrames += 1;
      if (detector.upFrames >= cfg.confirmFrames) {
        detector.phase = 'up';
        detector.upFrames = 0;
        if (nowMs - detector.lastRepMs >= cfg.minRepMs) {
          detector.lastRepMs = nowMs;
          countedRep = true;
        }
      }
    } else {
      detector.upFrames = 0;
    }
  }

  let hint: string;
  if (!detector.calibrated) {
    hint = 'Stand tall for 1s to calibrate';
  } else if (detector.phase === 'down') {
    hint = 'Bottom locked — stand up!';
  } else if (depthPct >= 50) {
    hint = 'Almost there — drop a bit lower';
  } else {
    hint = 'Ready — squat smoothly';
  }

  return {
    visible: true,
    hint,
    kneeAngle: Math.round(detector.emaAngle),
    depthPct,
    phase: detector.phase,
    countedRep,
    leftLegActive: leftOk,
    rightLegActive: rightOk,
  };
}
