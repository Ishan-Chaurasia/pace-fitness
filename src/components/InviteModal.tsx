import { useMemo, useState } from 'react';
import { Check, Copy, LinkSimple, Sparkle, WarningCircle, X } from '@phosphor-icons/react';
import type { CrewPassPayload, PaceState } from '../types';
import {
  buildCrewPassUrl,
  buildDemoFriendPassToken,
  extractTokenFromInput,
  parseCrewPassToken,
} from '../lib/crewPass';

interface InviteModalProps {
  state: PaceState;
  onImportPass: (payload: CrewPassPayload) => void;
  onClose: () => void;
}

export function InviteModal({ state, onImportPass, onClose }: InviteModalProps) {
  const [copied, setCopied] = useState(false);
  const [pasteValue, setPasteValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [previewPayload, setPreviewPayload] = useState<CrewPassPayload | null>(null);

  const shareUrl = useMemo(() => buildCrewPassUrl(state), [state]);
  const weekSessionCount = useMemo(
    () => state.sessions.filter((s) => s.weekStartIso === state.weekStartIso).length,
    [state.sessions, state.weekStartIso],
  );

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically — long-press the link box below.');
    }
  }

  function handleCheckLink(overrideRaw?: string) {
    setError(null);
    setPreviewPayload(null);
    const token = extractTokenFromInput(overrideRaw ?? pasteValue);
    if (!token) {
      setError('Paste a Crew Pass link or code from a friend first.');
      return;
    }
    const result = parseCrewPassToken(token, state.weekStartIso);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    if (result.payload.s.length === 0) {
      setError(`${result.payload.n} has no sessions logged for this week yet.`);
      return;
    }
    setPreviewPayload(result.payload);
  }

  function handleLoadDemoPass() {
    const token = buildDemoFriendPassToken(state.weekStartIso);
    setPasteValue(token);
    handleCheckLink(token);
  }

  return (
    <div
      data-pace-modal="true"
      onWheel={(e) => e.stopPropagation()}
      className="fixed sm:absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
    >
      <div className="w-full pace-card pace-card-glow p-5 max-h-[calc(100%-24px)] overflow-y-auto pace-scroll pace-enter overscroll-contain">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B7FF00]">Crew Pass · No Login</p>
            <h2 id="invite-modal-title" className="text-[20px] font-extrabold tracking-tight text-[#F4F7F2] mt-0.5">Share your week’s progress</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Crew Pass modal" className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[#A4AEA5] hover:text-[#F4F7F2]">
            <X size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-[14px] bg-black/30 border border-white/[0.09] p-3.5 mb-3.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F4F7F2] mb-1">
            <LinkSimple size={16} className="text-[#B7FF00]" aria-hidden="true" />
            <span>Your Crew Pass link ({weekSessionCount} session{weekSessionCount === 1 ? '' : 's'} this week)</span>
          </div>
          <p className="text-[12px] text-[#A4AEA5] leading-relaxed mb-3">
            Carries only your nickname and this week’s session meters. Repeat links never count twice.
          </p>
          <div className="text-[11px] text-[#A4AEA5] bg-[#050706] border border-white/[0.08] rounded-[10px] px-3 py-2 truncate mb-2.5 select-all tabular-nums">{shareUrl}</div>
          <button type="button" onClick={handleCopy} className="pace-btn-primary">
            {copied ? (<><Check size={18} weight="bold" aria-hidden="true" />Copied Crew Pass link</>) : (<><Copy size={18} weight="bold" aria-hidden="true" />Copy my Crew Pass</>)}
          </button>
        </div>

        <div className="rounded-[14px] bg-white/[0.025] border border-white/[0.09] p-3.5 space-y-2.5">
          <div>
            <label htmlFor="crew-pass-input" className="block text-[13px] font-semibold text-[#F4F7F2] mb-0.5">Have a friend’s Crew Pass?</label>
            <p className="text-[12px] text-[#A4AEA5]">Paste a link below — or test the real validation &amp; dedupe flow right now.</p>
          </div>

          <button
            type="button"
            onClick={handleLoadDemoPass}
            className="w-full min-h-[38px] rounded-full bg-[#B7FF00]/[0.1] border border-[#B7FF00]/35 text-[12px] font-bold text-[#B7FF00] inline-flex items-center justify-center gap-1.5 hover:bg-[#B7FF00]/[0.16]"
          >
            <Sparkle size={13} weight="fill" aria-hidden="true" />
            Try demo friend pass (Riya)
          </button>

          <input id="crew-pass-input" type="text" value={pasteValue} onChange={(e) => { setPasteValue(e.target.value); setError(null); setPreviewPayload(null); }} placeholder="Paste Crew Pass link..." className="w-full min-h-[44px] rounded-[12px] bg-[#050706] border border-white/[0.12] px-3 text-[13px] text-[#F4F7F2] placeholder:text-[#A4AEA5]/60" />

          {error && (
            <div className="flex items-start gap-2 text-[12px] text-[#F4F7F2] bg-white/[0.05] border border-white/[0.16] rounded-[10px] p-2.5">
              <WarningCircle size={16} className="text-[#B7FF00] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {previewPayload ? (
            <div className="rounded-[12px] bg-[#B7FF00]/[0.09] border border-[#B7FF00]/35 p-3">
              <p className="text-[13px] font-bold text-[#F4F7F2]">{previewPayload.n} · {previewPayload.s.length} session{previewPayload.s.length === 1 ? '' : 's'} validated</p>
              <p className="text-[12px] text-[#A4AEA5] mt-0.5 mb-2.5">Scales your crew goal automatically (+500 m per new friend). Duplicates skipped.</p>
              <button type="button" onClick={() => { onImportPass(previewPayload); onClose(); }} className="pace-btn-pill w-full min-h-[42px]">Add to our trail</button>
            </div>
          ) : (
            <button type="button" onClick={() => handleCheckLink()} className="pace-btn-secondary">Check Crew Pass</button>
          )}
        </div>
      </div>
    </div>
  );
}
