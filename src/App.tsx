/**
 * App.tsx
 * Thin view router for PACE. All state & actions live in src/hooks/usePaceApp.ts
 * so this file reads like a clean table of contents for every screen and modal.
 */
import { LinkSimple, WarningCircle } from '@phosphor-icons/react';
import { usePaceApp } from './hooks/usePaceApp';
import { PhoneShell } from './components/PhoneShell';
import { BottomNav } from './components/BottomNav';
import { InviteModal } from './components/InviteModal';
import { TrailScreen } from './screens/TrailScreen';
import { CrewScreen } from './screens/CrewScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { YouScreen } from './screens/YouScreen';
import { VibeMatcherSheet } from './screens/VibeMatcherSheet';
import { QuickLogSheet } from './screens/QuickLogSheet';
import { CoachSheet } from './screens/CoachSheet';
import { SessionPlayer } from './screens/SessionPlayer';
import { CompleteScreen } from './screens/CompleteScreen';
import { CameraSquatSheet } from './screens/CameraSquatSheet';

export function App() {
  const {
    state,
    activeTab,
    overlay,
    toast,
    isPinging,
    incomingPass,
    incomingPassError,
    crewTotal,
    crewGoal,
    actions,
  } = usePaceApp();

  const isFullScreenFlow =
    overlay.kind === 'vibe' ||
    overlay.kind === 'quicklog' ||
    overlay.kind === 'coach' ||
    overlay.kind === 'squatcam' ||
    overlay.kind === 'player' ||
    overlay.kind === 'complete';

  const isModalOpen =
    overlay.kind === 'invite' || Boolean(incomingPass) || Boolean(incomingPassError);

  return (
    <PhoneShell
      toast={toast}
      modalOpen={isModalOpen}
      bottomNav={
        !isFullScreenFlow ? (
          <BottomNav
            activeTab={activeTab}
            onSelect={actions.setActiveTab}
            onOpenSquatCam={() => actions.setOverlay({ kind: 'squatcam' })}
          />
        ) : undefined
      }
    >
      {/* Full-screen action flows (bottom nav hidden for focus) */}
      {overlay.kind === 'vibe' && (
        <VibeMatcherSheet
          state={state}
          onBegin={(plan) => actions.setOverlay({ kind: 'player', plan })}
          onCancel={() => actions.setOverlay({ kind: 'none' })}
        />
      )}

      {overlay.kind === 'quicklog' && (
        <QuickLogSheet
          state={state}
          onSave={actions.saveQuickLog}
          onCancel={() => actions.setOverlay({ kind: 'none' })}
        />
      )}

      {overlay.kind === 'coach' && (
        <CoachSheet
          draftingActive={state.draftingActive}
          onStartSuggestedPlan={actions.startCoachPlan}
          onEnableDrafting={actions.toggleDrafting}
          onOpenQuickLog={() => actions.setOverlay({ kind: 'quicklog' })}
          onClose={() => actions.setOverlay({ kind: 'none' })}
        />
      )}

      {overlay.kind === 'squatcam' && (
        <CameraSquatSheet
          state={state}
          voiceEnabled={state.preferences.voiceEnabled}
          onToggleVoice={actions.toggleVoice}
          onFinishReps={actions.finishCameraSquats}
          onCancel={() => actions.setOverlay({ kind: 'none' })}
        />
      )}

      {overlay.kind === 'player' && (
        <SessionPlayer
          plan={overlay.plan}
          draftingActive={state.draftingActive}
          soundEnabled={state.preferences.soundEnabled}
          voiceEnabled={state.preferences.voiceEnabled}
          onToggleSound={actions.toggleSound}
          onToggleVoice={actions.toggleVoice}
          onFinish={(completions, finishedEarly) =>
            actions.finishSession(overlay.plan, completions, finishedEarly)
          }
          onQuitNoWork={() => {
            actions.setOverlay({ kind: 'none' });
            actions.notify('Session closed — 0 m banked.');
          }}
        />
      )}

      {overlay.kind === 'complete' && (
        <CompleteScreen
          session={overlay.session}
          breakdown={overlay.breakdown}
          crewTotal={crewTotal}
          crewGoal={crewGoal}
          unlockedCheckpoint={overlay.unlockedCheckpoint}
          onUpdateMood={actions.updateMood}
          onUpdateFeedback={actions.updateFeedback}
          onDone={() => {
            actions.setOverlay({ kind: 'none' });
            actions.setActiveTab('trail');
          }}
          onNotify={actions.notify}
        />
      )}

      {/* Main 4-tab screens */}
      {!isFullScreenFlow && activeTab === 'trail' && (
        <TrailScreen
          key="trail"
          state={state}
          onStartSession={() => actions.setOverlay({ kind: 'vibe' })}
          onOpenQuickLog={() => actions.setOverlay({ kind: 'quicklog' })}
          onOpenCoach={() => actions.setOverlay({ kind: 'coach' })}
          onDismissFirstVisit={actions.dismissFirstVisit}
          onCheerCheckIn={actions.cheerCheckIn}
          onOpenCrew={() => actions.setActiveTab('crew')}
          onToggleFuelCue={actions.toggleFuelCue}
          onStartCalmBreath={actions.startCalmBreath}
          onNotify={actions.notify}
        />
      )}

      {!isFullScreenFlow && activeTab === 'crew' && (
        <CrewScreen
          key="crew"
          state={state}
          onCheerCheckIn={actions.cheerCheckIn}
          onOpenInvite={() => actions.setOverlay({ kind: 'invite' })}
          onPingCrew={actions.pingCrew}
          isPinging={isPinging}
          onSwitchChallenge={actions.switchChallenge}
          onSelectCircleTag={actions.setActiveCircleTag}
          onAddFriend={actions.addFriendToCircle}
          onRemoveFriend={actions.removeFriendFromCircle}
          onWaveFriend={actions.waveFriend}
          onToggleResting={actions.toggleRestingToday}
          onPostNote={actions.postCircleNote}
          onDeleteCheckIn={actions.deleteCheckIn}
        />
      )}

      {!isFullScreenFlow && activeTab === 'progress' && (
        <ProgressScreen
          key="progress"
          state={state}
          onToggleFuelCue={actions.toggleFuelCue}
          onDeleteSession={actions.deleteSession}
        />
      )}

      {!isFullScreenFlow && activeTab === 'you' && (
        <YouScreen
          key="you"
          state={state}
          onUpdateNickname={actions.updateNickname}
          onUpdatePreferences={actions.updatePreferences}
          onSimulateFriend={actions.simulateFriend}
          onToggleDrafting={actions.toggleDrafting}
          onResetDemo={actions.resetDemo}
        />
      )}

      {/* Share / Import Crew Pass modal */}
      {overlay.kind === 'invite' && (
        <InviteModal
          state={state}
          onImportPass={actions.importCrewPass}
          onClose={() => actions.setOverlay({ kind: 'none' })}
        />
      )}

      {/* Auto-prompt when user opens a shared ?pass=... link */}
      {incomingPass && (
        <div
          className="fixed sm:absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full pace-card pace-card-glow p-5 space-y-3 pace-enter">
            <div className="flex items-center gap-2 text-[#B7FF00] text-[12px] font-bold uppercase tracking-[0.07em]">
              <LinkSimple size={15} weight="bold" aria-hidden="true" />
              Crew Pass Received
            </div>
            <h2 className="text-[20px] font-extrabold text-[#F4F7F2]">
              {incomingPass.n} shared {incomingPass.s.length} session
              {incomingPass.s.length === 1 ? '' : 's'}
            </h2>
            <p className="text-[13px] text-[#A4AEA5] leading-relaxed">
              Add their progress to your shared weekly trail? Duplicates are skipped automatically.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => actions.importCrewPass(incomingPass)}
                className="pace-btn-primary"
              >
                Add to our trail
              </button>
              <button
                type="button"
                onClick={actions.clearIncomingPass}
                className="pace-btn-secondary"
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friendly error dialog for invalid or expired Crew Pass links */}
      {incomingPassError && (
        <div
          className="fixed sm:absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full pace-card p-5 space-y-3 pace-enter">
            <div className="flex items-center gap-2 text-[#B7FF00] text-[12px] font-bold uppercase tracking-[0.07em]">
              <WarningCircle size={16} weight="bold" aria-hidden="true" />
              Crew Pass Issue
            </div>
            <p className="text-[14px] text-[#F4F7F2] leading-relaxed">{incomingPassError}</p>
            <button
              type="button"
              onClick={actions.clearIncomingPassError}
              className="pace-btn-primary"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </PhoneShell>
  );
}

export default App;
