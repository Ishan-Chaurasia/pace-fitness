import type { MoodTag } from '../types';

export interface StickerData {
  activityLabel: string;
  mood: MoodTag;
  metersAdded: number;
  draftingApplied: boolean;
  crewTotal: number;
  crewGoal: number;
  nextLabel: string;
  dateLabel: string;
}

export function formatStickerCopyText(data: StickerData): string {
  const pct = Math.min(100, Math.round((data.crewTotal / Math.max(1, data.crewGoal)) * 100));
  const boost = data.draftingApplied ? ' (Drafting +50%)' : '';
  return [
    `PACE · ${data.dateLabel}`,
    `${data.activityLabel} — mood: ${data.mood}`,
    `+${data.metersAdded} m added${boost}`,
    `Crew trail: ${data.crewTotal.toLocaleString()} / ${data.crewGoal.toLocaleString()} m (${pct}%)`,
    `Every rep moves us forward.`,
  ].join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates an offline downloadable PNG of the Zero-Flex Proof Sticker.
 * Zero external image APIs, zero body stats, zero selfie pressure.
 */
export function renderStickerPngDataUrl(data: StickerData): string {
  const width = 720;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Base background
  ctx.fillStyle = '#050706';
  ctx.fillRect(0, 0, width, height);

  // Subtle top lime/forest radial glow
  const glow = ctx.createRadialGradient(width / 2, 0, 20, width / 2, 60, 520);
  glow.addColorStop(0, '#182A14');
  glow.addColorStop(0.55, '#0D150D');
  glow.addColorStop(1, 'rgba(5,7,6,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  const cardGrad = ctx.createLinearGradient(0, 60, width, height - 60);
  cardGrad.addColorStop(0, '#0E1410');
  cardGrad.addColorStop(1, '#151F16');
  drawRoundedRect(ctx, 48, 56, width - 96, height - 112, 36);
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();

  // Top lime hairline highlight
  const lineGrad = ctx.createLinearGradient(160, 56, width - 160, 56);
  lineGrad.addColorStop(0, 'rgba(183,255,0,0)');
  lineGrad.addColorStop(0.5, 'rgba(183,255,0,0.85)');
  lineGrad.addColorStop(1, 'rgba(183,255,0,0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(160, 56, width - 320, 3);

  // Brand + date
  ctx.fillStyle = '#B7FF00';
  ctx.font = '800 28px Manrope, system-ui, sans-serif';
  ctx.fillText('PACE', 96, 132);

  ctx.fillStyle = '#A4AEA5';
  ctx.font = '600 22px Manrope, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(data.dateLabel.toUpperCase(), width - 96, 130);
  ctx.textAlign = 'left';

  // Subtitle pill
  drawRoundedRect(ctx, 96, 180, data.draftingApplied ? 286 : 196, 48, 24);
  ctx.fillStyle = 'rgba(183,255,0,0.14)';
  ctx.fill();
  ctx.fillStyle = '#B7FF00';
  ctx.font = '700 20px Manrope, system-ui, sans-serif';
  ctx.fillText(data.draftingApplied ? 'DRAFTING +50% BOOST' : 'SHOWED UP TODAY', 118, 211);

  // Big hero number
  ctx.fillStyle = '#F4F7F2';
  ctx.font = '800 124px Manrope, system-ui, sans-serif';
  ctx.fillText(`+${data.metersAdded} m`, 92, 370);

  ctx.fillStyle = '#A4AEA5';
  ctx.font = '600 28px Manrope, system-ui, sans-serif';
  ctx.fillText(data.activityLabel, 96, 424);

  // Mood badge box
  drawRoundedRect(ctx, 96, 468, width - 192, 92, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.stroke();

  ctx.fillStyle = '#A4AEA5';
  ctx.font = '600 19px Manrope, system-ui, sans-serif';
  ctx.fillText('MOOD CHECK', 128, 504);

  ctx.fillStyle = '#F4F7F2';
  ctx.font = '700 30px Manrope, system-ui, sans-serif';
  ctx.fillText(data.mood, 128, 540);

  // Shared Crew Trail bar
  const pct = Math.min(1, data.crewTotal / Math.max(1, data.crewGoal));
  ctx.fillStyle = '#A4AEA5';
  ctx.font = '600 20px Manrope, system-ui, sans-serif';
  ctx.fillText('SHARED CREW TRAIL', 96, 628);

  ctx.fillStyle = '#F4F7F2';
  ctx.font = '800 38px Manrope, system-ui, sans-serif';
  ctx.fillText(`${data.crewTotal.toLocaleString()} / ${data.crewGoal.toLocaleString()} m`, 96, 678);

  const barX = 96;
  const barY = 706;
  const barW = width - 192;
  const barH = 22;
  drawRoundedRect(ctx, barX, barY, barW, barH, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fill();

  const fillW = Math.max(24, Math.round(barW * pct));
  drawRoundedRect(ctx, barX, barY, fillW, barH, 11);
  ctx.fillStyle = '#B7FF00';
  ctx.fill();

  ctx.fillStyle = '#A4AEA5';
  ctx.font = '500 20px Manrope, system-ui, sans-serif';
  ctx.fillText(data.nextLabel, 96, 764);

  // Footer
  ctx.fillStyle = '#F4F7F2';
  ctx.font = '700 23px Manrope, system-ui, sans-serif';
  ctx.fillText('Every rep moves you forward.', 96, 814);

  ctx.fillStyle = '#A4AEA5';
  ctx.font = '500 18px Manrope, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Zero-Flex Sticker', width - 96, 814);

  return canvas.toDataURL('image/png');
}

export function triggerPngDownload(dataUrl: string, filename = 'pace-proof-sticker.png'): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
