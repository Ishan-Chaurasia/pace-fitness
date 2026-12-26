/**
 * FriendCircleCard.tsx
 * Interactive effort-blind Friend Circle roster: switch circles, add/remove local
 * friends, wave, toggle your own Rest Day status, and post a quick note to the feed.
 */
import { useState } from 'react';
import {
  HandWaving,
  MoonStars,
  PaperPlaneRight,
  Plus,
  Trash,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import type { CrewMember, MoodTag, PaceState } from '../types';
import { sanitizeNickname } from '../lib/crewPass';
import { toLocalDateIso } from '../lib/dates';

interface FriendCircleCardProps {
  state: PaceState;
  onSelectTag: (tag: string) => void;
  onAddFriend: (params: { name: string; tagline: string; circleTag: string; resting: boolean }) => void;
  onRemoveFriend: (friendId: string) => void;
  onWaveFriend: (memberId: string, name: string) => void;
  onToggleResting: () => void;
  onPostNote: (note: string, mood: MoodTag | 'Resting') => void;
}

const VIBE_PRESETS = ['Easy walker', 'Stretch buddy', 'Gym newbie', 'Resting today'];
const NOTE_MOODS: Array<MoodTag | 'Resting'> = ['Calm', 'Proud', 'Energized', 'Survived', 'Resting'];

export function FriendCircleCard({
  state,
  onSelectTag,
  onAddFriend,
  onRemoveFriend,
  onWaveFriend,
  onToggleResting,
  onPostNote,
}: FriendCircleCardProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [friendVibe, setFriendVibe] = useState(VIBE_PRESETS[0]);
  const [friendTag, setFriendTag] = useState('Hostel');
  const [customTag, setCustomTag] = useState('');

  const [noteText, setNoteText] = useState('');
  const [noteMood, setNoteMood] = useState<MoodTag | 'Resting'>('Calm');

  const todayIso = toLocalDateIso();
  const restingToday = state.restingTodayDate === todayIso;
  const movedToday = state.sessions.some((s) => s.dateIso === todayIso);

  const allFriends: CrewMember[] = [...state.friends, ...state.importedMembers];
  const visibleFriends =
    state.activeCircleTag === 'All'
      ? allFriends
      : allFriends.filter((f) => (f.circleTag ?? 'Hostel') === state.activeCircleTag);

  const availableTags = state.circleTags.filter((t) => t !== 'All');

  function handleSubmitFriend(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = sanitizeNickname(friendName);
    if (!friendName.trim()) return;
    const chosenTag = customTag.trim()
      ? sanitizeNickname(customTag).slice(0, 12)
      : friendTag;
    onAddFriend({
      name: cleaned,
      tagline: friendVibe,
      circleTag: chosenTag || 'Hostel',
      resting: friendVibe === 'Resting today',
    });
    setFriendName('');
    setCustomTag('');
    setShowAddForm(false);
  }

  function handleSubmitNote(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) return;
    onPostNote(trimmed, noteMood);
    setNoteText('');
  }

  return (
    <section className="pace-card pace-card-glow p-4 space-y-3" aria-label="Friend circle">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B7FF00] inline-flex items-center gap-1">
            <UsersThree size={12} weight="fill" aria-hidden="true" />
            Friend Circle · effort-blind
          </p>
          <h2 className="text-[17px] font-extrabold text-[#F4F7F2] mt-0.5 truncate">
            {state.circleName}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="pace-btn-pill min-h-[36px] px-3 text-[12px] shrink-0"
          aria-expanded={showAddForm}
        >
          {showAddForm ? (
            <>
              <X size={13} weight="bold" aria-hidden="true" />
              Close
            </>
          ) : (
            <>
              <Plus size={13} weight="bold" aria-hidden="true" />
              Add friend
            </>
          )}
        </button>
      </div>

      {/* Circle Filter Pills */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter circle">
        {state.circleTags.map((tag) => {
          const active = state.activeCircleTag === tag;
          const count =
            tag === 'All'
              ? allFriends.length + 1
              : allFriends.filter((f) => (f.circleTag ?? 'Hostel') === tag).length + 1;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectTag(tag)}
              aria-pressed={active}
              className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold border transition-colors ${
                active
                  ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                  : 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5] hover:text-[#F4F7F2]'
              }`}
            >
              {tag} <span className="opacity-75 tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Inline Add Friend Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleSubmitFriend}
          className="rounded-[14px] bg-black/35 border border-[#B7FF00]/30 p-3 space-y-2.5 pace-enter"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#B7FF00]">
            Add a friend locally (+500 m shared goal)
          </p>
          <input
            type="text"
            maxLength={16}
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
            placeholder="Nickname (e.g. Rohan)"
            aria-label="Friend nickname"
            className="w-full min-h-[42px] rounded-[11px] bg-[#050706] border border-white/[0.12] px-3 text-[13px] text-[#F4F7F2] placeholder:text-[#A4AEA5]/60"
          />

          <div className="flex flex-wrap gap-1.5">
            {VIBE_PRESETS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setFriendVibe(v)}
                className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold border transition-colors ${
                  friendVibe === v
                    ? 'bg-[#B7FF00]/[0.16] border-[#B7FF00]/55 text-[#B7FF00]'
                    : 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5]'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {availableTags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setFriendTag(t);
                  setCustomTag('');
                }}
                className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold border ${
                  !customTag && friendTag === t
                    ? 'bg-white/[0.14] border-white/[0.3] text-[#F4F7F2]'
                    : 'bg-transparent border-white/[0.09] text-[#A4AEA5]'
                }`}
              >
                {t}
              </button>
            ))}
            <input
              type="text"
              maxLength={12}
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              placeholder="+ new group"
              aria-label="Custom circle group name"
              className="w-24 min-h-[30px] rounded-full bg-[#050706] border border-white/[0.1] px-2.5 text-[11px] text-[#F4F7F2] placeholder:text-[#A4AEA5]/60"
            />
          </div>

          <button
            type="submit"
            disabled={!friendName.trim()}
            className="pace-btn-pill w-full min-h-[40px] disabled:opacity-40"
          >
            Add to {customTag.trim() || friendTag}
          </button>
        </form>
      )}

      {/* Member Roster */}
      <div className="space-y-2">
        {/* You row */}
        <div className="rounded-[13px] bg-white/[0.03] border border-white/[0.09] px-3 py-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-extrabold shrink-0 border ${
                restingToday
                  ? 'bg-white/[0.03] border-white/[0.14] text-[#A4AEA5]'
                  : 'bg-[#B7FF00]/[0.16] border-[#B7FF00]/50 text-[#B7FF00]'
              }`}
            >
              {restingToday ? <MoonStars size={16} aria-hidden="true" /> : state.nickname.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[#F4F7F2] truncate">
                {state.nickname} <span className="text-[11px] font-medium text-[#A4AEA5]">· You</span>
              </p>
              <p className="text-[11px] text-[#A4AEA5] truncate">
                {restingToday ? 'Resting · spot saved' : movedToday ? 'Active today' : 'No rush today'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleResting}
            aria-pressed={restingToday}
            className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 ${
              restingToday
                ? 'bg-[#B7FF00]/[0.15] border-[#B7FF00]/45 text-[#B7FF00]'
                : 'bg-transparent border-white/[0.12] text-[#A4AEA5] hover:text-[#F4F7F2]'
            }`}
          >
            {restingToday ? "I'm back" : 'Rest day'}
          </button>
        </div>

        {/* Friends rows */}
        {visibleFriends.map((m) => {
          const isResting = m.status === 'resting';
          const waved = state.wavedMemberIds.includes(m.id);
          return (
            <div
              key={m.id}
              className="rounded-[13px] bg-black/20 border border-white/[0.07] px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-extrabold shrink-0 border ${
                    isResting
                      ? 'bg-white/[0.03] border-white/[0.1] text-[#A4AEA5]'
                      : m.source === 'pass'
                        ? 'bg-[#B7FF00]/[0.14] border-[#B7FF00]/45 text-[#B7FF00]'
                        : 'bg-white/[0.06] border-white/[0.14] text-[#F4F7F2]'
                  }`}
                >
                  {isResting ? <MoonStars size={16} aria-hidden="true" /> : m.initial}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] font-bold text-[#F4F7F2] truncate">{m.name}</span>
                    {m.circleTag && (
                      <span className="px-1.5 py-0.2 rounded bg-white/[0.06] text-[9px] font-bold text-[#A4AEA5] uppercase tracking-[0.04em] shrink-0">
                        {m.circleTag}
                      </span>
                    )}
                    {m.source === 'pass' && (
                      <span className="px-1.5 py-0.2 rounded bg-[#B7FF00]/[0.14] text-[9px] font-bold text-[#B7FF00] uppercase tracking-[0.04em] shrink-0">
                        Synced
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#A4AEA5] truncate">
                    {m.tagline} · {m.lastSeenLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onWaveFriend(m.id, m.name)}
                  aria-pressed={waved}
                  className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    waved
                      ? 'bg-[#B7FF00] border-[#B7FF00] text-[#101800]'
                      : 'bg-white/[0.04] border-white/[0.12] text-[#F4F7F2] hover:border-[#B7FF00]/45'
                  }`}
                >
                  <HandWaving size={12} weight={waved ? 'fill' : 'bold'} aria-hidden="true" />
                  <span>{waved ? 'Waved' : 'Wave'}</span>
                </button>
                {m.source === 'local' && (
                  <button
                    type="button"
                    onClick={() => onRemoveFriend(m.id)}
                    aria-label={`Remove ${m.name} from circle`}
                    className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/[0.09] flex items-center justify-center text-[#A4AEA5] hover:text-[#F4F7F2]"
                  >
                    <Trash size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {visibleFriends.length === 0 && (
          <p className="text-[12px] text-[#A4AEA5] text-center py-2">
            No friends in {state.activeCircleTag} yet — tap Add friend above!
          </p>
        )}
      </div>

      {/* Quick Campfire Check-in Note */}
      <form onSubmit={handleSubmitNote} className="pt-2.5 border-t border-white/[0.08] space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pace-scroll pb-0.5">
          {NOTE_MOODS.map((mood) => (
            <button
              key={mood}
              type="button"
              onClick={() => setNoteMood(mood)}
              aria-pressed={noteMood === mood}
              className={`shrink-0 min-h-[26px] px-2.5 rounded-full text-[10px] font-bold border transition-colors ${
                noteMood === mood
                  ? 'bg-[#B7FF00]/[0.16] border-[#B7FF00]/50 text-[#B7FF00]'
                  : 'bg-transparent border-white/[0.09] text-[#A4AEA5]'
              }`}
            >
              {mood}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={90}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Share a quick check-in note with your circle…"
            aria-label="Quick circle check-in note"
            className="flex-1 min-w-0 min-h-[42px] rounded-[12px] bg-[#050706] border border-white/[0.12] px-3 text-[12.5px] text-[#F4F7F2] placeholder:text-[#A4AEA5]/60"
          />
          <button
            type="submit"
            disabled={!noteText.trim()}
            aria-label="Post check-in note"
            className="w-[42px] h-[42px] rounded-[12px] bg-[#B7FF00] text-[#101800] flex items-center justify-center shrink-0 disabled:opacity-40"
          >
            <PaperPlaneRight size={17} weight="fill" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
