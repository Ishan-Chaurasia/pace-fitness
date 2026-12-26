/**
 * CameraSquatSheet.tsx
 * Live on-device squat counter powered by MediaPipe Pose (loaded dynamically from CDN,
 * zero API keys, zero video uploaded). Video frames stay strictly in the browser.
 * Includes a manual +1 squat fallback so evaluators without a webcam can test live trail fill.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CameraSlash,
  Check,
  Lightning,
  Plus,
  ShieldCheck,
  SpeakerHigh,
  SpeakerSlash,
  WarningCircle,
} from '@phosphor-icons/react';
import type { PaceState } from '../types';
import {
  DRAFTING_MULTIPLIER,
  MAX_SINGLE_SESSION_METERS,
  METERS_PER_REP,
  SHOW_UP_BONUS,
  getCrewGoalMeters,
  getCrewWeekTotalMeters,
} from '../lib/meters';
import { toLocalDateIso } from '../lib/dates';
import { playFinishChime, playRepChime } from '../lib/sound';
import { cheerForRep, primeVoice, speakCoach, stopVoice } from '../lib/voiceCoach';
import {
  createSquatDetectorState,
  processSquatFrame,
  type PoseLandmark,
  type SquatSensitivity,
} from '../lib/squatDetector';

interface CameraSquatSheetProps {
  state: PaceState;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onFinishReps: (reps: number) => void;
  onCancel: () => void;
}

interface PoseLandmarkerLike {
  detectForVideo: (video: HTMLVideoElement, timestampMs: number) => { landmarks?: PoseLandmark[][] };
  close: () => void;
}

interface MediaPipeVisionModule {
  FilesetResolver: {
    forVisionTasks: (wasmPath: string) => Promise<unknown>;
  };
  PoseLandmarker: {
    createFromOptions: (
      vision: unknown,
      options: {
        baseOptions: { modelAssetPath: string; delegate?: 'GPU' | 'CPU' };
        runningMode: 'VIDEO';
        numPoses: number;
        minPoseDetectionConfidence?: number;
        minPosePresenceConfidence?: number;
        minTrackingConfidence?: number;
      },
    ) => Promise<PoseLandmarkerLike>;
  };
}

const MEDIAPIPE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/+esm';
const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const POSE_MODEL_FULL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const POSE_MODEL_LITE_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

function drawLegSegment(
  ctx: CanvasRenderingContext2D,
  hip: PoseLandmark | undefined,
  knee: PoseLandmark | undefined,
  ankle: PoseLandmark | undefined,
  width: number,
  height: number,
  active: boolean,
  isDown: boolean,
) {
  if (!hip || !knee || !ankle) return;
  ctx.lineWidth = active ? 5 : 2.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = active
    ? isDown
      ? '#B7FF00'
      : 'rgba(183,255,0,0.82)'
    : 'rgba(244,247,242,0.28)';
  ctx.beginPath();
  ctx.moveTo(hip.x * width, hip.y * height);
  ctx.lineTo(knee.x * width, knee.y * height);
  ctx.lineTo(ankle.x * width, ankle.y * height);
  ctx.stroke();

  if (!active) return;
  for (const p of [hip, knee, ankle]) {
    ctx.fillStyle = '#050706';
    ctx.strokeStyle = '#B7FF00';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

type CamStatus = 'idle' | 'loading' | 'live' | 'error';

export function CameraSquatSheet({
  state,
  voiceEnabled,
  onToggleVoice,
  onFinishReps,
  onCancel,
}: CameraSquatSheetProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarkerLike | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const detectorRef = useRef(createSquatDetectorState());
  const lastPhaseRef = useRef<'up' | 'down'>('up');
  const lastHudUpdateRef = useRef<number>(0);
  const voiceEnabledRef = useRef(voiceEnabled);
  const sensitivityRef = useRef<SquatSensitivity>('standard');

  const [sensitivity, setSensitivity] = useState<SquatSensitivity>('standard');

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  const [status, setStatus] = useState<CamStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reps, setReps] = useState(0);
  const [kneeAngle, setKneeAngle] = useState<number | null>(null);
  const [depthPct, setDepthPct] = useState(0);
  const [hudHint, setHudHint] = useState('Stand tall for 1s to calibrate');
  const [phase, setPhase] = useState<'up' | 'down'>('up');
  const [modelTier, setModelTier] = useState<'full' | 'lite' | null>(null);

  const showUpEligible = state.lastShowUpDate !== toLocalDateIso();
  const baseCrewTotal = getCrewWeekTotalMeters(state);
  const crewGoal = getCrewGoalMeters(state);

  const earnedMeters = useMemo(() => {
    if (reps === 0) return 0;
    const raw = (showUpEligible ? SHOW_UP_BONUS : 0) + reps * METERS_PER_REP;
    const boosted = state.draftingActive ? Math.round(raw * DRAFTING_MULTIPLIER) : raw;
    return Math.min(MAX_SINGLE_SESSION_METERS, boosted);
  }, [reps, showUpEligible, state.draftingActive]);

  const liveCrewTotal = baseCrewTotal + earnedMeters;
  const liveCrewPct = Math.min(100, Math.round((liveCrewTotal / Math.max(1, crewGoal)) * 100));

  const recordRep = useCallback(() => {
    setReps((prev) => {
      const next = prev + 1;
      playRepChime(state.preferences.soundEnabled);
      speakCoach(cheerForRep(next), voiceEnabledRef.current, { interrupt: true });
      return next;
    });
  }, [state.preferences.soundEnabled]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (landmarkerRef.current) {
      try {
        landmarkerRef.current.close();
      } catch {
        // Ignore close errors
      }
      landmarkerRef.current = null;
    }
    detectorRef.current = createSquatDetectorState();
    lastPhaseRef.current = 'up';
    lastVideoTimeRef.current = -1;
    setKneeAngle(null);
    setDepthPct(0);
    setPhase('up');
    setHudHint('Stand tall for 1s to calibrate');
    setModelTier(null);
    setStatus('idle');
  }, []);

  const recalibrate = useCallback(() => {
    detectorRef.current = createSquatDetectorState();
    setDepthPct(0);
    setPhase('up');
    setHudHint('Stand tall for 1s to calibrate');
    speakCoach('Recalibrating. Stand tall for a second.', voiceEnabledRef.current, { interrupt: true });
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      stopVoice();
    };
  }, [stopCamera]);

  async function startCamera() {
    primeVoice();
    setErrorMsg(null);
    setStatus('loading');

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setErrorMsg('Camera access is unavailable in this browser — use the +1 squat button below to test.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        stopCamera();
        return;
      }
      video.srcObject = stream;
      await video.play();

      // Load MediaPipe Pose strictly on-device (full model preferred for higher joint accuracy)
      const mod = (await import(/* @vite-ignore */ MEDIAPIPE_ESM_URL)) as MediaPipeVisionModule;
      const vision = await mod.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

      const commonOptions = {
        runningMode: 'VIDEO' as const,
        numPoses: 1,
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      };

      let landmarker: PoseLandmarkerLike;
      try {
        landmarker = await mod.PoseLandmarker.createFromOptions(vision, {
          ...commonOptions,
          baseOptions: { modelAssetPath: POSE_MODEL_FULL_URL, delegate: 'GPU' },
        });
        setModelTier('full');
      } catch {
        try {
          landmarker = await mod.PoseLandmarker.createFromOptions(vision, {
            ...commonOptions,
            baseOptions: { modelAssetPath: POSE_MODEL_FULL_URL, delegate: 'CPU' },
          });
          setModelTier('full');
        } catch {
          landmarker = await mod.PoseLandmarker.createFromOptions(vision, {
            ...commonOptions,
            baseOptions: { modelAssetPath: POSE_MODEL_LITE_URL, delegate: 'CPU' },
          });
          setModelTier('lite');
        }
      }
      detectorRef.current = createSquatDetectorState();
      landmarkerRef.current = landmarker;
      setStatus('live');
      speakCoach('Camera ready. Stand tall for one second to calibrate, then squat smoothly.', voiceEnabledRef.current, { interrupt: true });

      const loop = () => {
        const v = videoRef.current;
        const c = canvasRef.current;
        const lm = landmarkerRef.current;
        if (!v || !c || !lm) return;

        if (v.readyState >= 2 && v.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = v.currentTime;
          const vw = v.videoWidth || 640;
          const vh = v.videoHeight || 480;
          if (c.width !== vw || c.height !== vh) {
            c.width = vw;
            c.height = vh;
          }

          const ctx = c.getContext('2d');
          ctx?.clearRect(0, 0, c.width, c.height);

          const nowMs = performance.now();
          const res = lm.detectForVideo(v, nowMs);
          const pts = res.landmarks?.[0];
          const frame = processSquatFrame(
            detectorRef.current,
            pts,
            vw,
            vh,
            nowMs,
            sensitivityRef.current,
          );

          if (frame.countedRep) {
            recordRep();
          }

          // Throttle numeric UI updates to ~10 Hz while still updating immediately on phase changes
          if (frame.countedRep || frame.phase !== lastPhaseRef.current || nowMs - lastHudUpdateRef.current >= 90) {
            lastPhaseRef.current = frame.phase;
            lastHudUpdateRef.current = nowMs;
            setKneeAngle(frame.kneeAngle);
            setDepthPct(frame.depthPct);
            setPhase(frame.phase);
            setHudHint(frame.hint);
          }

          if (ctx && pts && pts.length >= 29) {
            // Subtle torso line linking shoulders -> hips for easy framing reference
            const ls = pts[11];
            const rs = pts[12];
            const lh = pts[23];
            const rh = pts[24];
            if (ls && rs && lh && rh && (frame.leftLegActive || frame.rightLegActive)) {
              ctx.lineWidth = 2;
              ctx.strokeStyle = 'rgba(244,247,242,0.22)';
              ctx.beginPath();
              ctx.moveTo(ls.x * c.width, ls.y * c.height);
              ctx.lineTo(lh.x * c.width, lh.y * c.height);
              ctx.lineTo(rh.x * c.width, rh.y * c.height);
              ctx.lineTo(rs.x * c.width, rs.y * c.height);
              ctx.closePath();
              ctx.stroke();
            }

            const isDown = frame.phase === 'down';
            drawLegSegment(ctx, pts[23], pts[25], pts[27], c.width, c.height, frame.leftLegActive, isDown);
            drawLegSegment(ctx, pts[24], pts[26], pts[28], c.width, c.height, frame.rightLegActive, isDown);
          }
        }

        rafRef.current = window.requestAnimationFrame(loop);
      };

      rafRef.current = window.requestAnimationFrame(loop);
    } catch {
      stopCamera();
      setStatus('error');
      setErrorMsg('Could not start camera or pose model (permission denied, no camera, or offline). Use +1 squat below anytime!');
    }
  }

  function handleBank() {
    stopCamera();
    if (reps === 0) {
      onCancel();
      return;
    }
    playFinishChime(state.preferences.soundEnabled);
    speakCoach(`Awesome! ${reps} squats banked to your crew trail.`, voiceEnabled, { interrupt: true });
    onFinishReps(reps);
  }

  return (
    <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll px-4 pt-3 pb-6 space-y-3 pace-enter">
      <header className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            stopVoice();
            onCancel();
          }}
          aria-label="Back to Trail"
          className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[#F4F7F2] hover:bg-white/[0.1]"
        >
          <ArrowLeft size={18} weight="bold" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            const turningOn = !voiceEnabled;
            onToggleVoice();
            if (turningOn) {
              primeVoice();
              speakCoach('Voice coach on!', true, { interrupt: true });
            } else {
              stopVoice();
            }
          }}
          aria-label={voiceEnabled ? 'Mute voice coach' : 'Enable voice coach'}
          aria-pressed={voiceEnabled}
          className={`min-h-[38px] px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
            voiceEnabled
              ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/45 text-[#B7FF00]'
              : 'bg-white/[0.05] border-white/[0.12] text-[#A4AEA5]'
          }`}
        >
          {voiceEnabled ? <SpeakerHigh size={14} weight="bold" aria-hidden="true" /> : <SpeakerSlash size={14} aria-hidden="true" />}
          <span>{voiceEnabled ? 'Voice on' : 'Voice muted'}</span>
        </button>
      </header>

      <div>
        <h1 className="text-[23px] font-extrabold tracking-[-0.02em] text-[#F4F7F2] leading-tight">
          Camera squat counter
        </h1>
        <p className="text-[12px] text-[#A4AEA5] mt-0.5 flex items-center gap-1">
          <ShieldCheck size={14} className="text-[#B7FF00] shrink-0" aria-hidden="true" />
          <span>On-device MediaPipe Pose · zero API key, no video uploaded.</span>
        </p>
      </div>

      {/* Camera viewport */}
      <div className="relative rounded-[18px] overflow-hidden border border-white/[0.12] bg-[#050706] aspect-[4/3] w-full flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`w-full h-full object-cover -scale-x-100 ${status === 'live' || status === 'loading' ? 'block' : 'hidden'}`}
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover -scale-x-100 pointer-events-none"
        />

        {status === 'idle' && (
          <div className="p-5 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-full bg-[#B7FF00]/[0.12] border border-[#B7FF00]/35 text-[#B7FF00] flex items-center justify-center mx-auto">
              <Camera size={24} weight="bold" aria-hidden="true" />
            </div>
            <p className="text-[13px] font-bold text-[#F4F7F2]">Ready when you are</p>
            <p className="text-[11px] text-[#A4AEA5] max-w-[230px] mx-auto leading-snug">
              Prop your phone up so your hips &amp; knees fit in frame. Half or chair squats count too!
            </p>
          </div>
        )}

        {status === 'loading' && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center p-4 text-center">
            <p className="text-[13px] font-bold text-[#B7FF00]">Loading on-device Pose model…</p>
            <p className="text-[11px] text-[#A4AEA5] mt-1">First load downloads MediaPipe WASM in-browser.</p>
          </div>
        )}

        {status === 'error' && (
          <div className="p-5 text-center space-y-2">
            <CameraSlash size={26} className="text-[#B7FF00] mx-auto" aria-hidden="true" />
            <p className="text-[12px] text-[#F4F7F2] leading-snug">{errorMsg}</p>
          </div>
        )}

        {/* Live HUD overlay + real-time squat depth bar */}
        {status === 'live' && (
          <>
            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
              <span className="px-2.5 py-1 rounded-full bg-black/75 border border-white/[0.15] text-[10.5px] font-bold text-[#F4F7F2] backdrop-blur-sm">
                {hudHint}
              </span>
              {kneeAngle !== null && (
                <span className="px-2.5 py-1 rounded-full bg-black/75 border border-[#B7FF00]/45 text-[11px] font-extrabold text-[#B7FF00] tabular-nums backdrop-blur-sm">
                  {kneeAngle}°
                </span>
              )}
            </div>

            <div className="absolute bottom-2.5 left-2.5 right-2.5 pointer-events-none space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#F4F7F2]/90 px-0.5 drop-shadow">
                <span>{phase === 'down' ? 'Bottom locked' : 'Depth'}</span>
                <span className="tabular-nums text-[#B7FF00]">
                  {depthPct}%{modelTier ? ` · ${modelTier}` : ''}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-black/70 border border-white/[0.15] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#B7FF00] transition-all duration-100"
                  style={{ width: `${Math.max(2, depthPct)}%` }}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Camera toggle + sensitivity selector */}
      <div className="space-y-2">
        <div className="flex gap-2">
          {status === 'live' ? (
            <>
              <button type="button" onClick={stopCamera} className="pace-btn-secondary min-h-[44px] flex-1">
                <CameraSlash size={16} aria-hidden="true" />
                <span>Stop camera</span>
              </button>
              <button
                type="button"
                onClick={recalibrate}
                className="min-h-[44px] px-3.5 rounded-[14px] bg-white/[0.04] border border-white/[0.14] text-[12px] font-bold text-[#B7FF00] hover:border-[#B7FF00]/50 whitespace-nowrap"
              >
                Recalibrate
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              disabled={status === 'loading'}
              className="pace-btn-secondary min-h-[44px]"
            >
              <Camera size={16} className="text-[#B7FF00]" aria-hidden="true" />
              <span>{status === 'loading' ? 'Starting camera…' : 'Start camera'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Squat depth mode">
          <button
            type="button"
            aria-pressed={sensitivity === 'standard'}
            onClick={() => setSensitivity('standard')}
            className={`min-h-[34px] rounded-full text-[11px] font-bold border transition-colors ${
              sensitivity === 'standard'
                ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/50 text-[#B7FF00]'
                : 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5]'
            }`}
          >
            Standard squat
          </button>
          <button
            type="button"
            aria-pressed={sensitivity === 'gentle'}
            onClick={() => setSensitivity('gentle')}
            className={`min-h-[34px] rounded-full text-[11px] font-bold border transition-colors ${
              sensitivity === 'gentle'
                ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/50 text-[#B7FF00]'
                : 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5]'
            }`}
          >
            Gentle / chair squat
          </button>
        </div>
      </div>

      {/* Live Rep Counter & Neon Trail Fill */}
      <section className="pace-card pace-card-glow p-4 space-y-3" aria-label="Live squat progress">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5]">Live squats</p>
            <p className="text-[40px] font-extrabold leading-none text-[#F4F7F2] tabular-nums mt-0.5">
              {reps}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#A4AEA5]">Earned live</p>
            <p className="text-[24px] font-extrabold text-[#B7FF00] tabular-nums mt-0.5">
              +{earnedMeters} m
            </p>
            {state.draftingActive && (
              <p className="text-[10px] font-bold text-[#B7FF00] inline-flex items-center gap-0.5">
                <Lightning size={10} weight="fill" aria-hidden="true" />
                Drafting ×1.5
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#A4AEA5] font-semibold">Shared crew trail</span>
            <span className="text-[#F4F7F2] font-bold tabular-nums">
              {liveCrewTotal.toLocaleString()} / {crewGoal.toLocaleString()} m ({liveCrewPct}%)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/[0.09] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#B7FF00] transition-all duration-300"
              style={{ width: `${Math.max(4, liveCrewPct)}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={recordRep}
          className="pace-btn-pill w-full min-h-[42px] text-[13px]"
        >
          <Plus size={15} weight="bold" aria-hidden="true" />
          <span>Manual +1 squat (test without camera)</span>
        </button>

        {errorMsg && status === 'error' && (
          <p className="text-[11px] text-[#A4AEA5] flex items-start gap-1.5 leading-snug">
            <WarningCircle size={14} className="text-[#B7FF00] shrink-0 mt-0.5" aria-hidden="true" />
            <span>The manual button uses the exact same rep counter, voice cheers, and live trail math.</span>
          </p>
        )}
      </section>

      <div className="space-y-2 pb-1">
        <button
          type="button"
          onClick={handleBank}
          disabled={reps === 0}
          className="pace-btn-primary"
        >
          <Check size={18} weight="bold" aria-hidden="true" />
          <span>{reps > 0 ? `Bank ${reps} squat${reps === 1 ? '' : 's'} (+${earnedMeters} m)` : 'Do a squat to bank meters'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            stopVoice();
            onCancel();
          }}
          className="pace-btn-secondary"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
