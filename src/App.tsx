import { listenForButtons, setUiSoundPlayer } from './uiSound';
import { startOffline } from './updates';
import { setForcedLandscape } from './forceLandscape';
import { useEffect, useRef, useState } from 'react';
import { GameHud, TouchModePref } from './components/GameHud';
import { GameLoader, type LoaderBackdropKind } from './components/GameLoader';
import { GameMenuHub } from './components/GameMenuHub';
import { InteractiveMapModal } from './components/InteractiveMapModal';
import { MissionCompleteModal } from './components/MissionCompleteModal';
import { StoryChoiceModal } from './components/StoryChoiceModal';
import { TouchControls } from './components/TouchControls';
import { getCampaignMission } from './game/campaign';
import { TutorialOverlay } from './components/TutorialOverlay';
import { createEmptyButtonsState } from './game/gamepad';
import { CHARACTER_PROFILES, getPoliceMission, getPoliceRank, LIFE_PATHS, TOTAL_POLICE_CAMPAIGN_LEVELS } from './game/storyData';
import type { CharacterId, GamePhase, HudSnapshot, TimeOfDay, TutorialModeId, WorldRealm } from './game/types';
import { GhanaWorldEngine } from './game/WorldEngine';
import { FlightBookingModal } from './components/FlightBookingModal';
import { takeResume } from './game/progress';
import { MOON_CITIES, WORLD_CITIES } from './game/worldLogic';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'onfoot',
  realm: 'earth',
  country: 'Ghana',
  characterId: 'kwame',
  characterName: CHARACTER_PROFILES.kwame.name,
  district: 'Osu Oxford St · Accra',
  timeOfDay: 'golden',
  timeString: '08:00 AM',
  weather: 'clear',
  cameraMode: 'chase-far',
  graphicsQuality: 'balanced',
  shadowsEnabled: true,
  bloodOn: true,
  cameraFov: 60,
  cameraSensitivity: 1.0,
  steerSensitivity: 1.0,
  uiSounds: true,
  speedMph: 0,
  gear: 'N',
  vehicleName: null,
  vehicleHealth: 100,
  vehicleIsPolice: false,
  vehicleIsAircraft: false,
  vehicleIsWatercraft: false,
  vehicleIsSpacecraft: false,
  vehicleSpacecraftRole: null,
  rocketLaunching: false,
  spaceFlight: null,
  vehicleAltitudeMeters: 0,
  vehicleAutoHold: true,
  vehicleLandingMode: false,
  isSwimming: false,
  vehicleSirenOn: false,
  vehicleHeadlightsOn: false,
  vehicleDrifting: false,
  nearbyVehicleName: null,
  nearbyMountName: null,
  ridingName: null,
  nearbyAirportName: null,
  bookingAirportId: null,
  airTrip: null,
  nearbyPetName: null,
  petName: null,
  nearbyVehicleNeedsKill: false,
  nearbyVehicleIsAircraft: false,
  nearbyVehicleIsWatercraft: false,
  nearbyVehicleIsSpacecraft: false,
  nearbyVehicleIsRocket: false,
  nearbySpaceDestPrompt: false,
  enterableBuildingName: null,
  nearbyTraderName: null,
  interior: null,
  mapOpen: false,
  health: 100,
  maxHealth: 100,
  armor: 50,
  stamina: 100,
  cash: 4500,
  kills: 0,
  comboCount: 0,
  hostilesNearby: 0,
  weaponId: 'pistol',
  weaponName: '9mm Tactical Pistol',
  ammo: 96,
  damageFlash: 0,
  wantedLevel: 0,
  wantedHeat: 0,
  wantedCooldown: 0,
  postcardsFound: 0,
  postcardsTotal: 12,
  radioOn: true,
  radioStation: 'Coast Road',
  radioStationIdx: 0,
  masterVolume: 0.72,
  musicVolume: 0.7,
  muted: false,
  stuntBanner: null,
  targetHud: null,
  story: {
    lifePathId: 'racer',
    lifeTitle: LIFE_PATHS.racer.title,
    levelNumber: 1,
    totalLevelsCompleted: 0,
    rankTitle: getPoliceRank(1),
    missionType: getPoliceMission(1, 'enforcer').type,
    enemiesRemaining: getPoliceMission(1, 'enforcer').enemyCount,
    enemiesTotal: getPoliceMission(1, 'enforcer').enemyCount,
    objectiveProgress: 0,
    objectiveTotal: getPoliceMission(1, 'enforcer').enemyCount,
    lastCompletedLevel: 0,
    lastCompletedTitle: '',
    lastMissionRewardCash: 0,
    chapterIndex: 0,
    chaptersTotal: TOTAL_POLICE_CAMPAIGN_LEVELS,
    completed: false,
    reputation: 0,
    chapterTitle: getPoliceMission(1, 'enforcer').title,
    objective: getPoliceMission(1, 'enforcer').objective,
    locationName: getPoliceMission(1, 'enforcer').locationName,
    targetX: getPoliceMission(1, 'enforcer').targetX,
    targetZ: getPoliceMission(1, 'enforcer').targetZ,
    distanceMeters: 104,
    bearingDeg: 0,
    pendingBeat: null,
  },
  minimap: {
    playerX: 8.5,
    playerZ: 6.5,
    heading: -0.4,
    vehicles: [],
    collectibles: [],
    enterables: [],
    enemies: [],
    waypoint: {
      x: LIFE_PATHS.racer.chapters[0].targetX,
      z: LIFE_PATHS.racer.chapters[0].targetZ,
    },
    routeWaypoints: [],
  },
  gamepad: {
    connected: false,
    name: null,
    leftX: 0,
    leftY: 0,
    rightX: 0,
    rightY: 0,
    ltValue: 0,
    rtValue: 0,
    buttons: createEmptyButtonsState(),
  },
};

function detectPhoneOrTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const narrow = window.innerWidth <= 1024;
  return coarse || narrow || 'ontouchstart' in window;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GhanaWorldEngine | null>(null);

  const autostart =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';

  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>('kwame');
  const [phase, setPhase] = useState<GamePhase>(autostart ? 'playing' : 'title');
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    phase: autostart ? 'playing' : 'title',
  });
  const [touchModePref, setTouchModePref] = useState<TouchModePref>(() => {
    try {
      const v = localStorage.getItem('ow.playWith');
      return v === 'on' || v === 'off' ? v : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [steerStyle, setSteerStyle] = useState<'wheel' | 'arrows'>(() => {
    try {
      return localStorage.getItem('ow.steerStyle') === 'arrows' ? 'arrows' : 'wheel';
    } catch {
      return 'wheel';
    }
  });
  const [controlSize, setControlSize] = useState<'normal' | 'large' | 'xl'>(() => {
    try {
      const v = localStorage.getItem('ow.controlSize');
      return v === 'normal' || v === 'xl' ? v : 'large';
    } catch {
      return 'large';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ow.steerStyle', steerStyle);
      localStorage.setItem('ow.controlSize', controlSize);
      localStorage.setItem('ow.playWith', touchModePref);
    } catch {
      // private mode
    }
  }, [steerStyle, controlSize, touchModePref]);
  const [isAutoTouch, setIsAutoTouch] = useState<boolean>(detectPhoneOrTouchViewport);
  const [activeTutorial, setActiveTutorial] = useState<TutorialModeId | null>(null);
  const [bootLoading, setBootLoading] = useState<boolean>(true);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootError, setBootError] = useState<unknown>(null);
  // shown by the Safety screen, like any other failure to draw
  if (bootError) throw bootError;
  const [transitionLoader, setTransitionLoader] = useState<{
    title: string;
    subtitle: string;
    backdrop: LoaderBackdropKind;
  } | null>(null);
  const transitionTimersRef = useRef<number[]>([]);
  const transitionTurn = useRef(0);
  const [viewportRect, setViewportRect] = useState<{ top: number; height: number; width: number }>(() => {
    if (typeof window === 'undefined') return { top: 0, height: 800, width: 1280 };
    const vv = window.visualViewport;
    return {
      top: Math.round(vv?.offsetTop ?? 0),
      height: Math.round(vv?.height ?? window.innerHeight),
      width: Math.round(window.innerWidth),
    };
  });
  const mainRef = useRef<HTMLElement | null>(null);

  const showTouchControls = touchModePref === 'on' || (touchModePref === 'auto' && isAutoTouch);
  // Phones are landscape-only: held upright or rotation-locked, the whole game is drawn sideways
  const isPhoneTouch =
    typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches ?? false);
  const forceLandscape = isAutoTouch && isPhoneTouch && viewportRect.height > viewportRect.width * 1.05;
  useEffect(() => {
    setForcedLandscape(mainRef.current, forceLandscape, viewportRect.top);
  }, [forceLandscape, viewportRect]);

  // Phones play sideways: on the first tap, go fullscreen and lock to landscape where the browser allows it
  useEffect(() => {
    if (!isAutoTouch) return;
    const goLandscape = () => {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
      const lock = () => {
        const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        o?.lock?.('landscape').catch(() => undefined);
      };
      try {
        if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(lock, lock);
        else lock();
      } catch {
        lock();
      }
    };
    window.addEventListener('pointerdown', goLandscape, { once: true });
    return () => window.removeEventListener('pointerdown', goLandscape);
  }, [isAutoTouch]);

  useEffect(() => {
    return () => {
      for (const id of transitionTimersRef.current) clearTimeout(id);
      transitionTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    let timers: number[] = [];
    const updateViewport = () => {
      setIsAutoTouch(detectPhoneOrTouchViewport());
      if (window.scrollY !== 0) window.scrollTo(0, 0);
      const vv = window.visualViewport;
      const width = Math.round(window.innerWidth);
      const height = Math.max(240, Math.round(vv?.height ?? window.innerHeight));
      // A phone's own keyboard makes the page shorter, not the screen: the game keeps its shape under it
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement && el.type === 'text';
      setViewportRect((prev) =>
        typing && width === prev.width && height < prev.height
          ? prev
          : { top: Math.round(vv?.offsetTop ?? 0), height, width },
      );
    };
    const handleSettledViewport = () => {
      updateViewport();
      for (const id of timers) clearTimeout(id);
      timers = [
        window.setTimeout(updateViewport, 120),
        window.setTimeout(updateViewport, 340),
      ];
    };
    updateViewport();
    window.addEventListener('resize', handleSettledViewport);
    window.addEventListener('orientationchange', handleSettledViewport);
    window.addEventListener('focusout', handleSettledViewport);
    window.visualViewport?.addEventListener('resize', handleSettledViewport);
    window.visualViewport?.addEventListener('scroll', updateViewport);
    return () => {
      for (const id of timers) clearTimeout(id);
      window.removeEventListener('resize', handleSettledViewport);
      window.removeEventListener('orientationchange', handleSettledViewport);
      window.removeEventListener('focusout', handleSettledViewport);
      window.visualViewport?.removeEventListener('resize', handleSettledViewport);
      window.visualViewport?.removeEventListener('scroll', updateViewport);
    };
  }, []);

  // Every button in the menus makes a sound; Settings can turn them off
  useEffect(() => {
    setUiSoundPlayer((kind) => engineRef.current?.playUi(kind));
    const stop = listenForButtons();
    return () => {
      stop();
      setUiSoundPlayer(null);
    };
  }, []);

  useEffect(() => {
    document.body.dataset.state = phase;
    document.body.dataset.mode = hud.mode;
    document.body.dataset.realm = hud.realm;
    document.body.dataset.district = hud.district;
    document.body.dataset.character = hud.characterId;
    document.body.dataset.life = hud.story.lifePathId;
    document.body.dataset.chapter = String(hud.story.chapterIndex + 1);
    document.body.dataset.weapon = hud.weaponId;
    document.body.dataset.kills = String(hud.kills);
    document.body.dataset.touch = showTouchControls ? 'on' : 'off';
  }, [phase, hud.mode, hud.realm, hud.district, hud.characterId, hud.story.lifePathId, hud.story.chapterIndex, hud.weaponId, hud.kills, showTouchControls]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GhanaWorldEngine(
      mount,
      (snap) => setHud(snap),
      (nextPhase) => setPhase(nextPhase),
      autostart ? 'playing' : 'title',
    );
    let shown = 0;
    void engine
      .start((done) => {
        const pct = Math.floor(done * 100);
        if (pct !== shown) setBootProgress((shown = pct));
      })
      .then(async (ready) => {
        if (!ready) return;
        // The phone closed the page in the middle of a game: carry on from there, paused
        const resume = autostart ? null : takeResume();
        if (resume) {
          await engine.prepareLevel(resume.level, resume.lifePathId as Parameters<GhanaWorldEngine['prepareLevel']>[1]);
          if (engine.isGone) return;
        }
        engineRef.current = engine;
        if (resume) {
          setSelectedCharacter(resume.characterId as CharacterId);
          engine.resumeAfterCrash(resume);
        }
        if (import.meta.env.DEV) (window as unknown as { __engine?: GhanaWorldEngine }).__engine = engine;
        setBootLoading(false);
        void startOffline();
      })
      .catch((e) => setBootError(e));

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runWithTransitionLoader = (
    meta: { title: string; subtitle: string; backdrop: LoaderBackdropKind },
    action: () => void,
    prepare?: () => Promise<void> | undefined,
  ) => {
    for (const id of transitionTimersRef.current) clearTimeout(id);
    transitionTimersRef.current = [];
    setTransitionLoader(meta);
    const turn = ++transitionTurn.current;
    // let the loading screen appear, put the new place up behind it, then go there
    const execId = window.setTimeout(async () => {
      try {
        await prepare?.();
      } finally {
        if (turn === transitionTurn.current) {
          action();
          transitionTimersRef.current = [window.setTimeout(() => setTransitionLoader(null), 260)];
        }
      }
    }, 60);
    transitionTimersRef.current = [execId];
  };

  const handleStartCharacter = (charId: CharacterId) => {
    setSelectedCharacter(charId);
    const prof = CHARACTER_PROFILES[charId];
    runWithTransitionLoader(
      {
        title: prof.name,
        subtitle: prof.role,
        backdrop: 'splash',
      },
      () => engineRef.current?.selectCharacter(charId, true),
      () => engineRef.current?.prepareCharacter(charId),
    );
  };

  const handleSwitchCharacter = (charId: CharacterId, restartStory: boolean) => {
    setSelectedCharacter(charId);
    if (restartStory) {
      const prof = CHARACTER_PROFILES[charId];
      runWithTransitionLoader(
        {
          title: `Starting over as ${prof.alias}`,
          subtitle: 'Back to mission 1',
          backdrop: 'splash',
        },
        () => engineRef.current?.selectCharacter(charId, true),
      () => engineRef.current?.prepareCharacter(charId),
      );
      return;
    }
    engineRef.current?.selectCharacter(charId, false);
  };

  const handleStartTutorial = (tutorialMode: TutorialModeId) => {
    const labelMap: Record<TutorialModeId, { title: string; subtitle: string; backdrop: LoaderBackdropKind }> = {
      'patrol-combat': {
        title: 'Fighting lesson',
        subtitle: 'Move, run, change weapon and take someone down',
        backdrop: 'police',
      },
      'driving-pursuit': {
        title: 'Driving lesson',
        subtitle: 'Take a police car, drift it and use the siren',
        backdrop: 'splash',
      },
      'heist-dining': {
        title: 'Buildings lesson',
        subtitle: 'Go inside, use what is there and come back out',
        backdrop: 'city',
      },
    };
    runWithTransitionLoader(labelMap[tutorialMode], () => {
      setActiveTutorial(tutorialMode);
      engineRef.current?.startTutorialMode(tutorialMode);
    });
  };

  const handleTravelSpace = (dest: WorldRealm, cityId?: string) => {
    // Space travel is always flown in real time (launch, coast, landing) — no loading screen teleport
    engineRef.current?.travelToSpaceRealm(dest, cityId);
  };

  const handleLaunchRocket = (dest: WorldRealm) => {
    engineRef.current?.launchRocketTo(dest);
  };

  const handleFastTravelCity = (cityId: string) => {
    if (cityId === 'iss') {
      handleTravelSpace('iss');
      return;
    }
    const moonCity = MOON_CITIES.find((c) => c.id === cityId);
    if (moonCity) {
      handleTravelSpace('moon', cityId);
      return;
    }
    const city = WORLD_CITIES.find((c) => c.id === cityId);
    runWithTransitionLoader(
      {
        title: city?.name ?? cityId,
        subtitle: city?.country ?? 'Ghana',
        backdrop: 'city',
      },
      () => engineRef.current?.fastTravelToCity(cityId),
      () => engineRef.current?.prepareCity(cityId),
    );
  };

  /** On to a mission, with its corner of the world put up behind the loading screen. */
  const goToLevel = (lvl: number, begin: () => void) =>
    runWithTransitionLoader(
      { title: getCampaignMission(lvl).title, subtitle: getCampaignMission(lvl).brief, backdrop: 'police' },
      begin,
      () => engineRef.current?.prepareLevel(lvl),
    );

  const handleTogglePause = () => {
    engineRef.current?.setPhase(phase === 'paused' ? 'playing' : 'paused');
  };

  const handleCycleTime = (tod?: TimeOfDay) => {
    engineRef.current?.cycleTimeOfDay(tod);
  };

  const canInteractTouch = Boolean(
    hud.enterableBuildingName ||
      hud.nearbyTraderName ||
      hud.nearbySpaceDestPrompt ||
      hud.interior ||
      hud.nearbyPetName ||
      hud.nearbyAirportName,
  );
  const interactTouchLabel = hud.interior
    ? hud.interior.nearZone === 'exit' || hud.interior.atExitDoor
      ? 'Exit'
      : hud.interior.nearZone === 'vault'
        ? 'Crack'
        : hud.interior.nearZone === 'eat'
          ? 'Eat'
          : hud.interior.nearZone === 'relax'
            ? 'Relax'
            : 'Use'
    : hud.nearbySpaceDestPrompt
      ? /Quest|Spacewalk/.test(hud.district)
        ? 'Airlock'
        : 'Leave'
      : hud.nearbyAirportName
        ? 'Fly'
        : hud.enterableBuildingName
        ? 'Enter'
        : hud.nearbyPetName && !hud.nearbyTraderName
          ? 'Adopt'
          : 'Talk';

  return (
    <main
      ref={mainRef}
      data-game-root
      className={forceLandscape ? 'fixed overflow-hidden bg-night' : 'fixed inset-x-0 overflow-hidden bg-night'}
      style={
        forceLandscape
          ? {
              top: `${viewportRect.top}px`,
              left: `${viewportRect.width}px`,
              width: `${viewportRect.height}px`,
              height: `${viewportRect.width}px`,
              transform: 'rotate(90deg)',
              transformOrigin: 'top left',
            }
          : { top: `${viewportRect.top}px`, height: `${viewportRect.height}px` }
      }
    >
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} data-testid="ghana-canvas-container" className="w-full h-full touch-none" />

      {(!bootLoading || bootProgress >= 97) && (phase === 'title' || phase === 'paused') && (
        <GameMenuHub
          mode={phase}
          hud={hud}
          selectedCharacter={selectedCharacter}
          touchModePref={touchModePref}
          steerStyle={steerStyle}
          controlSize={controlSize}
          onChangeSteerStyle={setSteerStyle}
          onChangeControlSize={setControlSize}
          onStartCharacter={handleStartCharacter}
          onSwitchCharacter={handleSwitchCharacter}
          onStartLevel={(lvl) => {
            runWithTransitionLoader(
              {
                title: getCampaignMission(lvl).title,
                subtitle: getCampaignMission(lvl).brief,
                backdrop: 'police',
              },
              () => {
                setActiveTutorial(null);
                engineRef.current?.startPoliceLevel(lvl);
              },
              () => engineRef.current?.prepareLevel(lvl),
            );
          }}
          onStartTutorial={handleStartTutorial}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRespawn={() => engineRef.current?.respawnAtBeach()}
          onRetryMission={() => engineRef.current?.retryMission()}
          onFastTravel={handleFastTravelCity}
          onTravelSpace={handleTravelSpace}
          onOpenMap={() => engineRef.current?.toggleMap()}
          onPlanFlight={() => {
            engineRef.current?.setPhase('playing');
            engineRef.current?.planFlight();
          }}
          onResetProgress={() => engineRef.current?.resetProgress()}
          onSelectWeapon={(wId) => engineRef.current?.selectWeapon(wId)}
          onApplyRespray={(hex) => engineRef.current?.applyVehicleRespray(hex)}
          onSetGraphicsQuality={(q) => engineRef.current?.setGraphicsQuality(q)}
          onSetShadowsEnabled={(en) => engineRef.current?.setShadowsEnabled(en)}
          onSetBlood={(on) => engineRef.current?.setBlood(on)}
          onSetCameraMode={(m) => engineRef.current?.setCameraMode(m)}
          onSetCameraFov={(fov) => engineRef.current?.setCameraFov(fov)}
          onSetCameraSensitivity={(s) => engineRef.current?.setCameraSensitivity(s)}
          onCycleTime={handleCycleTime}
          onSetSteerSensitivity={(s) => engineRef.current?.setSteerSensitivity(s)}
          onSetUiSounds={(on) => engineRef.current?.setUiSounds(on)}
          onSetMasterVolume={(v) => engineRef.current?.setMasterVolume(v)}
          onSetMusicVolume={(v) => engineRef.current?.setMusicVolume(v)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleRadio={() => engineRef.current?.toggleRadio()}
          onSelectRadioStation={(idx) => engineRef.current?.selectRadioStation(idx)}
          onChangeTouchMode={setTouchModePref}
        />
      )}

      {(phase === 'playing' || phase === 'story-choice' || phase === 'mission-complete' || phase === 'gameover') && (
        <GameHud
          onAirTripView={() => engineRef.current?.toggleAirTripView()}
          onAirWarp={(on) => engineRef.current?.setAirWarp(on)}
          hud={hud}
          showTouchControls={showTouchControls}
          tutorialActive={Boolean(activeTutorial)}
          onSelectWeapon={(wId) => engineRef.current?.selectWeapon(wId)}
          onToggleMap={() => engineRef.current?.toggleMap()}
          onInteriorAction={(act) => engineRef.current?.interactInterior(act)}
          onTogglePause={handleTogglePause}
          onToggleTutorial={() => {
            if (activeTutorial) setActiveTutorial(null);
            else handleStartTutorial(hud.mode === 'driving' ? 'driving-pursuit' : 'patrol-combat');
          }}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onToggleRadio={() => engineRef.current?.toggleRadio()}
          onCycleRadioStation={() => engineRef.current?.cycleRadioStation()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleSiren={() => engineRef.current?.toggleVehicleSiren()}
          onToggleHeadlights={() => engineRef.current?.toggleVehicleHeadlights()}
          onToggleAutoHold={() => engineRef.current?.toggleFlightAutoHold()}
          onTriggerLanding={() => engineRef.current?.triggerAircraftLanding()}
          onHorn={() => engineRef.current?.triggerHorn()}
          onEnterExitVehicle={() => engineRef.current?.triggerEnterExitVehicle()}
          onUnlockTarget={() => engineRef.current?.unlockTarget()}
          onRespawn={() => engineRef.current?.respawnAtBeach()}
          onRetryMission={() => engineRef.current?.retryMission()}
          onSkipCine={() => engineRef.current?.skipCine()}
          onNextCine={() => engineRef.current?.nextCine()}
          onTravelSpace={handleTravelSpace}
          onLaunchRocket={handleLaunchRocket}
        />
      )}


      {phase === 'playing' && activeTutorial && !hud.spaceFlight && !hud.airTrip && (
        <TutorialOverlay
          tutorialMode={activeTutorial}
          hud={hud}
          showTouchControls={showTouchControls}
          onSelectTutorial={handleStartTutorial}
          onClose={() => setActiveTutorial(null)}
        />
      )}

      {hud.mapOpen && (
        <InteractiveMapModal
          hud={hud}
          onClose={() => engineRef.current?.toggleMap()}
          onFastTravel={handleFastTravelCity}
          onTravelSpace={handleTravelSpace}
          onSetWaypoint={(x, z) => engineRef.current?.setCustomWaypoint(x, z)}
          onPlanFlight={(cityId) => {
            engineRef.current?.planFlight(cityId);
            engineRef.current?.toggleMap();
          }}
        />
      )}

      {phase === 'story-choice' && (
        <StoryChoiceModal
          story={hud.story}
          onSelectChoice={(idx) => engineRef.current?.selectStoryChoice(idx)}
        />
      )}

      {phase === 'mission-complete' && (
        <MissionCompleteModal
          story={hud.story}
          onNext={() => (hud.story.pendingBeat ? engineRef.current?.continueAfterMission(true) : goToLevel(hud.story.levelNumber, () => engineRef.current?.continueAfterMission(true)))}
          onExplore={() => engineRef.current?.continueAfterMission()}
          onReplay={() => goToLevel(hud.story.lastCompletedLevel, () => engineRef.current?.startPoliceLevel(hud.story.lastCompletedLevel))}
        />
      )}

      {phase === 'playing' && hud.bookingAirportId && (
        <FlightBookingModal
          airportId={hud.bookingAirportId}
          destId={hud.bookingDestId}
          cash={hud.cash}
          onBook={(id) => engineRef.current?.bookFlight(id) ?? null}
          onClose={() => engineRef.current?.closeFlightBooking()}
        />
      )}

      {phase === 'playing' && showTouchControls && !hud.airTrip && !hud.story.cine && !hud.bookingAirportId && (
        <TouchControls
          onlyGas={Boolean(hud.spaceFlight)}
          mode={hud.mode}
          realm={hud.realm}
          isSwimming={hud.isSwimming}
          nearbyVehicleName={
            hud.ridingName ? `Get off ${hud.ridingName}` : hud.nearbyMountName ? `Ride ${hud.nearbyMountName}` : hud.nearbyVehicleName
          }
          nearbyVehicleNeedsKill={hud.nearbyVehicleNeedsKill && !hud.nearbyMountName && !hud.ridingName}
          nearbyVehicleIsAircraft={hud.nearbyVehicleIsAircraft}
          nearbyVehicleIsWatercraft={hud.nearbyVehicleIsWatercraft}
          nearbyVehicleIsSpacecraft={hud.nearbyVehicleIsSpacecraft}
          nearbyVehicleIsRocket={hud.nearbyVehicleIsRocket}
          canInteract={canInteractTouch}
          interactLabel={interactTouchLabel}
          weaponId={hud.weaponId}
          weaponName={hud.weaponName}
          ammo={hud.ammo}
          vehicleIsPolice={hud.vehicleIsPolice}
          vehicleIsAircraft={hud.vehicleIsAircraft}
          vehicleIsWatercraft={hud.vehicleIsWatercraft}
          vehicleIsSpacecraft={hud.vehicleIsSpacecraft}
          vehicleSpacecraftRole={hud.vehicleSpacecraftRole}
          rocketLaunching={hud.rocketLaunching}
          vehicleAutoHold={hud.vehicleAutoHold}
          vehicleLandingMode={hud.vehicleLandingMode}
          vehicleSirenOn={hud.vehicleSirenOn}
          vehicleHeadlightsOn={hud.vehicleHeadlightsOn}
          onWheelElement={(el) => engineRef.current?.setWheelElement(el)}
          onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onAction={(action, pressed) => engineRef.current?.setTouchAction(action, pressed)}
          onFire={(pressed) => engineRef.current?.setTouchFire(pressed)}
          onKick={() => engineRef.current?.triggerKick()}
          onCycleWeapon={() => engineRef.current?.cycleWeapon(1)}
          onEnterExitVehicle={() => engineRef.current?.triggerEnterExitVehicle()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onHorn={() => engineRef.current?.triggerHorn()}
          onToggleSiren={() => engineRef.current?.toggleVehicleSiren()}
          onToggleHeadlights={() => engineRef.current?.toggleVehicleHeadlights()}
          onToggleAutoHold={() => engineRef.current?.toggleFlightAutoHold()}
          onTriggerLanding={() => engineRef.current?.triggerAircraftLanding()}
          onLaunchRocket={handleLaunchRocket}
          steerStyle={steerStyle}
          controlScale={controlSize === 'normal' ? 1 : controlSize === 'xl' ? 1.3 : 1.15}
          autopilotOn={Boolean(hud.story.autopilot)}
          onToggleAutopilot={hud.story.canAutopilot ? () => engineRef.current?.toggleAutopilot() : undefined}
        />
      )}

      {(bootLoading || transitionLoader) && (
        <GameLoader
          variant={bootLoading ? 'boot' : 'transition'}
          title={
            bootLoading
              ? 'Getting the world ready'
              : transitionLoader?.title ?? 'Loading'
          }
          subtitle={
            bootLoading
              ? 'From Accra to the Moon'
              : transitionLoader?.subtitle ?? ''
          }
          progress={bootLoading ? bootProgress : undefined}
          backdrop={bootLoading ? 'splash' : transitionLoader?.backdrop ?? 'splash'}
        />
      )}
    </main>
  );
}
