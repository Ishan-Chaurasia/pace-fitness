import { useState } from 'react';
import { Check, Copy, DownloadSimple } from '@phosphor-icons/react';
import {
  formatStickerCopyText,
  renderStickerPngDataUrl,
  triggerPngDownload,
  type StickerData,
} from '../lib/stickerCanvas';

interface ProofStickerProps {
  data: StickerData;
  onNotify: (msg: string) => void;
}

export function ProofSticker({ data, onNotify }: ProofStickerProps) {
  const [copied, setCopied] = useState(false);
  const pct = Math.min(100, Math.round((data.crewTotal / Math.max(1, data.crewGoal)) * 100));

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatStickerCopyText(data));
      setCopied(true);
      onNotify('Sticker text copied — ready to share!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not copy text in this browser.');
    }
  }

  function handleDownload() {
    const url = renderStickerPngDataUrl(data);
    if (!url) {
      onNotify('Sticker download unavailable here.');
      return;
    }
    triggerPngDownload(url, `pace-${data.dateLabel.toLowerCase().replace(/\s+/g, '-')}.png`);
    onNotify('Proof Sticker PNG saved!');
  }

  return (
    <div className="space-y-3">
      {/* Live styled preview card */}
      <div className="pace-card pace-card-glow p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[12px] font-extrabold tracking-[0.12em] text-[#B7FF00]">PACE</span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A4AEA5]">
            {data.dateLabel}
          </span>
        </div>

        <div className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#B7FF00]/[0.12] text-[#B7FF00] text-[11px] font-bold uppercase tracking-[0.05em] mb-2">
          {data.draftingApplied ? 'Drafting +50% boost' : 'Showed up today'}
        </div>

        <div className="text-[44px] font-extrabold leading-none tracking-[-0.03em] text-[#F4F7F2] tabular-nums">
          +{data.metersAdded} m
        </div>
        <p className="text-[13px] font-medium text-[#A4AEA5] mt-1">{data.activityLabel}</p>

        <div className="mt-4 pt-3 border-t border-white/[0.09] flex items-center justify-between text-[12px]">
          <span className="text-[#A4AEA5]">Mood</span>
          <span className="font-bold text-[#F4F7F2]">{data.mood}</span>
        </div>

        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="text-[#A4AEA5] font-semibold uppercase tracking-[0.05em]">
              Crew trail
            </span>
            <span className="text-[#F4F7F2] font-bold tabular-nums">
              {data.crewTotal.toLocaleString()} / {data.crewGoal.toLocaleString()} m
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/[0.09] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#B7FF00] transition-all duration-500"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
          <p className="text-[11px] text-[#A4AEA5] mt-1.5">{data.nextLabel}</p>
        </div>

        <p className="text-[11px] text-[#A4AEA5] mt-3 pt-2.5 border-t border-white/[0.08] flex items-center justify-between">
          <span className="font-semibold text-[#F4F7F2]">Every rep moves you forward.</span>
          <span>Zero-Flex</span>
        </p>
      </div>

      {/* Share actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={handleCopy} className="pace-btn-secondary">
          {copied ? <Check size={16} weight="bold" aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          <span>{copied ? 'Copied' : 'Copy text'}</span>
        </button>
        <button type="button" onClick={handleDownload} className="pace-btn-secondary">
          <DownloadSimple size={16} aria-hidden="true" />
          <span>Save PNG</span>
        </button>
      </div>
    </div>
  );
}
