import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from '@phosphor-icons/react';
import type { TrailCheckpoint } from '../types';
import { TRAIL_CHECKPOINTS, getCheckpointTarget } from '../lib/meters';

interface NeonTrailSvgProps {
  totalMeters: number;
  goalMeters: number;
  compact?: boolean;
  selectedCheckpointId?: string | null;
  onSelectCheckpoint?: (cp: TrailCheckpoint, target: number, unlocked: boolean) => void;
}

// Smooth winding upward expedition path inside 340 x 186 SVG coordinate space
const TRAIL_PATH_D =
  'M 28 156 C 88 156, 94 114, 162 114 C 232 114, 240 68, 174 62 C 110 56, 130 24, 308 26';

export function NeonTrailSvg({
  totalMeters,
  goalMeters,
  compact = false,
  selectedCheckpointId = null,
  onSelectCheckpoint,
}: NeonTrailSvgProps) {
  const pathRef = useRef<SVGPathElement | null>(null);
  const [pathLength, setPathLength] = useState(520);
  const [points, setPoints] = useState<Array<{ x: number; y: number }>>(() =>
    TRAIL_CHECKPOINTS.map((_, idx) => ({
      x: 28 + idx * 70,
      y: 156 - idx * 32,
    })),
  );
  const [marker, setMarker] = useState<{ x: number; y: number }>({ x: 162, y: 114 });

  const progress = useMemo(
    () => Math.max(0, Math.min(1, totalMeters / Math.max(1, goalMeters))),
    [totalMeters, goalMeters],
  );

  useEffect(() => {
    const el = pathRef.current;
    if (!el) return;
    const len = el.getTotalLength();
    setPathLength(len);
    const cpPts = TRAIL_CHECKPOINTS.map((cp) => {
      const p = el.getPointAtLength(cp.fraction * len);
      return { x: p.x, y: p.y };
    });
    setPoints(cpPts);
    const cur = el.getPointAtLength(progress * len);
    setMarker({ x: cur.x, y: cur.y });
  }, [progress]);

  const dashOffset = pathLength * (1 - progress);
  const activeCheckpoint = useMemo(() => {
    let cur = TRAIL_CHECKPOINTS[0];
    for (const cp of TRAIL_CHECKPOINTS) {
      if (totalMeters >= getCheckpointTarget(cp, goalMeters)) {
        cur = cp;
      }
    }
    return cur;
  }, [totalMeters, goalMeters]);

  return (
    <div className="w-full select-none">
      <svg
        viewBox="0 0 340 184"
        className={`w-full ${compact ? 'h-[120px]' : 'h-[122px]'} block`}
        role="img"
        aria-label={`Shared crew trail at ${totalMeters.toLocaleString()} of ${goalMeters.toLocaleString()} meters`}
      >
        <defs>
          <filter id="paceNeonGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="paceTrailGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6BAA00" />
            <stop offset="100%" stopColor="#B7FF00" />
          </linearGradient>
        </defs>

        {/* Subtle contour background lines */}
        <path
          d="M 10 144 Q 160 120 330 148"
          fill="none"
          stroke="rgba(255,255,255,0.035)"
          strokeWidth="1"
        />
        <path
          d="M 10 86 Q 170 68 330 92"
          fill="none"
          stroke="rgba(255,255,255,0.035)"
          strokeWidth="1"
        />

        {/* Base uncompleted track */}
        <path
          ref={pathRef}
          d={TRAIL_PATH_D}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="1 10"
        />

        {/* Soft glow under active path */}
        <path
          d={TRAIL_PATH_D}
          fill="none"
          stroke="#B7FF00"
          strokeOpacity="0.24"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={pathLength}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Main crisp neon lime progress line */}
        <path
          d={TRAIL_PATH_D}
          fill="none"
          stroke="url(#paceTrailGrad)"
          strokeWidth="5"
          strokeLinecap="round"
          filter="url(#paceNeonGlow)"
          strokeDasharray={pathLength}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Checkpoints */}
        {TRAIL_CHECKPOINTS.map((cp, idx) => {
          const pt = points[idx];
          if (!pt) return null;
          const target = getCheckpointTarget(cp, goalMeters);
          const unlocked = totalMeters >= target;
          const isSummit = cp.fraction === 1;
          const isSelected = selectedCheckpointId === cp.id;
          const labelX = idx === 2 ? pt.x + 8 : pt.x;
          const labelY = idx === 2 ? pt.y + 28 : idx === 3 ? pt.y - 16 : pt.y + 21;
          const labelAnchor = idx === 0 ? 'start' : idx === 2 ? 'start' : isSummit ? 'end' : 'middle';

          return (
            <g
              key={cp.id}
              onClick={() => onSelectCheckpoint?.(cp, target, unlocked)}
              style={{ cursor: onSelectCheckpoint ? 'pointer' : 'default' }}
            >
              {/* Invisible generous hit target for easy tapping */}
              <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
              {isSelected && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="13"
                  fill="rgba(183,255,0,0.18)"
                  stroke="#B7FF00"
                  strokeWidth="2"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSummit ? 8 : isSelected ? 7.5 : 6}
                fill={unlocked || isSelected ? '#B7FF00' : '#0E1410'}
                stroke={isSelected ? '#F4F7F2' : unlocked ? '#101800' : 'rgba(255,255,255,0.34)'}
                strokeWidth={isSelected ? '2.5' : '2'}
              />
              {!compact && (
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={labelAnchor}
                  fill={isSelected ? '#B7FF00' : unlocked ? '#F4F7F2' : '#A4AEA5'}
                  fontSize={isSelected ? '11' : '10'}
                  fontWeight={isSelected || unlocked ? '700' : '500'}
                  fontFamily="Manrope, sans-serif"
                >
                  {cp.name}
                </text>
              )}
            </g>
          );
        })}

        {/* Pulsing current crew pin */}
        <g
          transform={`translate(${marker.x}, ${marker.y})`}
          style={{ transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        >
          <circle
            r="14"
            fill="#B7FF00"
            className="pace-marker-pulse"
          />
          <circle r="10" fill="#050706" stroke="#B7FF00" strokeWidth="2.5" />
          <circle r="4" fill="#B7FF00" />
        </g>
      </svg>

      {/* Single-row checkpoint pills — all 5 always fit cleanly with zero orphan wrap */}
      {!compact && onSelectCheckpoint && (
        <div className="mt-1.5 grid grid-cols-5 gap-1">
          {TRAIL_CHECKPOINTS.map((cp) => {
            const target = getCheckpointTarget(cp, goalMeters);
            const unlocked = totalMeters >= target;
            const isCurrent = activeCheckpoint.id === cp.id;
            const isSelected = selectedCheckpointId === cp.id;
            const shortLabel = cp.name.split(' ').slice(-1)[0];
            return (
              <button
                key={cp.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectCheckpoint(cp, target, unlocked)}
                title={`${cp.name} (${target} m)`}
                className={`min-h-[32px] px-1 rounded-full text-[10.5px] font-bold inline-flex items-center justify-center gap-0.5 border transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                    : isCurrent
                      ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/50 text-[#B7FF00]'
                      : unlocked
                        ? 'bg-white/[0.04] border-white/[0.12] text-[#F4F7F2]'
                        : 'bg-transparent border-white/[0.08] text-[#A4AEA5] hover:text-[#F4F7F2]'
                }`}
              >
                {unlocked && <Check size={9} weight="bold" className="shrink-0" aria-hidden="true" />}
                <span>{cp.id === 'base' ? 'Base' : shortLabel === 'Camp' ? 'Summit' : shortLabel}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
