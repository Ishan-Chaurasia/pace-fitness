# PACE — Every rep moves you forward.

**Live App (no login required):** https://pace-fitness-nine.vercel.app

A beginner-first, no-pressure **co-op social fitness web app** built for the **SKG Real Estate Developers LLP — AI Product Development & Agentic AI Internship (Round 2)**.

> **Zero backend · Zero login · Zero API keys · Zero video upload.**  
> Core intelligence (Quick Log parser, Local Coach, Vibe Matcher, Voice Coach, chimes, and Proof Sticker PNG export) runs 100% locally in the browser; MediaPipe Pose assets load once on demand only when you tap **Start camera**.

---

## Features
- **Zero Login / Zero Install:** Boots straight into a pre-seeded 4-person demo crew (*You, Aarav, Meera, Kabir*) inside a phone-sized frame on desktop (`<= 480px` fills phone screens naturally).
- **Shared Neon Trail (`Trail` tab):** One glowing `#B7FF00` lime pin moves forward together along a weekly trail (`500 m × active members`). Checkpoints scale proportionally (*Basecamp → First Spark → Hostel Ridge → Night Lookout → Summit Camp*).
- **Drafting Comeback Boost:** No broken streaks. After **2+ full calendar days** with no session (max once/week), your next session earns **`×1.5` trail meters**.
- **Smart Local Coach (`Vibe Matcher` + `Ask coach`):**
  - 9 hand-written beginner-safe plans (`3 energy × 3 space`, time scales rounds) with post-session feedback (`Too easy / Just right / Too much`).
  - Interactive Q&A drawer answering soreness, busy days, missed streaks, gym nerves, and balanced home-food cues with 1-tap actions.
- **Smart Quick Log:** Type (or use built-in browser dictation) what you already did (e.g., `"walked 12 mins, knee hurts"` or `"15 squats and 8 wall pushups"`) for instant meter parsing + non-medical safety cues.
- **Camera Squat Counter (Center Footer `Squats` Button):** Live rep counter using on-device **MediaPipe Pose** (loaded lazily on tap — zero API keys, zero video uploads) with a neon-lime skeleton overlay, live Trail fill, Voice Coach cues, and a manual `+1 squat` fallback.
- **Voice Coach:** Built-in browser `SpeechSynthesis` calls out steps, halfway cues, final 5-second countdowns, and rep cheers, with a dedicated mute toggle in both `SessionPlayer` and `CameraSquatSheet`.
- **Guided Session Player:** Built-in browser synth chimes (muteable), breathing pacer, optional **Auto-pace** rep metronome, 1-tap **Swap move** for knee/wrist comfort, `Escape` exit, and proportional **Finish early**.
- **Friend Circle, Daily Tiny Quests & Crew Pass (`Crew` tab):** Effort-blind feed (no per-person meters or rankings), group filters (`All`, `Hostel`, `Walkers`), add/remove local friends (scaling the trail goal live), `Wave` / `Rest day` / campfire check-in notes, 3 zero-guilt daily tiny quests + **60s Calm Breath reset**, switchable co-op mini-challenges, live demo **`Ping crew`**, and **Crew Pass** URL sync (`?pass=...`) with validation, deduplication, and a 1-tap **`Try demo friend pass (Riya)`** button.
- **Zero-Flex Proof Sticker:** Post-session share card with **Copy text** and offline **Canvas PNG download**.
- **Editable Progress & Evaluator Sandbox:** Permanent all-time meters, 7-day pace bar chart, 14-day calm rhythm grid, 6 milestones, deletable recent sessions (`Show all` toggle), energy cue, plus *Simulate friend check-in*, *Simulate 2+ missed days (Drafting)*, and *Reset demo data*.

---

## How the Code Is Organized (Easy to Explain)

```text
src/
├── main.tsx                 # Loads bundled Manrope font + renders <App />
├── index.css                # Exact SKG Round 2 color tokens & reusable button/card styles
├── types.ts                 # All TypeScript data shapes in one place
├── App.tsx                  # Thin screen router — reads like a table of contents
├── hooks/
│   └── usePaceApp.ts        # All app state, localStorage sync & button actions
├── data/
│   ├── seedData.ts          # Fictional crew, groups, challenge presets & ping replies
│   └── vibePlans.ts         # 9 beginner-safe workout plans + gentle move swaps
├── lib/                     # Pure, single-purpose helper modules (easy to read & test)
│   ├── dates.ts             # Local YYYY-MM-DD & Monday week-reset helpers
│   ├── meters.ts            # Trail math, checkpoints & Drafting ×1.5 rules
│   ├── storage.ts           # Safe localStorage load/save/reset + seed migrations
│   ├── crewPass.ts          # Encode, validate, dedupe & merge Crew Pass links
│   ├── quickLogParser.ts    # On-device text parser for Quick Log
│   ├── coachEngine.ts       # On-device rule-based Q&A replies
│   ├── sound.ts             # Built-in browser synth tones (muteable)
│   ├── voiceCoach.ts        # Built-in browser SpeechSynthesis coach (muteable)
│   └── stickerCanvas.ts     # Offline PNG generator for Proof Sticker
├── components/              # Shared UI building blocks
│   ├── PhoneShell.tsx       # Centered desktop phone frame + wheel forwarding + toast host
│   ├── BottomNav.tsx        # Floating glass 5-slot bar with center lime Squats button
│   ├── NeonTrailSvg.tsx     # Glowing SVG trail + single-row tappable checkpoints
│   ├── FriendCircleCard.tsx # Friend Circle roster, groups, add/remove, wave & rest day
│   ├── DailyQuestsCard.tsx  # 3 zero-guilt daily quests + 60s Calm Breath reset
│   ├── InviteModal.tsx      # Crew Pass share/paste + demo friend pass
│   └── ProofSticker.tsx     # Post-session share card preview
└── screens/                 # One file per tab or full-screen flow
    ├── TrailScreen.tsx      # Home / Trail + Quick log / Ask coach + Daily Quests
    ├── CrewScreen.tsx       # Friend Circle, co-op challenge, Ping crew & effort-blind feed
    ├── ProgressScreen.tsx   # Permanent meters, 7-day pace, 14-day grid, 6 milestones
    ├── YouScreen.tsx        # Nickname, defaults, sandbox & safety disclosure
    ├── CameraSquatSheet.tsx # On-device MediaPipe Pose squat counter (no upload)
    ├── VibeMatcherSheet.tsx # 3-tap plan builder
    ├── QuickLogSheet.tsx    # Natural-language workout logger
    ├── CoachSheet.tsx       # Rule-based Q&A drawer
    ├── SessionPlayer.tsx    # Guided timer/reps + Voice Coach + chimes + Swap move
    └── CompleteScreen.tsx   # Meter breakdown, mood/feedback & Proof Sticker
```

---

## Local Setup
```bash
npm install
npm run dev      # Start local dev server
npm run build    # Type-check & build into dist/
npm run lint     # Run oxlint (0 warnings, 0 errors)
npm run preview  # Preview production build
```

---

## Safety & Attribution
- Fictional demo profiles only — **no real personal data**.
- **No medical claims or extreme diets** — general movement for fun only.
- **No passwords, no `.env`, no API keys, no external servers**.
- Credits: **Manrope** (`@fontsource/manrope`), **Phosphor Icons** (`@phosphor-icons/react`), and **`ui-ux-pro-max`** design intelligence skill (palette overridden with exact SKG Round 2 theme).
