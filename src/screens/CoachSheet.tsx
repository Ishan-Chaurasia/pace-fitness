import { useState } from 'react';
import { ArrowLeft, PaperPlaneRight, Sparkle } from '@phosphor-icons/react';
import type { DurationOption, EnergyLevel, SpaceOption } from '../types';
import { COACH_PROMPTS, getCoachReply, type CoachReply } from '../lib/coachEngine';

interface CoachSheetProps {
  draftingActive: boolean;
  onStartSuggestedPlan: (energy: EnergyLevel, time: DurationOption, space: SpaceOption) => void;
  onEnableDrafting: () => void;
  onOpenQuickLog: () => void;
  onClose: () => void;
}

interface MessageItem {
  role: 'user' | 'coach';
  text: string;
  reply?: CoachReply;
}

export function CoachSheet({
  draftingActive,
  onStartSuggestedPlan,
  onEnableDrafting,
  onOpenQuickLog,
  onClose,
}: CoachSheetProps) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      role: 'coach',
      text: 'Hey — I’m your local, no-pressure movement buddy. Tell me how today feels (sore, busy, anxious, or missed a few days) and I’ll give you a realistic next step.',
    },
  ]);

  function ask(question: string) {
    const trimmed = question.trim();
    if (!trimmed) return;
    const reply = getCoachReply(trimmed, draftingActive);
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: trimmed },
      { role: 'coach', text: reply.text, reply },
    ]);
    setInput('');
  }

  return (
    <div className="flex-1 flex flex-col px-4 pt-3 pb-4 overflow-hidden pace-enter">
      <header className="flex items-center justify-between gap-2 pt-1 pb-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close coach"
          className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[#F4F7F2] hover:bg-white/[0.1]"
        >
          <ArrowLeft size={18} weight="bold" aria-hidden="true" />
        </button>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B7FF00]/[0.1] border border-[#B7FF00]/30 text-[11px] font-bold text-[#B7FF00]">
          <Sparkle size={12} weight="fill" aria-hidden="true" />
          Local Coach · rule-based
        </span>
      </header>

      {/* Scrollable conversation */}
      <div data-pace-scroll="true" className="flex-1 min-h-0 overflow-y-auto pace-scroll space-y-3 pb-3">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-[16px] p-3.5 text-[13px] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#B7FF00] text-[#101800] font-semibold'
                  : 'pace-card text-[#F4F7F2]'
              }`}
            >
              {msg.reply && (
                <p className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#B7FF00] mb-1">
                  {msg.reply.intent}
                </p>
              )}
              <p>{msg.text}</p>
              {msg.reply?.tip && (
                <p className="text-[12px] text-[#A4AEA5] mt-2 pt-2 border-t border-white/[0.08]">
                  {msg.reply.tip}
                </p>
              )}
              {msg.reply?.action && (
                <button
                  type="button"
                  onClick={() => {
                    const act = msg.reply!.action!;
                    if (act.kind === 'start_plan') {
                      onStartSuggestedPlan(act.energy ?? 'low', act.time ?? 2, act.space ?? 'room');
                    } else if (act.kind === 'enable_drafting') {
                      onEnableDrafting();
                      onClose();
                    } else if (act.kind === 'open_quick_log') {
                      onOpenQuickLog();
                    }
                  }}
                  className="mt-2.5 pace-btn-pill min-h-[42px] w-full"
                >
                  {msg.reply.action.label}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Quick chips — wrapped so all 5 prompts are always visible */}
      <div className="shrink-0 pt-2 pb-2 flex flex-wrap gap-1.5">
        {COACH_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => ask(p)}
            className="min-h-[32px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.11] text-[11px] font-semibold text-[#F4F7F2] hover:border-[#B7FF00]/50 hover:text-[#B7FF00] transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="shrink-0 flex items-center gap-2 pt-1"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about soreness, time, food..."
          aria-label="Ask the local coach"
          className="flex-1 min-w-0 min-h-[46px] rounded-[14px] bg-[#0E1410] border border-white/[0.12] px-3.5 text-[13px] text-[#F4F7F2] placeholder:text-[#A4AEA5]/60"
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={!input.trim()}
          className="w-[46px] h-[46px] rounded-[14px] bg-[#B7FF00] text-[#101800] flex items-center justify-center shrink-0 disabled:opacity-40"
        >
          <PaperPlaneRight size={19} weight="fill" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
