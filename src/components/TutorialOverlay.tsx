import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, GraduationCap, Play, X } from 'lucide-react';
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

  return (
    <div
      data-testid="tutorial-overlay"
      className={`absolute z-20 pointer-events-auto ${
        showTouchControls
          ? 'top-[calc(env(safe-area-inset-top)+88px)] left-2 right-2 sm:max-w-[330px] landscape:top-[max(8px,env(safe-area-inset-top))] landscape:left-[80px] landscape:right-[196px] landscape:max-w-[290px]'
          : 'top-20 left-1/2 -translate-x-1/2 w-[380px] max-w-[92vw]'
      }`}
    >
      <div className="rounded-xl bg-[#0b1220]/94 border border-cyan-400/50 shadow-xl px-3 py-2 text-white">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <GraduationCap className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 truncate">
              {cfg.title}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="font-mono-tabular text-[10px] font-semibold text-slate-300">
              {completed ? cfg.steps.length : stepIdx + 1}/{cfg.steps.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tutorial"
              className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Step Progress Dots */}
        <div className="grid gap-1 mb-2" style={{ gridTemplateColumns: `repeat(${cfg.steps.length}, minmax(0, 1fr))` }}>
          {cfg.steps.map((s, idx) => (
            <div
              key={s.id}
              className={`h-1 rounded-full transition-colors ${
                completed || idx < stepIdx
                  ? 'bg-emerald-400'
                  : idx === stepIdx
                    ? 'bg-cyan-400'
                    : 'bg-white/15'
              }`}
            />
          ))}
        </div>

        {completed ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-emerald-300">Lesson Complete!</div>
                <div className="text-[11px] text-slate-300 truncate">Ready for Police Patrol &amp; Heists.</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onSelectTutorial(nextTutorial.id)}
                className="px-2.5 py-1.5 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Next Lesson</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white font-semibold text-[11px] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white leading-snug">{currentStep.title}</div>
              <div className="text-[11px] text-slate-300 leading-snug">
                {showTouchControls ? currentStep.touchHint : currentStep.desktopHint}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (stepIdx + 1 >= cfg.steps.length) setCompleted(true);
                else setStepIdx((p) => p + 1);
              }}
              className="shrink-0 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-cyan-300 font-semibold text-[11px] flex items-center gap-0.5 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
