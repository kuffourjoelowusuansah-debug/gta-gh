import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getTutorialConfig, TUTORIAL_MODES } from '../game/tutorialData';
import type { HudSnapshot, TutorialModeId } from '../game/types';

interface TutorialOverlayProps {
  tutorialMode: TutorialModeId;
  hud: HudSnapshot;
  showTouchControls: boolean;
  onSelectTutorial: (mode: TutorialModeId) => void;
  onClose: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  tutorialMode,
  hud,
  showTouchControls,
  onSelectTutorial,
  onClose,
}) => {
  const cfg = getTutorialConfig(tutorialMode);
  const [stepIdx, setStepIdx] = useState(0);
  const [completed, setCompleted] = useState(false);

  const baselineRef = useRef({
    startX: hud.minimap.playerX,
    startZ: hud.minimap.playerZ,
    startWeapon: hud.weaponId,
    startKills: hud.kills,
    startCam: hud.cameraMode,
    startSiren: hud.vehicleSirenOn,
    startLights: hud.vehicleHeadlightsOn,
    visitedDriving: hud.mode === 'driving',
    visitedInterior: Boolean(hud.interior),
  });

  // Reset baselines whenever user switches tutorial mode or advances step
  useEffect(() => {
    setStepIdx(0);
    setCompleted(false);
    baselineRef.current = {
      startX: hud.minimap.playerX,
      startZ: hud.minimap.playerZ,
      startWeapon: hud.weaponId,
      startKills: hud.kills,
      startCam: hud.cameraMode,
      startSiren: hud.vehicleSirenOn,
      startLights: hud.vehicleHeadlightsOn,
      visitedDriving: hud.mode === 'driving',
      visitedInterior: Boolean(hud.interior),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorialMode]);

  useEffect(() => {
    baselineRef.current.startWeapon = hud.weaponId;
    baselineRef.current.startKills = hud.kills;
    baselineRef.current.startCam = hud.cameraMode;
    baselineRef.current.startSiren = hud.vehicleSirenOn;
    baselineRef.current.startLights = hud.vehicleHeadlightsOn;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx]);

  // Auto-advance interactive steps when player completes each objective in-world
  useEffect(() => {
    if (completed || hud.phase !== 'playing') return;
    const step = cfg.steps[stepIdx];
    if (!step) return;

    const b = baselineRef.current;
    if (hud.mode === 'driving') b.visitedDriving = true;
    if (hud.interior) b.visitedInterior = true;

    let done = false;
    if (tutorialMode === 'patrol-combat') {
      if (step.id === 'move') {
        const dist = Math.hypot(hud.minimap.playerX - b.startX, hud.minimap.playerZ - b.startZ);
        if (dist >= 2.2) done = true;
      } else if (step.id === 'sprint') {
        if (hud.stamina < 97) done = true;
      } else if (step.id === 'weapon') {
        if (hud.weaponId !== b.startWeapon) done = true;
      } else if (step.id === 'eliminate') {
        if (hud.kills > b.startKills) done = true;
      }
    } else if (tutorialMode === 'driving-pursuit') {
      if (step.id === 'enter-car') {
        if (hud.mode === 'driving') done = true;
      } else if (step.id === 'drive-fast') {
        if (hud.mode === 'driving' && hud.speedMph >= 25) done = true;
      } else if (step.id === 'car-controls') {
        if (
          hud.vehicleDrifting ||
          hud.vehicleSirenOn !== b.startSiren ||
          hud.vehicleHeadlightsOn !== b.startLights
        ) {
          done = true;
        }
      } else if (step.id === 'camera-exit') {
        if (hud.cameraMode !== b.startCam || (b.visitedDriving && hud.mode === 'onfoot')) {
          done = true;
        }
      }
    } else if (tutorialMode === 'heist-dining') {
      if (step.id === 'enter-building') {
        if (hud.interior !== null) done = true;
      } else if (step.id === 'interior-action') {
        if (
          hud.interior &&
          (hud.interior.activeActivity !== 'none' || hud.interior.vaultOpen || hud.interior.robbed)
        ) {
          done = true;
        }
      } else if (step.id === 'exit-building') {
        if (b.visitedInterior && hud.interior === null) done = true;
      }
    }

    if (done) {
      if (stepIdx + 1 >= cfg.steps.length) {
        setCompleted(true);
      } else {
        setStepIdx((prev) => prev + 1);
      }
    }
  }, [
    tutorialMode,
    cfg.steps,
    stepIdx,
    completed,
    hud.phase,
    hud.minimap.playerX,
    hud.minimap.playerZ,
    hud.stamina,
    hud.weaponId,
    hud.kills,
    hud.mode,
    hud.speedMph,
    hud.vehicleDrifting,
    hud.vehicleSirenOn,
    hud.vehicleHeadlightsOn,
    hud.cameraMode,
    hud.interior,
  ]);

  const currentStep = cfg.steps[stepIdx] ?? cfg.steps[cfg.steps.length - 1];
  const nextTutorial =
    TUTORIAL_MODES[(TUTORIAL_MODES.findIndex((t) => t.id === tutorialMode) + 1) % TUTORIAL_MODES.length];

  const next = () => (stepIdx + 1 >= cfg.steps.length ? setCompleted(true) : setStepIdx((p) => p + 1));

  return (
    <div
      data-testid="tutorial-overlay"
      className={`absolute z-20 pointer-events-auto rounded-[9px] bg-paper text-ink ${
        showTouchControls
          ? 'top-[max(8px,env(safe-area-inset-top))] left-[calc(max(8px,env(safe-area-inset-left))+120px)] w-[290px] p-2.5'
          : 'top-[132px] left-6 w-[380px] p-4'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className={`font-display leading-none pt-0.5 ${showTouchControls ? 'text-xl' : 'text-3xl'}`}>
            {completed ? 'Lesson complete' : currentStep.title}
          </div>
          <p className={`leading-snug mt-0.5 ${showTouchControls ? 'text-[12.500px]' : 'text-base'}`}>
            {completed
              ? 'You can start another from Missions, Lessons.'
              : showTouchControls
                ? currentStep.touchHint
                : currentStep.desktopHint}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="End lesson" className="w-8 h-8 -mt-0.5 -mr-0.5 rounded-[6px] bg-ink/10 flex items-center justify-center shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className={`flex items-center gap-2 ${showTouchControls ? 'mt-1.5' : 'mt-3'}`}>
        <div className="flex-1 flex gap-1" role="img" aria-label={`Step ${stepIdx + 1} of ${cfg.steps.length}`}>
          {cfg.steps.map((s, i) => (
            <span key={s.id} className={`h-2 flex-1 rounded-[2px] ${completed || i < stepIdx ? 'bg-sign' : i === stepIdx ? 'bg-road' : 'bg-ink/15'}`} />
          ))}
        </div>
        {completed ? (
          <button type="button" onClick={() => onSelectTutorial(nextTutorial.id)} className="btn btn-small">
            Next lesson
          </button>
        ) : (
          <button type="button" onClick={next} className="btn btn-small !min-h-[32px]">
            Skip step
          </button>
        )}
      </div>
    </div>
  );
};
