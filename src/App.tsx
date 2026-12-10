import { useEffect, useRef, useState } from 'react';
import { GameHud, TouchModePref } from './components/GameHud';
import { StoryChoiceModal } from './components/StoryChoiceModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { LIFE_PATHS } from './game/storyData';
import type { GamePhase, HudSnapshot, LifePathId, TimeOfDay } from './game/types';
import { SolaraWorldEngine } from './game/WorldEngine';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'onfoot',
  district: 'Paloma Boulevard',
  timeOfDay: 'golden',
  cameraMode: 'chase-far',
  speedMph: 0,
  gear: 'N',
  vehicleName: null,
  nearbyVehicleName: null,
  enterableBuildingName: null,
  mapOpen: false,
  health: 100,
  armor: 50,
  stamina: 100,
  cash: 3500,
  kills: 0,
  comboCount: 0,
  hostilesNearby: 0,
  weaponId: 'pistol',
  weaponName: '9mm Tactical Pistol',
  ammo: 64,
  damageFlash: 0,
  wantedLevel: 0,
  wantedHeat: 0,
  wantedCooldown: 0,
  postcardsFound: 0,
  postcardsTotal: 12,
  radioOn: false,
  radioStation: 'Wave 104.2 Solara FM',
  muted: false,
  stuntBanner: null,
  story: {
    lifePathId: 'racer',
    lifeTitle: LIFE_PATHS.racer.title,
    chapterIndex: 0,
    chaptersTotal: LIFE_PATHS.racer.chapters.length,
    completed: false,
    reputation: 0,
    chapterTitle: LIFE_PATHS.racer.chapters[0].title,
    objective: LIFE_PATHS.racer.chapters[0].objective,
    locationName: LIFE_PATHS.racer.chapters[0].locationName,
    targetX: LIFE_PATHS.racer.chapters[0].targetX,
    targetZ: LIFE_PATHS.racer.chapters[0].targetZ,
    distanceMeters: 74,
    bearingDeg: 0,
    pendingBeat: null,
  },
  minimap: {
    playerX: 8.5,
    playerZ: 6.2,
    heading: -0.45,
    vehicles: [],
    collectibles: [],
    waypoint: {
      x: LIFE_PATHS.racer.chapters[0].targetX,
      z: LIFE_PATHS.racer.chapters[0].targetZ,
    },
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
  const engineRef = useRef<SolaraWorldEngine | null>(null);

  const autostart =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';

  const [selectedLife, setSelectedLife] = useState<LifePathId>('racer');
  const [phase, setPhase] = useState<GamePhase>(autostart ? 'playing' : 'title');
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    phase: autostart ? 'playing' : 'title',
  });
  const [touchModePref, setTouchModePref] = useState<TouchModePref>('auto');
  const [isAutoTouch, setIsAutoTouch] = useState<boolean>(detectPhoneOrTouchViewport);

  const showTouchControls = touchModePref === 'on' || (touchModePref === 'auto' && isAutoTouch);

  useEffect(() => {
    const updateAutoTouch = () => setIsAutoTouch(detectPhoneOrTouchViewport());
    window.addEventListener('resize', updateAutoTouch);
    return () => window.removeEventListener('resize', updateAutoTouch);
  }, []);

  // Sync body dataset attributes for clean state inspection
  useEffect(() => {
    document.body.dataset.state = phase;
    document.body.dataset.mode = hud.mode;
    document.body.dataset.district = hud.district;
    document.body.dataset.life = hud.story.lifePathId;
    document.body.dataset.chapter = String(hud.story.chapterIndex + 1);
    document.body.dataset.weapon = hud.weaponId;
    document.body.dataset.kills = String(hud.kills);
    document.body.dataset.touch = showTouchControls ? 'on' : 'off';
  }, [phase, hud.mode, hud.district, hud.story.lifePathId, hud.story.chapterIndex, hud.weaponId, hud.kills, showTouchControls]);

  // Mount WebGL scene once and keep callbacks decoupled
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new SolaraWorldEngine(
      mount,
      (snap) => setHud(snap),
      (nextPhase) => setPhase(nextPhase),
      autostart ? 'playing' : 'title',
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartLife = (lifeId: LifePathId) => {
    setSelectedLife(lifeId);
    engineRef.current?.startLifePath(lifeId);
  };

  const handleTogglePause = () => {
    engineRef.current?.setPhase(phase === 'paused' ? 'playing' : 'paused');
  };

  const handleCycleTime = (tod?: TimeOfDay) => {
    engineRef.current?.cycleTimeOfDay(tod);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-slate-950 touch-none">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} data-testid="solara-canvas-container" className="w-full h-full touch-none" />

      {phase === 'title' && (
        <TitleOverlay
          selectedLife={selectedLife}
          onSelectLife={setSelectedLife}
          onStart={handleStartLife}
        />
      )}

      {(phase === 'playing' || phase === 'paused' || phase === 'story-choice' || phase === 'gameover') && (
        <GameHud
          hud={hud}
          showTouchControls={showTouchControls}
          touchModePref={touchModePref}
          onChangeTouchMode={setTouchModePref}
          onSelectLifePath={handleStartLife}
          onSelectWeapon={(wId) => engineRef.current?.selectWeapon(wId)}
          onToggleMap={() => engineRef.current?.toggleMap()}
          onTogglePause={handleTogglePause}
          onCycleTime={handleCycleTime}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onToggleRadio={() => engineRef.current?.toggleRadio()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onRespawn={() => engineRef.current?.respawnAtBeach()}
          onReturnTitle={() => engineRef.current?.setPhase('title')}
        />
      )}

      {phase === 'story-choice' && (
        <StoryChoiceModal
          story={hud.story}
          onSelectChoice={(idx) => engineRef.current?.selectStoryChoice(idx)}
        />
      )}

      {phase === 'playing' && showTouchControls && (
        <TouchControls
          mode={hud.mode}
          nearbyVehicleName={hud.nearbyVehicleName}
          weaponId={hud.weaponId}
          weaponName={hud.weaponName}
          ammo={hud.ammo}
          onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onAction={(action, pressed) => engineRef.current?.setTouchAction(action, pressed)}
          onFire={(pressed) => engineRef.current?.setTouchFire(pressed)}
          onCycleWeapon={() => engineRef.current?.cycleWeapon(1)}
          onEnterExitVehicle={() => engineRef.current?.triggerEnterExitVehicle()}
          onHorn={() => engineRef.current?.triggerHorn()}
        />
      )}
    </main>
  );
}
