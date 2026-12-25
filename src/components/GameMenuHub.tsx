import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  History,
  Lock,
  Car,
  Compass,
  Crosshair,
  Gamepad2,
  Globe,
  GraduationCap,
  MapPin,
  Minus,
  Monitor,
  Navigation,
  Orbit,
  Paintbrush,
  Play,
  Plus,
  Radio,
  Rocket,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Sun,
  Swords,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import openWorldSplash from '../assets/images/open_world_splash_1796998020886.jpg';
import cardCityHeist from '../assets/images/card_city_heist_1796998020445.jpg';
import cardPolicePatrol from '../assets/images/card_police_patrol_1796998021841.jpg';
import type { GamepadMenuAction } from '../game/gamepad';
import { CharacterPreview3D } from './CharacterPreview3D';
import { GameLogo, GameEmblem } from './GameLogo';
import { PauseScreen } from './PauseScreen';
import type { TouchModePref } from './GameHud';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { GHANA_STATION_NAMES } from '../game/audio';
import {
  CHARACTER_ORDER,
  CHARACTER_PROFILES,
  LIFE_PATHS,
  TOTAL_POLICE_CAMPAIGN_LEVELS,
} from '../game/storyData';
import { getCampaignMission } from '../game/campaign';
import { loadProgress } from '../game/progress';
import { TUTORIAL_MODES } from '../game/tutorialData';
import type {
  CameraMode,
  CharacterId,
  GraphicsQuality,
  HudSnapshot,
  TimeOfDay,
  TutorialModeId,
  WeaponId,
  WorldRealm,
} from '../game/types';
import { GHANA_CITIES, MOON_CITIES, VEHICLE_SPECS, WEAPON_ORDER, WEAPON_SPECS, WORLD_CITIES } from '../game/worldLogic';

export type HubPageId = 'play' | 'missions' | 'loadout' | 'cities' | 'settings';
export type LoadoutSubTab = 'operators' | 'armory' | 'garage';
export type SettingsTabId = 'controls' | 'graphics' | 'audio' | 'career';

interface GameMenuHubProps {
  mode: 'title' | 'paused';
  hud: HudSnapshot;
  selectedCharacter: CharacterId;
  touchModePref: TouchModePref;
  steerStyle: 'wheel' | 'arrows';
  controlSize: 'normal' | 'large' | 'xl';
  initialPage?: HubPageId;
  onRegisterGamepadMenuAction?: (handler: ((action: GamepadMenuAction) => void) | null) => void;
  onStartCharacter: (charId: CharacterId) => void;
  onSwitchCharacter: (charId: CharacterId, restartStory: boolean) => void;
  onStartLevel: (level: number) => void;
  onStartTutorial: (tutorialMode: TutorialModeId) => void;
  onResume: () => void;
  onRespawn: () => void;
  onFastTravel: (cityId: string) => void;
  onTravelSpace: (dest: WorldRealm, cityId?: string) => void;
  onOpenMap: () => void;
  onPlanFlight?: () => void;
  onResetProgress?: () => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onApplyRespray: (colorHex: number) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onSetShadowsEnabled: (enabled: boolean) => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onSetCameraFov: (fov: number) => void;
  onSetCameraSensitivity: (sens: number) => void;
  onCycleTime: (tod?: TimeOfDay) => void;
  onSetMasterVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleRadio: () => void;
  onSelectRadioStation: (idx: number) => void;
  onChangeTouchMode: (pref: TouchModePref) => void;
  onChangeSteerStyle: (style: 'wheel' | 'arrows') => void;
  onChangeControlSize: (size: 'normal' | 'large' | 'xl') => void;
}

const CITY_HIGHLIGHTS: Record<
  string,
  { subtitle: string; landmarks: string; enterables: string; color: string }
> = {
  accra: {
    subtitle: 'Capital Coast & Nightlife Core',
    landmarks: 'Osu Oxford St · Independence Arch · Makola Market · Labadi',
    enterables: 'Osu Armory · Bank of Ghana · Club Onyx · Osu Safehouse · Osu Jollof Restaurant',
    color: '#facc15',
  },
  kumasi: {
    subtitle: 'Ashanti Royal & Trade Metropolis',
    landmarks: 'Adum Central · Kejetia Market · Manhyia Palace',
    enterables: 'Kejetia Armory · Ashanti Trust Bank · Kejetia Royal Restaurant · Palace Safehouse',
    color: '#10b981',
  },
  tamale: {
    subtitle: 'Northern Savanna Plains Hub',
    landmarks: 'Tamale Central · Red-Earth Boulevards · Savanna Gates',
    enterables: 'Tamale Armory · Tamale Savanna Restaurant · Savanna Lodge · Northern Garage',
    color: '#ea580c',
  },
  takoradi: {
    subtitle: 'Western Harbour & Market Circle',
    landmarks: 'Market Circle · Harbour Rail Yard · Oil Coast',
    enterables: 'Takoradi Armory · Takoradi Harbour Restaurant · Western Garage',
    color: '#38bdf8',
  },
  tema: {
    subtitle: 'Heavy Port & Industrial Corridor',
    landmarks: 'Tema Motorway · Container Gantries · Volta Approaches',
    enterables: 'Tema Port Armory · Tema Waterfront Restaurant · Tema Garage',
    color: '#94a3b8',
  },
  aburi: {
    subtitle: 'Emerald Highland Ridge & Volta Vista',
    landmarks: 'Adomi Arch Bridge · Botanical Gardens · Ridge Winding Roads',
    enterables: 'Aburi Retreat Safehouse · Aburi Ridge Restaurant',
    color: '#22c55e',
  },
};

const RESPRAY_SWATCHES: Array<{ name: string; hex: number; css: string }> = [
  { name: 'Champion Gold', hex: 0xf59e0b, css: '#f59e0b' },
  { name: 'Emerald Coast', hex: 0x10b981, css: '#10b981' },
  { name: 'Crimson Star', hex: 0xe11d48, css: '#e11d48' },
  { name: 'Atlantic Cyan', hex: 0x06b6d4, css: '#06b6d4' },
  { name: 'Pearl White', hex: 0xf8fafc, css: '#f8fafc' },
  { name: 'Royal Violet', hex: 0x8b5cf6, css: '#8b5cf6' },
];

const LEVELS_PER_PAGE = 26;

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'golden', label: 'Sunset' },
  { id: 'noon', label: 'Midday' },
  { id: 'dawn', label: 'Dawn' },
  { id: 'night', label: 'Night' },
];

const CAMERA_OPTIONS: Array<{ id: CameraMode; label: string }> = [
  { id: 'chase-far', label: 'Chase Far' },
  { id: 'chase-close', label: 'Chase Close' },
  { id: 'hood', label: 'Hood Cam' },
  { id: 'cinematic', label: 'Cinematic' },
];

const QUALITY_OPTIONS: Array<{ id: GraphicsQuality; label: string; note: string }> = [
  { id: 'fast', label: 'Fast 60FPS', note: 'No shadows, lighter resolution' },
  { id: 'balanced', label: 'Balanced', note: 'Crisp shadows & balanced draw distance' },
  { id: 'high', label: 'High Ultra', note: '2048px shadows & maximum horizon' },
];

const CONTROL_MODE_OPTIONS: Array<{ id: TouchModePref; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto Detect', desc: 'Keyboard+Mouse on PC, Touch on phones' },
  { id: 'gamepad', label: 'Desktop Gamepad', desc: 'On-screen console controller & analog sticks' },
  { id: 'off', label: 'Keyboard & Mouse', desc: 'Clean PC HUD + physical controller ready' },
  { id: 'on', label: 'Mobile Touch', desc: 'Joystick, pedals & fire buttons' },
];

const HEADGEAR_LABELS: Record<string, string> = {
  none: 'Bare Head',
  cap: 'Street Cap',
  headwrap: 'Kente Headwrap',
  beret: 'Enforcer Beret',
  kufi: 'Northern Kufi',
  crown: 'Royal Gold Crown',
  helmet: 'Aero Street Helmet',
  hood: 'Tactical Hood',
};

const OUTFIT_LABELS: Record<string, string> = {
  jacket: 'Street Jacket',
  tactical: 'Tactical Vest',
  'kente-robe': 'Royal Kente Robe',
  tunic: 'Savanna Tunic',
  hoodie: 'Nightlife Hoodie',
  'racing-suit': 'Motorsport Suit',
};

const StatBar: React.FC<{ label: string; value: number; max?: number; barClass: string }> = ({
  label,
  value,
  max = 100,
  barClass,
}) => {
  const pct = Math.max(8, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
        <span>{label}</span>
        <span className="font-mono-tabular font-semibold text-white">{value}</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const GameMenuHub: React.FC<GameMenuHubProps> = ({
  mode,
  hud,
  selectedCharacter,
  touchModePref,
  steerStyle,
  controlSize,
  initialPage = 'play',
  onRegisterGamepadMenuAction,
  onStartCharacter,
  onSwitchCharacter,
  onStartLevel,
  onStartTutorial,
  onResume,
  onRespawn,
  onFastTravel,
  onTravelSpace,
  onOpenMap,
  onPlanFlight,
  onResetProgress,
  onSelectWeapon,
  onApplyRespray,
  onSetGraphicsQuality,
  onSetShadowsEnabled,
  onSetCameraMode,
  onSetCameraFov,
  onSetCameraSensitivity,
  onCycleTime,
  onSetMasterVolume,
  onToggleMute,
  onToggleRadio,
  onSelectRadioStation,
  onChangeTouchMode,
  onChangeSteerStyle,
  onChangeControlSize,
}) => {
  const [activePage, setActivePage] = useState<HubPageId>(initialPage);
  const [loadoutTab, setLoadoutTab] = useState<LoadoutSubTab>('operators');
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('controls');
  const [inspectedCharId, setInspectedCharId] = useState<CharacterId>(
    mode === 'paused' ? hud.characterId : selectedCharacter,
  );
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>(
    CHARACTER_PROFILES[mode === 'paused' ? hud.characterId : selectedCharacter].starterWeapon,
  );
  const [showArmorPreview, setShowArmorPreview] = useState<boolean>(false);
  const [citySearch, setCitySearch] = useState<string>('');
  const [cityBiomeFilter, setCityBiomeFilter] = useState<
    'all' | 'global' | 'spaceports' | 'coast' | 'forest' | 'volta' | 'savanna'
  >('all');
  // Saved on this device: which missions are passed and when
  const progress = useMemo(() => loadProgress(), [hud.story.totalLevelsCompleted, hud.story.unlockedLevel, mode]);
  const unlockedLevel = Math.max(1, hud.story.unlockedLevel ?? progress.unlockedLevel);
  const passedLevels = useMemo(() => new Set(progress.history.map((r) => r.level)), [progress]);
  const fmtTime = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
  const [customLevel, setCustomLevel] = useState<number>(
    Math.min(TOTAL_POLICE_CAMPAIGN_LEVELS, Math.max(1, hud.story.levelNumber)),
  );
  const [levelPage, setLevelPage] = useState<number>(
    Math.floor((Math.min(TOTAL_POLICE_CAMPAIGN_LEVELS, Math.max(1, hud.story.levelNumber)) - 1) / LEVELS_PER_PAGE),
  );

  useEffect(() => {
    const level = Math.min(TOTAL_POLICE_CAMPAIGN_LEVELS, Math.max(1, hud.story.levelNumber));
    setCustomLevel(level);
    setLevelPage(Math.floor((level - 1) / LEVELS_PER_PAGE));
  }, [hud.story.levelNumber]);

  const selectLevel = (level: number) => {
    const boundedLevel = Math.min(unlockedLevel, TOTAL_POLICE_CAMPAIGN_LEVELS, Math.max(1, Math.floor(level)));
    setCustomLevel(boundedLevel);
    setLevelPage(Math.floor((boundedLevel - 1) / LEVELS_PER_PAGE));
  };
  const levelPageCount = Math.ceil(TOTAL_POLICE_CAMPAIGN_LEVELS / LEVELS_PER_PAGE);
  const firstLevelOnPage = levelPage * LEVELS_PER_PAGE + 1;
  const lastLevelOnPage = Math.min(TOTAL_POLICE_CAMPAIGN_LEVELS, firstLevelOnPage + LEVELS_PER_PAGE - 1);
  const levelsOnPage = Array.from(
    { length: lastLevelOnPage - firstLevelOnPage + 1 },
    (_, index) => firstLevelOnPage + index,
  );

  const inspectedProfile = CHARACTER_PROFILES[inspectedCharId];
  const inspectedPath = LIFE_PATHS[inspectedProfile.lifePathId];

  const vehicleRows = useMemo(() => Object.values(VEHICLE_SPECS), []);
  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    return WORLD_CITIES.filter((c) => {
      const biomeOk =
        cityBiomeFilter === 'all'
          ? true
          : cityBiomeFilter === 'global'
            ? (c.country ?? 'Ghana') !== 'Ghana'
            : cityBiomeFilter === 'spaceports'
              ? Boolean(c.isSpaceport)
              : c.biome === cityBiomeFilter;
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.country ?? '').toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q);
      return biomeOk && qOk;
    });
  }, [citySearch, cityBiomeFilter]);

  const pages: Array<{ id: HubPageId; label: string; shortLabel: string; icon: React.ReactNode }> = useMemo(
    () => [
      { id: 'play', label: 'Lobby', shortLabel: 'Lobby', icon: <Play className="w-4 h-4" /> },
      { id: 'missions', label: 'Missions', shortLabel: 'Ops', icon: <Swords className="w-4 h-4" /> },
      { id: 'loadout', label: 'Loadout', shortLabel: 'Loadout', icon: <Users className="w-4 h-4" /> },
      { id: 'cities', label: `World (${GHANA_CITIES.length})`, shortLabel: 'World', icon: <MapPin className="w-4 h-4" /> },
      { id: 'settings', label: 'Settings', shortLabel: 'System', icon: <Sliders className="w-4 h-4" /> },
    ],
    [],
  );

  // Console-style front end shown on the title screen before the full hub.
  const [frontEnd, setFrontEnd] = useState<boolean>(mode === 'title' && initialPage === 'play');
  const [frontIdx, setFrontIdx] = useState<number>(0);
  // In-game pause: a game-style pause screen first, the full hub pages behind it
  const [pauseFront, setPauseFront] = useState<boolean>(mode === 'paused');
  const pauseNavRef = React.useRef<((a: 'up' | 'down' | 'confirm' | 'back') => void) | null>(null);
  const handleInspectCharacter = (id: CharacterId) => {
    setInspectedCharId(id);
    setPreviewWeapon(CHARACTER_PROFILES[id].starterWeapon);
  };

  const handlePrimaryDeploy = () => {
    if (mode === 'title') {
      onStartCharacter(inspectedCharId);
    } else if (inspectedCharId !== hud.characterId) {
      onSwitchCharacter(inspectedCharId, false);
      onResume();
    } else {
      onResume();
    }
  };

  // Wire physical/virtual gamepad menu navigation (LB/RB switches pages, A/Start deploys, B returns)
  useEffect(() => {
    if (!onRegisterGamepadMenuAction) return;
    const handler = (action: GamepadMenuAction) => {
      if (!action) return;
      if (mode === 'paused' && pauseFront) {
        if (action === 'up' || action === 'down' || action === 'confirm' || action === 'back') pauseNavRef.current?.(action);
        return;
      }
      if (action === 'prevTab' || action === 'nextTab') {
        setActivePage((curr) => {
          const idx = pages.findIndex((p) => p.id === curr);
          const nextIdx =
            action === 'nextTab'
              ? (idx + 1) % pages.length
              : (idx - 1 + pages.length) % pages.length;
          return pages[nextIdx].id;
        });
      } else if (action === 'confirm') {
        handlePrimaryDeploy();
      } else if (action === 'back') {
        if (mode === 'paused') setPauseFront(true);
        else if (activePage !== 'play') setActivePage('play');
      } else if (action === 'left' || action === 'right') {
        const idx = CHARACTER_ORDER.indexOf(inspectedCharId);
        const nextIdx =
          action === 'right'
            ? (idx + 1) % CHARACTER_ORDER.length
            : (idx - 1 + CHARACTER_ORDER.length) % CHARACTER_ORDER.length;
        handleInspectCharacter(CHARACTER_ORDER[nextIdx]);
      }
    };
    onRegisterGamepadMenuAction(handler);
    return () => onRegisterGamepadMenuAction(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterGamepadMenuAction, pages, activePage, inspectedCharId, mode, hud.characterId, pauseFront]);

  const settingsTabs: Array<{ id: SettingsTabId; label: string; icon: React.ReactNode }> = [
    { id: 'controls', label: 'Controls & Gamepad', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'graphics', label: 'Graphics & Camera', icon: <Monitor className="w-4 h-4" /> },
    { id: 'audio', label: 'Audio & Radio', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'career', label: 'Career Dossier', icon: <Award className="w-4 h-4" /> },
  ];

  const tutorialArtByIndex = [cardPolicePatrol, openWorldSplash, cardCityHeist];
  const primaryBtnLabel =
    mode === 'title'
      ? `Play as ${inspectedProfile.alias}`
      : inspectedCharId !== hud.characterId
        ? `Deploy as ${inspectedProfile.alias}`
        : 'Resume Game';

  const showFrontEnd = mode === 'title' && frontEnd;
  const cycleCharacter = (dir: 1 | -1) => {
    const idx = CHARACTER_ORDER.indexOf(inspectedCharId);
    handleInspectCharacter(CHARACTER_ORDER[(idx + dir + CHARACTER_ORDER.length) % CHARACTER_ORDER.length]);
  };
  const frontItems: Array<{ id: string; label: string; sub: string; run: () => void }> = [
    { id: 'story', label: 'Story Mode', sub: `Chapter ${hud.story.levelNumber} · ${hud.story.rankTitle}`, run: handlePrimaryDeploy },
    { id: 'missions', label: 'Missions', sub: 'Black Star Odyssey · Accra to the Moon', run: () => { setFrontEnd(false); setActivePage('missions'); } },
    { id: 'characters', label: 'Characters', sub: 'Choose your protagonist & loadout', run: () => { setFrontEnd(false); setActivePage('loadout'); setLoadoutTab('operators'); } },
    { id: 'world', label: 'World Atlas', sub: `${GHANA_CITIES.length} real cities on one Earth`, run: () => { setFrontEnd(false); setActivePage('cities'); } },
    { id: 'settings', label: 'Settings', sub: 'Controls, graphics, audio', run: () => { setFrontEnd(false); setActivePage('settings'); } },
  ];

  // Keyboard navigation for the front end (arrows / W-S, Enter, Q-E to change character).
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    if (!showFrontEnd) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowDown' || k === 's' || k === 'S') {
        setFrontIdx((i) => (i + 1) % frontItems.length);
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        setFrontIdx((i) => (i - 1 + frontItems.length) % frontItems.length);
      } else if (k === 'ArrowLeft' || k === 'q' || k === 'Q') {
        cycleCharacter(-1);
      } else if (k === 'ArrowRight' || k === 'e' || k === 'E') {
        cycleCharacter(1);
      } else if (k === 'Enter' || k === ' ') {
        frontItems[frontIdx]?.run();
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (mode === 'paused' && pauseFront) {
    return (
      <PauseScreen
        hud={hud}
        onResume={onResume}
        onOpenMap={onOpenMap}
        onPlanFlight={onPlanFlight}
        onRespawn={() => {
          onRespawn();
          onResume();
        }}
        onOpenPage={(page) => {
          setActivePage(page);
          if (page === 'loadout') setLoadoutTab('operators');
          setPauseFront(false);
        }}
        registerNav={(h) => {
          pauseNavRef.current = h;
        }}
      />
    );
  }

  if (showFrontEnd) {
    return (
      <div
        data-testid="game-menu-hub"
        className="absolute inset-0 z-30 overflow-hidden bg-[#05060a] pointer-events-auto select-none"
        role="dialog"
        aria-modal="true"
        aria-label="Open World main menu"
      >
        <img src={openWorldSplash} alt="" aria-hidden="true" className="menu-pan pointer-events-none absolute inset-0 w-full h-full object-cover opacity-80" />
        <div aria-hidden="true" className="menu-backdrop-vignette pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/90 to-transparent" />

        {/* Character stage (right) */}
        <div className="absolute right-0 top-[6%] bottom-[30%] md:bottom-[26%] w-full md:w-[48%] lg:w-[40%] opacity-40 md:opacity-100 [&_.pointer-events-none]:hidden">
          <CharacterPreview3D profile={inspectedProfile} weapon={previewWeapon} showArmor={showArmorPreview} />
        </div>
        <div className="hidden md:flex absolute right-6 lg:right-12 bottom-16 flex-col items-end text-right gap-1 pointer-events-auto">
          <div className="font-game uppercase text-xs tracking-[0.35em] text-amber-300/90">{inspectedProfile.role}</div>
          <div className="font-game font-extrabold uppercase text-4xl lg:text-5xl text-white leading-none drop-shadow-lg">{inspectedProfile.name}</div>
          <div className="font-game uppercase text-sm tracking-widest text-stone-300">“{inspectedProfile.alias}” · {inspectedProfile.hometown}</div>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" aria-label="Previous character" onClick={() => cycleCharacter(-1)} className="w-9 h-9 rounded-full border border-white/30 bg-black/40 hover:bg-amber-400 hover:text-black text-white font-bold cursor-pointer">‹</button>
            <span className="font-mono-tabular text-xs text-stone-300 w-12 text-center">
              {CHARACTER_ORDER.indexOf(inspectedCharId) + 1}/{CHARACTER_ORDER.length}
            </span>
            <button type="button" aria-label="Next character" onClick={() => cycleCharacter(1)} className="w-9 h-9 rounded-full border border-white/30 bg-black/40 hover:bg-amber-400 hover:text-black text-white font-bold cursor-pointer">›</button>
          </div>
        </div>

        {/* Logo + menu (left) */}
        <div className="relative z-10 h-full flex flex-col justify-between px-7 sm:px-14 lg:px-20 pt-[max(28px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
          <div className="flex items-start justify-between gap-4">
            <GameLogo size="lg" />
            <div className="flex items-center gap-2 shrink-0">
              <OfflineIndicator />
              <PWAInstallButton compact />
            </div>
          </div>

          <nav aria-label="Main menu" className="flex flex-col gap-1 sm:gap-2 [@media(max-height:520px)]:gap-0 pl-5 max-w-md">
            {frontItems.map((it, i) => {
              const active = i === frontIdx;
              return (
                <button
                  key={it.id}
                  type="button"
                  data-testid={`front-${it.id}`}
                  data-active={active ? 'true' : 'false'}
                  {...(i === 0 ? { 'data-start': 'true' } : {})}
                  onMouseEnter={() => setFrontIdx(i)}
                  onFocus={() => setFrontIdx(i)}
                  onClick={it.run}
                  className={`menu-item text-left cursor-pointer outline-none ${active ? 'text-white' : 'text-stone-400 hover:text-stone-200'}`}
                >
                  <div className={`font-game font-extrabold uppercase leading-none ${active ? 'text-4xl sm:text-5xl [@media(max-height:520px)]:text-3xl' : 'text-2xl sm:text-3xl [@media(max-height:520px)]:text-xl'} transition-all`}>
                    {it.label}
                  </div>
                  {active && <div className="mt-1 font-game uppercase text-xs sm:text-sm tracking-[0.2em] text-amber-300/90">{it.sub}</div>}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center justify-between gap-3 font-game uppercase text-xs sm:text-sm tracking-widest text-stone-300">
            <div className="press-start text-amber-200">Press Enter to {frontIdx === 0 ? `play as ${inspectedProfile.alias}` : 'select'}</div>
            <div className="hidden sm:flex items-center gap-4">
              <span><kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono-tabular text-[11px]">↑↓</kbd> Navigate</span>
              <span><kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono-tabular text-[11px]">Q E</kbd> Character</span>
              <span><kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono-tabular text-[11px]">Enter</kbd> Select</span>
              <span className="text-stone-500 normal-case tracking-normal">v3 · Whole-Earth build</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="game-menu-hub"
      className="absolute inset-0 z-30 flex flex-col bg-[#090a0e]/95 pointer-events-auto overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Open World Command Hub"
    >
      {/* Atmospheric Key Art Backdrop */}
      <img
        src={openWorldSplash}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${
          mode === 'title' ? 'opacity-28' : 'opacity-12'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(9,10,14,0.88) 0%, rgba(9,10,14,0.72) 44%, rgba(9,10,14,0.96) 100%)',
        }}
      />

      {/* TOP 3-ZONE CONSOLE RAIL */}
      <header className="relative z-10 shrink-0 border-b border-amber-400/20 bg-[#0d0f15]/95 px-3.5 sm:px-6 pt-[max(8px,env(safe-area-inset-top))] pb-2 landscape:pt-[max(5px,env(safe-area-inset-top))] landscape:pb-1.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Zone 1: Brand Lockup */}
          <div className="flex items-center gap-2.5 min-w-0">
            {(mode === 'title' || mode === 'paused') && (
              <button
                type="button"
                data-testid="hub-back-to-front"
                onClick={() => (mode === 'paused' ? setPauseFront(true) : setFrontEnd(true))}
                aria-label={mode === 'paused' ? 'Back to pause menu' : 'Back to main menu'}
                className="px-2 py-1.5 rounded-md border border-white/15 text-stone-300 hover:text-white hover:border-amber-400 text-xs font-game uppercase tracking-widest cursor-pointer shrink-0"
              >
                {mode === 'paused' ? '‹ Back' : '‹ Menu'}
              </button>
            )}
            <GameEmblem className="w-9 h-9 sm:w-10 sm:h-10 landscape:w-8 landscape:h-8 shrink-0" />
            <div className="min-w-0">
              <div className="font-game font-extrabold italic uppercase text-2xl sm:text-3xl landscape:text-xl text-white leading-none truncate logo-wordmark">
                Open World
              </div>
              <div className="text-[11px] landscape:hidden sm:landscape:block text-amber-300/90 font-medium truncate">
                {mode === 'title'
                  ? `${GHANA_CITIES.length} Cities · Real-Earth Map · Accra to the Moon`
                  : `Lvl ${hud.story.levelNumber} · ${hud.story.rankTitle} · ${hud.district}`}
              </div>
            </div>
          </div>

          {/* Zone 2: Desktop Single-Line Game Page Tabs */}
          <nav
            aria-label="Game Menu Sections"
            className="hidden sm:flex items-center gap-1 bg-[#141720] p-1 rounded-lg border border-white/10"
          >
            {hud.gamepad.connected && (
              <span className="hidden xl:inline-block px-1.5 text-[10px] font-mono-tabular font-bold text-stone-400">
                LB
              </span>
            )}
            {pages.map((p) => {
              const active = activePage === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`hub-tab-${p.id}`}
                  onClick={() => setActivePage(p.id)}
                  className={`px-3 py-1.5 lg:px-3.5 lg:py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-zinc-950 shadow-sm'
                      : 'text-stone-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {p.icon}
                  <span>{p.label}</span>
                </button>
              );
            })}
            {hud.gamepad.connected && (
              <span className="hidden xl:inline-block px-1.5 text-[10px] font-mono-tabular font-bold text-stone-400">
                RB
              </span>
            )}
          </nav>

          {/* Zone 3: Hardware Status + Primary Deploy CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {hud.gamepad.connected && (
              <button
                type="button"
                onClick={() => {
                  setActivePage('settings');
                  setSettingsTab('controls');
                }}
                title={`Controller Connected: ${hud.gamepad.name ?? 'Gamepad'}`}
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>{hud.gamepad.name ?? 'Gamepad'}</span>
              </button>
            )}
            <OfflineIndicator />
            <PWAInstallButton compact />
            {mode === 'paused' && (
              <button
                type="button"
                onClick={onOpenMap}
                className="hidden sm:flex px-3 py-2 rounded-md bg-[#181b24] hover:bg-white/15 border border-white/15 text-stone-100 text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden lg:inline">Map</span>
              </button>
            )}
            <button
              type="button"
              data-start="true"
              onClick={handlePrimaryDeploy}
              className="px-3.5 sm:px-4 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{primaryBtnLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN SCROLLABLE STAGE */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain px-3.5 sm:px-6 py-4 landscape:py-2.5">
        <div className="max-w-7xl mx-auto">
          {/* =============================================================== */}
          {/* PAGE 1: GAME LOBBY (3D Character Centerpiece + Dispatch Stack)  */}
          {/* =============================================================== */}
          {activePage === 'play' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              {/* Left 7 Cols: Interactive 3D Hero Stage + Quick Operator Strip */}
              <div className="lg:col-span-7 rounded-2xl bg-[#10121a]/95 border border-amber-400/25 overflow-hidden flex flex-col shadow-2xl">
                {/* Stage Top Header */}
                <div className="px-4 py-3 border-b border-white/10 bg-[#0d0f15] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      {mode === 'title' ? 'Featured Protagonist' : 'Active Field Operator'}
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl tracking-wider text-white leading-none mt-0.5 truncate">
                      {inspectedProfile.name}
                    </h1>
                    <p className="text-xs text-stone-300 truncate mt-0.5">
                      {inspectedProfile.role} · {inspectedProfile.hometown} · ₵
                      {(mode === 'paused' && inspectedCharId === hud.characterId
                        ? hud.cash
                        : inspectedProfile.startingCash
                      ).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowArmorPreview((v) => !v)}
                      className={`px-2.5 py-1.5 rounded text-[11px] font-semibold border flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                        showArmorPreview
                          ? 'bg-amber-400 border-amber-200 text-zinc-950'
                          : 'bg-white/5 border-white/15 text-stone-300'
                      }`}
                    >
                      <Shield className="w-3 h-3" />
                      <span>Armor</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('loadout');
                        setLoadoutTab('operators');
                      }}
                      className="px-2.5 py-1.5 rounded bg-[#181b24] hover:bg-white/15 border border-white/15 text-amber-300 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Full Loadout
                    </button>
                  </div>
                </div>

                {/* Live 3D Turntable Showcase */}
                <div className="relative h-[220px] landscape:h-[168px] sm:h-[290px] lg:h-[330px] w-full bg-gradient-to-b from-[#171b26] to-[#0a0c11]">
                  <CharacterPreview3D
                    profile={inspectedProfile}
                    weapon={previewWeapon}
                    showArmor={showArmorPreview}
                  />
                  {/* Peripheral Corner Spec Strip (No pill clutter, clean tabular) */}
                  <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#090a0e]/88 border border-white/10 text-[11px] flex items-center gap-2.5">
                    <span className="font-semibold text-white">HP {inspectedProfile.maxHealth}</span>
                    <span className="text-stone-500">·</span>
                    <span className="text-amber-300 font-semibold">Armor {inspectedProfile.startingArmor}</span>
                    <span className="text-stone-500">·</span>
                    <span className="text-emerald-300 font-semibold">
                      {WEAPON_SPECS[inspectedProfile.starterWeapon].name.split(' ')[0]}
                    </span>
                  </div>
                  <div className="pointer-events-none absolute bottom-2.5 right-3 text-[10px] font-medium text-stone-400">
                    Drag to inspect 3D model
                  </div>
                </div>

                {/* 8-Operator Quick Portrait Dock */}
                <div className="p-2.5 border-t border-white/10 bg-[#0d0f15] flex items-center gap-1.5 overflow-x-auto">
                  {CHARACTER_ORDER.map((id) => {
                    const prof = CHARACTER_PROFILES[id];
                    const selected = inspectedCharId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleInspectCharacter(id)}
                        className={`px-2.5 py-1.5 rounded-md border text-left transition-colors shrink-0 cursor-pointer flex items-center gap-2 ${
                          selected
                            ? 'bg-amber-400 border-amber-200 text-zinc-950'
                            : 'bg-[#141720] border-white/10 text-stone-200 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/30"
                          style={{ backgroundColor: `#${prof.shirtColor.toString(16).padStart(6, '0')}` }}
                        />
                        <span className="text-xs font-bold whitespace-nowrap">{prof.alias}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 5 Cols: Active Operation Ticket + Primary Actions */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="relative overflow-hidden rounded-2xl bg-[#12141b]/95 border border-amber-400/30 p-5 shadow-2xl flex flex-col justify-between gap-4">
                  <img
                    src={cardPolicePatrol}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-30"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(110deg, rgba(13,15,21,0.97) 0%, rgba(13,15,21,0.88) 60%, rgba(13,15,21,0.6) 100%)',
                    }}
                  />
                  <div className="relative z-10 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-widest">
                      <span className="text-amber-400">
                        {hud.story.actTitle ?? `Mission ${hud.story.levelNumber}`}
                      </span>
                      <span className="font-mono-tabular text-emerald-300">
                        {hud.story.rankTitle}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-3xl tracking-wider text-white leading-none">
                        {hud.story.chapterTitle}
                      </h2>
                      <p className="text-xs sm:text-sm text-stone-200 mt-1.5 leading-relaxed">
                        {hud.story.objective}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs">
                      <div className="p-2 rounded-lg bg-[#0d0f15]/90 border border-white/10">
                        <div className="text-[10px] uppercase text-stone-400">Sector</div>
                        <div className="font-semibold text-white truncate">{hud.story.locationName}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#0d0f15]/90 border border-white/10">
                        <div className="text-[10px] uppercase text-stone-400">Targets</div>
                        <div className="font-mono-tabular font-bold text-rose-400">
                          {hud.story.enemiesRemaining} Hostiles
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#0d0f15]/90 border border-white/10">
                        <div className="text-[10px] uppercase text-stone-400">Input</div>
                        <div className="font-semibold text-amber-300 truncate">
                          {hud.gamepad.connected
                            ? 'Gamepad'
                            : touchModePref === 'gamepad'
                              ? 'Virtual Pad'
                              : 'PC / Touch'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePrimaryDeploy}
                      className="w-full min-h-[46px] py-3 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {mode === 'title'
                          ? `Deploy to Street as ${inspectedProfile.alias}`
                          : 'Resume Mission'}
                      </span>
                    </button>

                    {mode === 'paused' && (
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={onRespawn}
                          className="py-2 px-2 rounded-md bg-[#181b24]/95 hover:bg-white/15 border border-white/12 text-stone-100 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Respawn</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSwitchCharacter(hud.characterId, true)}
                          className="py-2 px-2 rounded-md bg-[#181b24]/95 hover:bg-white/15 border border-white/12 text-stone-100 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                          <span>Reset Lvl 1</span>
                        </button>
                        <button
                          type="button"
                          onClick={onOpenMap}
                          className="py-2 px-2 rounded-md bg-[#181b24]/95 hover:bg-white/15 border border-white/12 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Map</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Secondary Quick Access Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setActivePage('missions')}
                    className="text-left rounded-xl bg-[#12141b]/95 hover:border-amber-400/50 border border-white/12 p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <Swords className="w-5 h-5 text-amber-400" />
                      <span className="text-[11px] font-mono-tabular text-stone-400">
                        250+ Levels
                      </span>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Missions &amp; Drills</div>
                      <div className="text-[11px] text-stone-400 mt-0.5">
                        Pick any contract level or launch interactive tutorials.
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('settings');
                      setSettingsTab('controls');
                    }}
                    className="text-left rounded-xl bg-[#12141b]/95 hover:border-amber-400/50 border border-white/12 p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <Gamepad2 className="w-5 h-5 text-emerald-400" />
                      <span className="text-[11px] font-semibold text-emerald-300">
                        {hud.gamepad.connected
                          ? 'Connected'
                          : touchModePref === 'gamepad'
                            ? 'Virtual On'
                            : 'Setup'}
                      </span>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Desktop Gamepad</div>
                      <div className="text-[11px] text-stone-400 mt-0.5">
                        Plug in Xbox/PS controller or toggle on-screen gamepad.
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 2: MISSIONS, 250+ LEVEL TIERS & TRAINING DRILLS            */}
          {/* =============================================================== */}
          {activePage === 'missions' && (
            <div className="flex flex-col gap-5">
              {/* Campaign Progression Banner */}
              <div className="rounded-2xl bg-[#12141b]/95 border border-amber-400/25 p-5 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                    Career Rank · {hud.story.rankTitle}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl tracking-wider text-white mt-0.5">
                    BLACK STAR ODYSSEY
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-300 mt-1">
                    From the streets of Accra across five continents to the Moon · {hud.story.totalLevelsCompleted} missions passed · next unlocked: mission {unlockedLevel}
                  </p>
                </div>

                {/* Custom Level Launcher */}
                <div className="flex items-center gap-2 bg-[#0d0f15] p-2 rounded-xl border border-white/12 shrink-0">
                  <button
                    type="button"
                    aria-label="Decrease selected level"
                    onClick={() => selectLevel(customLevel - 1)}
                    className="w-9 h-9 rounded-md bg-white/5 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="px-2 text-center min-w-[76px]">
                    <div className="text-[9px] uppercase tracking-wider text-stone-400">Mission</div>
                    <div className="font-mono-tabular text-lg font-bold text-amber-300 leading-none">
                      {customLevel}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Increase selected level"
                    disabled={customLevel >= unlockedLevel}
                    onClick={() => selectLevel(customLevel + 1)}
                    className="disabled:opacity-30 disabled:cursor-not-allowed w-9 h-9 rounded-md bg-white/5 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartLevel(customLevel)}
                    className="px-4 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play Mission {customLevel}</span>
                  </button>
                </div>
              </div>

              {/* Full Campaign Level Picker */}
              <div className="rounded-xl bg-[#12141b]/95 border border-white/12 p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-stone-300">
                      Choose a Mission
                    </div>
                    <div className="text-[11px] text-stone-500 mt-1">
                      Missions {firstLevelOnPage}–{lastLevelOnPage} · story first, then legend side jobs
                    </div>
                  </div>
                  <nav className="flex flex-wrap items-center gap-1.5" aria-label="Level picker pages">
                    <button
                      type="button"
                      aria-label="Previous level page"
                      disabled={levelPage === 0}
                      onClick={() => setLevelPage((page) => Math.max(0, page - 1))}
                      className="px-2.5 py-1.5 rounded-md bg-[#0d0f15] border border-white/12 text-xs text-stone-200 hover:border-amber-400 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Prev
                    </button>
                    {Array.from({ length: levelPageCount }, (_, page) => (
                      <button
                        key={page}
                        type="button"
                        aria-label={`Show levels ${page * LEVELS_PER_PAGE + 1}–${Math.min(
                          TOTAL_POLICE_CAMPAIGN_LEVELS,
                          (page + 1) * LEVELS_PER_PAGE,
                        )}`}
                        aria-current={levelPage === page ? 'page' : undefined}
                        onClick={() => setLevelPage(page)}
                        className={`min-w-7 px-2 py-1.5 rounded-md border text-xs font-semibold ${
                          levelPage === page
                            ? 'bg-amber-400 border-amber-200 text-zinc-950'
                            : 'bg-[#0d0f15] border-white/12 text-stone-200 hover:border-amber-400'
                        }`}
                      >
                        {page + 1}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label="Next level page"
                      disabled={levelPage === levelPageCount - 1}
                      onClick={() => setLevelPage((page) => Math.min(levelPageCount - 1, page + 1))}
                      className="px-2.5 py-1.5 rounded-md bg-[#0d0f15] border border-white/12 text-xs text-stone-200 hover:border-amber-400 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </nav>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {levelsOnPage.map((level) => {
                    const cm = getCampaignMission(level);
                    const locked = level > unlockedLevel;
                    const passed = passedLevels.has(level);
                    const best = progress.bestTimes[level];
                    return (
                    <button
                      key={level}
                      type="button"
                      data-testid={`level-${level}`}
                      aria-label={locked ? `Level ${level} locked` : `Select level ${level}`}
                      aria-pressed={customLevel === level}
                      disabled={locked}
                      onClick={() => selectLevel(level)}
                      className={`relative py-2.5 px-3 rounded-lg text-left transition-colors border ${
                        locked
                          ? 'bg-[#0b0c10] border-white/5 text-stone-500 cursor-not-allowed'
                          : customLevel === level
                            ? 'bg-amber-400 border-amber-200 text-zinc-950 cursor-pointer'
                            : 'bg-[#0d0f15] border-white/12 text-stone-200 hover:border-amber-400 cursor-pointer'
                      }`}
                    >
                      <span className="absolute top-2 right-2">
                        {locked ? (
                          <Lock className="w-3.5 h-3.5 text-stone-500" />
                        ) : passed ? (
                          <span className={`flex items-center gap-1 text-[10px] font-bold ${customLevel === level ? 'text-zinc-800' : 'text-emerald-400'}`}>
                            {best ? fmtTime(best) : ''} <Check className="w-3.5 h-3.5" />
                          </span>
                        ) : null}
                      </span>
                      <div className={`text-[10px] font-bold uppercase tracking-wider pr-14 ${locked ? 'text-stone-600' : customLevel === level ? 'text-zinc-800' : 'text-amber-400/80'}`}>
                        {level} · Act {cm.act} · {cm.actTitle}
                      </div>
                      <div className="text-sm font-bold truncate">{cm.title}</div>
                      <div className={`text-[11px] truncate ${customLevel === level ? 'text-zinc-800' : 'text-stone-400'}`}>{cm.locationName}</div>
                    </button>
                    );
                  })}
                </div>
              </div>

              {/* Mission history saved on this device */}
              <div data-testid="level-history" className="rounded-xl bg-[#12141b]/95 border border-white/12 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Mission History</span>
                    <span className="text-[11px] text-stone-500">saved on this device</span>
                  </div>
                  {onResetProgress && progress.history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Erase all saved progress on this device and start again from mission 1?')) onResetProgress();
                      }}
                      className="px-2.5 py-1 rounded-md border border-rose-500/40 text-rose-300 text-[11px] font-bold hover:bg-rose-500/15 cursor-pointer"
                    >
                      Reset progress
                    </button>
                  )}
                </div>
                {progress.history.length === 0 ? (
                  <p className="text-sm text-stone-400">No missions passed yet. Pass mission 1 to unlock mission 2.</p>
                ) : (
                  <ol className="flex flex-col divide-y divide-white/5 max-h-64 overflow-y-auto">
                    {[...progress.history].reverse().slice(0, 50).map((r, i) => (
                      <li key={`${r.completedAt}-${i}`} className="py-2 flex items-center gap-3 text-sm">
                        <span className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-mono-tabular font-bold flex items-center justify-center shrink-0">
                          {r.level}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-semibold text-white truncate">{r.title}</span>
                          <span className="block text-[11px] text-stone-400">
                            {new Date(r.completedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · {fmtTime(r.timeSec)}
                          </span>
                        </span>
                        <span className="text-emerald-400 font-mono-tabular text-xs shrink-0">+₵{r.rewardCash.toLocaleString()}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Guided Interactive Tutorial Drills */}
              <div className="rounded-xl bg-[#12141b]/95 border border-white/12 p-4 sm:p-5 shadow-xl">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Interactive Training Drills
                    </span>
                  </div>
                  <span className="text-[11px] text-stone-400">Step-by-step live practice</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {TUTORIAL_MODES.map((tut, idx) => (
                    <div
                      key={tut.id}
                      className="rounded-xl bg-[#0d0f15] border border-white/10 overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-28 w-full overflow-hidden">
                          <img
                            src={tutorialArtByIndex[idx % tutorialArtByIndex.length]}
                            alt=""
                            aria-hidden="true"
                            className="w-full h-full object-cover opacity-80"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-[#0d0f15] via-[#0d0f15]/45 to-transparent"
                          />
                          <span className="absolute bottom-2 left-3 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            {tut.badge}
                          </span>
                        </div>
                        <div className="px-3.5 pt-2 pb-3">
                          <div className="text-sm font-bold text-white">{tut.title}</div>
                          <p className="text-xs text-stone-300 mt-1 leading-snug">{tut.summary}</p>
                        </div>
                      </div>
                      <div className="px-3.5 pb-3.5">
                        <button
                          type="button"
                          onClick={() => onStartTutorial(tut.id)}
                          className="w-full py-2.5 px-3 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Start Tutorial</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 3: LOADOUT (OPERATORS 3D · ARMORY · GARAGE & RESPRAY)      */}
          {/* =============================================================== */}
          {activePage === 'loadout' && (
            <div className="flex flex-col gap-4">
              {/* Loadout Sub-Navigation */}
              <div className="flex items-center gap-1.5 bg-[#0d0f15] p-1 rounded-xl border border-white/10 w-fit">
                {(
                  [
                    { id: 'operators', label: `Operators (${CHARACTER_ORDER.length})`, icon: <Users className="w-3.5 h-3.5" /> },
                    { id: 'armory', label: `Armory (${WEAPON_ORDER.length})`, icon: <Crosshair className="w-3.5 h-3.5" /> },
                    { id: 'garage', label: `Garage (${vehicleRows.length})`, icon: <Car className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setLoadoutTab(sub.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      loadoutTab === sub.id
                        ? 'bg-amber-400 text-zinc-950'
                        : 'text-stone-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {sub.icon}
                    <span>{sub.label}</span>
                  </button>
                ))}
              </div>

              {loadoutTab === 'operators' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Interactive 3D Character Studio Viewport */}
                  <div className="lg:col-span-5 rounded-xl bg-gradient-to-b from-[#161922] to-[#090a0e] border border-amber-400/20 overflow-hidden flex flex-col">
                    <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0d0f15]">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                          3D Character Studio
                        </div>
                        <div className="text-sm font-bold text-white">{inspectedProfile.name}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowArmorPreview((v) => !v)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                          showArmorPreview
                            ? 'bg-amber-400 border-amber-200 text-zinc-950'
                            : 'bg-white/5 border-white/15 text-stone-300'
                        }`}
                      >
                        <Shield className="w-3 h-3" />
                        <span>Armor</span>
                      </button>
                    </div>

                    <div className="relative h-[220px] landscape:h-[175px] sm:h-[300px] lg:h-[380px] w-full">
                      <CharacterPreview3D
                        profile={inspectedProfile}
                        weapon={previewWeapon}
                        showArmor={showArmorPreview}
                      />
                    </div>

                    {/* Weapon Pose Selector */}
                    <div className="px-3 py-2.5 border-t border-white/10 bg-[#0d0f15] flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-[11px] font-semibold text-stone-400 mr-1 shrink-0">Pose:</span>
                      {WEAPON_ORDER.map((wId) => {
                        const active = previewWeapon === wId;
                        const shortLabel =
                          wId === 'fists'
                            ? 'Idle'
                            : wId === 'pistol'
                              ? 'Pistol'
                              : wId === 'smg'
                                ? 'SMG'
                                : wId === 'shotgun'
                                  ? 'Shotgun'
                                  : 'Rifle';
                        return (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => setPreviewWeapon(wId)}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              active
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 8-Character Roster & Full Dossier */}
                  <div className="lg:col-span-7 flex flex-col gap-4">
                    <div className="rounded-xl bg-[#12141b]/95 border border-white/12 p-4">
                      <div className="text-xs font-bold uppercase tracking-wider text-stone-300 mb-3">
                        Select Playable Character ({CHARACTER_ORDER.length} Custom 3D Models)
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {CHARACTER_ORDER.map((id) => {
                          const prof = CHARACTER_PROFILES[id];
                          const selected = inspectedCharId === id;
                          const isLive = mode === 'paused' && hud.characterId === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => handleInspectCharacter(id)}
                              className={`text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                                selected
                                  ? 'bg-amber-400/15 border-amber-400 shadow-lg'
                                  : 'bg-[#0d0f15] border-white/10 hover:border-white/25 hover:bg-white/5'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: `#${prof.shirtColor.toString(16).padStart(6, '0')}` }}
                                />
                                {isLive && (
                                  <span className="text-[10px] font-bold text-emerald-400">Active</span>
                                )}
                              </div>
                              <div className="text-xs font-bold text-white truncate">{prof.alias}</div>
                              <div className="text-[10px] text-stone-400 truncate">{prof.hometown}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#12141b]/95 border border-white/12 p-5 flex flex-col gap-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                            {inspectedProfile.role} · {inspectedProfile.hometown}
                          </div>
                          <h3 className="font-display text-3xl tracking-wider text-white leading-tight">
                            {inspectedProfile.name}
                          </h3>
                          <div className="text-xs text-stone-400 mt-0.5">
                            {OUTFIT_LABELS[inspectedProfile.outfitStyle]} · {HEADGEAR_LABELS[inspectedProfile.headgear]} · {inspectedPath.title}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] uppercase tracking-wider text-stone-400">Starter Loadout</div>
                          <div className="font-mono-tabular text-sm font-bold text-emerald-400">
                            ₵{inspectedProfile.startingCash.toLocaleString()} · {WEAPON_SPECS[inspectedProfile.starterWeapon].name}
                          </div>
                        </div>
                      </div>

                      <p className="text-sm text-stone-200 leading-relaxed">{inspectedProfile.bio}</p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <StatBar label="Max Health" value={inspectedProfile.maxHealth} max={185} barClass="bg-emerald-400" />
                        <StatBar label="Starting Armor" value={inspectedProfile.startingArmor} max={100} barClass="bg-amber-300" />
                        <StatBar label="Sprint & Mobility" value={Math.round(inspectedProfile.speedMult * 80)} max={100} barClass="bg-amber-500" />
                        <StatBar label="Firepower Edge" value={Math.round(inspectedProfile.damageMult * 75)} max={100} barClass="bg-rose-400" />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                        {mode === 'title' ? (
                          <button
                            type="button"
                            onClick={() => onStartCharacter(inspectedCharId)}
                            className="px-5 py-2.5 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Deploy as {inspectedProfile.alias}</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onSwitchCharacter(inspectedCharId, false);
                                onResume();
                              }}
                              className="px-4 py-2.5 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs sm:text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <UserCheck className="w-4 h-4" />
                              <span>Switch Here as {inspectedProfile.alias}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSwitchCharacter(inspectedCharId, true)}
                              className="px-4 py-2.5 rounded-md bg-[#1a1d27] hover:bg-white/15 border border-white/12 text-white font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Start {inspectedProfile.alias}&apos;s Story
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {loadoutTab === 'armory' && (
                <div className="rounded-xl bg-[#12141b]/95 border border-white/12 p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Crosshair className="w-4 h-4 text-rose-400" />
                      <h3 className="font-display text-2xl tracking-wider text-white">ARMORY &amp; WEAPON ARSENAL</h3>
                    </div>
                    <span className="text-xs text-stone-400">
                      Equipped: <strong className="text-amber-300">{hud.weaponName}</strong>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {WEAPON_ORDER.map((wId, idx) => {
                      const w = WEAPON_SPECS[wId];
                      const active = hud.weaponId === wId;
                      return (
                        <div
                          key={wId}
                          className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                            active
                              ? 'bg-amber-400/15 border-amber-400'
                              : 'bg-[#0d0f15] border-white/10'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="text-sm font-bold text-white">
                                [{idx + 1}] {w.name}
                              </span>
                              <span className="text-[11px] font-mono-tabular font-bold text-amber-300">
                                {w.isMelee ? 'MELEE' : `DMG ${w.damage}${w.pellets > 1 ? `×${w.pellets}` : ''}`}
                              </span>
                            </div>
                            <StatBar label="Stopping Power" value={w.damage * w.pellets} max={110} barClass="bg-rose-400" />
                            <div className="mt-2">
                              <StatBar label="Effective Range (m)" value={w.range} max={125} barClass="bg-emerald-400" />
                            </div>
                          </div>
                          {mode === 'paused' ? (
                            <button
                              type="button"
                              onClick={() => onSelectWeapon(wId)}
                              className={`w-full py-2 rounded-md text-xs font-bold cursor-pointer ${
                                active
                                  ? 'bg-amber-400 text-zinc-950'
                                  : 'bg-white/10 hover:bg-white/20 text-white'
                              }`}
                            >
                              {active ? 'Equipped' : 'Equip Now'}
                            </button>
                          ) : (
                            <div className="text-[11px] text-stone-400">
                              Rate: {w.isMelee ? 'Combo' : `${(1 / w.fireInterval).toFixed(1)} shots/s`} · Deploy to equip
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {loadoutTab === 'garage' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 rounded-xl bg-[#12141b]/95 border border-white/12 p-4 sm:p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Paintbrush className="w-4 h-4 text-amber-400" />
                      <h3 className="font-display text-2xl tracking-wider text-white">METALLIC RESPRAY</h3>
                    </div>
                    <p className="text-xs text-stone-300 mb-4">
                      Customize your active vehicle or starter fleet finish with metallic gloss paint.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {RESPRAY_SWATCHES.map((sw) => (
                        <button
                          key={sw.name}
                          type="button"
                          onClick={() => onApplyRespray(sw.hex)}
                          className="p-3 rounded-lg bg-[#0d0f15] border border-white/12 hover:border-amber-400 flex flex-col items-center gap-2 cursor-pointer transition-colors"
                        >
                          <span
                            className="w-8 h-8 rounded-full border-2 border-white/30 shadow-md"
                            style={{ backgroundColor: sw.css }}
                          />
                          <span className="text-xs font-semibold text-stone-200 whitespace-nowrap">
                            {sw.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-7 rounded-xl bg-[#12141b]/95 border border-white/12 p-4 sm:p-5">
                    <div className="text-xs font-bold uppercase tracking-wider text-stone-300 mb-3">
                      Drivable Open World Fleet ({vehicleRows.length} Models)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {vehicleRows.map((spec) => {
                        const topMph = Math.round(spec.maxSpeed * 2.237);
                        return (
                          <div
                            key={spec.kind}
                            className="p-3 rounded-lg bg-[#0d0f15] border border-white/10 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: `#${spec.bodyColor.toString(16).padStart(6, '0')}` }}
                                />
                                <span className="text-xs font-bold text-white truncate">{spec.name}</span>
                              </div>
                              <div className="text-[11px] text-stone-400 mt-0.5 capitalize">
                                {spec.isPolice ? 'Police Interceptor' : spec.isMotorcycle ? 'Street Bike' : spec.kind} · {spec.mass} kg
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-tabular text-sm font-bold text-amber-300">
                                {topMph} MPH
                              </div>
                              <div className="text-[10px] text-stone-400">
                                Accel {spec.accel}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 4: WORLD ATLAS (GLOBAL COUNTRIES, SPACEPORTS, ISS & MOON)  */}
          {/* =============================================================== */}
          {activePage === 'cities' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl tracking-wider text-white">
                    {WORLD_CITIES.length} GLOBAL CITIES · ISS ORBIT · {MOON_CITIES.length} MOON COLONIES
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-300">
                    Deploy across 24+ Earth countries, board orbital rockets at Spaceports, visit the ISS, or explore Alien cities on the Moon.
                  </p>
                </div>
                {mode === 'paused' && (
                  <button
                    type="button"
                    onClick={onOpenMap}
                    className="px-3.5 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Open Interactive Map</span>
                  </button>
                )}
              </div>

              {/* Off-World Space Transit Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#0e1526] border border-sky-400/45 p-3.5 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      <span>Orbital Station · 408km</span>
                      <Orbit className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="font-display text-xl tracking-wider text-white mt-0.5">ISS Space Station</h3>
                    <p className="text-[11px] text-stone-300 mt-0.5">
                      Walk solar trusses overlooking rotating Planet Earth, meet Astronauts &amp; launch onward.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTravelSpace('iss')}
                    className="w-full py-2 px-3 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Orbit className="w-3.5 h-3.5" />
                    <span>Launch to ISS</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#16132b] border border-violet-400/45 p-3.5 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-violet-300">
                      <span>Lunar World · 0.16g</span>
                      <Rocket className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="font-display text-xl tracking-wider text-white mt-0.5">Tranquility Moon City</h3>
                    <p className="text-[11px] text-stone-300 mt-0.5">
                      Pressurized colony domes, cantinas, Lunar Rovers &amp; low-gravity jumps beneath Earth.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTravelSpace('moon', 'moon-tranquility')}
                    className="w-full py-2 px-3 rounded bg-violet-400 hover:bg-violet-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Deploy to Moon</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#0e211b] border border-emerald-400/45 p-3.5 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      <span>Moon Alien Sector</span>
                      <Globe className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="font-display text-xl tracking-wider text-white mt-0.5">Xenon Alien Citadel</h3>
                    <p className="text-[11px] text-stone-300 mt-0.5">
                      Crystal spires inhabited by friendly Xenon Aliens — trade &amp; fly Alien Saucers!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTravelSpace('moon', 'moon-xenon')}
                    className="w-full py-2 px-3 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Visit Aliens</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#191624] border border-amber-400/45 p-3.5 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      <span>Earth Rocket Pads</span>
                      <Rocket className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="font-display text-xl tracking-wider text-white mt-0.5">Earth Spaceports</h3>
                    <p className="text-[11px] text-stone-300 mt-0.5">
                      Board grounded rockets at Black Star Accra, Cape Canaveral USA, Paris or Tokyo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFastTravel('kotoka-spaceport')}
                    className="w-full py-2 px-3 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Black Star Launchpad</span>
                  </button>
                </div>
              </div>

              {/* City Search & Country / Biome Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={citySearch}
                    onChange={(e) => setCitySearch(e.target.value)}
                    placeholder={`Search countries (USA, UK, Nigeria, Japan...), cities, or spaceports...`}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0d0f15] border border-white/15 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(['all', 'global', 'spaceports', 'coast', 'forest', 'volta', 'savanna'] as const).map((biome) => (
                    <button
                      key={biome}
                      type="button"
                      onClick={() => setCityBiomeFilter(biome)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                        cityBiomeFilter === biome
                          ? 'bg-amber-400 text-zinc-950'
                          : 'bg-[#0d0f15] border border-white/12 text-stone-300 hover:text-white'
                      }`}
                    >
                      {biome === 'all' ? `All (${WORLD_CITIES.length})` : biome === 'global' ? 'Countries' : biome}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredCities.map((city) => {
                  const info = CITY_HIGHLIGHTS[city.id];
                  const countryLabel = city.country ?? 'Ghana';
                  return (
                    <div
                      key={city.id}
                      className={`rounded-xl bg-[#12141b]/95 border p-4 flex flex-col justify-between gap-3 transition-colors ${
                        city.isSpaceport ? 'border-violet-400/45 hover:border-violet-300' : 'border-white/12 hover:border-amber-400/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5 truncate">
                            {city.isSpaceport && <Rocket className="w-3 h-3 text-violet-300 shrink-0" />}
                            <span>{countryLabel} · {info?.subtitle ?? city.region}</span>
                          </span>
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: info?.color ?? city.color }}
                          />
                        </div>
                        <h3 className="font-display text-2xl tracking-wider text-white">{city.name}</h3>
                        <p className="text-xs text-stone-300 mt-1">{info?.landmarks ?? city.description}</p>
                        <div className="mt-2.5 pt-2.5 border-t border-white/10 text-[11px] text-stone-400">
                          <span className="text-emerald-400 font-semibold">Services: </span>
                          {info?.enterables ?? (city.isSpaceport ? 'Orbital Rocket Pad · Armory · Safehouse' : 'Church · Homes · Restaurant · Armory · Bank')}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onFastTravel(city.id)}
                        className="w-full py-2.5 px-3 rounded-md bg-[#181b24] hover:bg-amber-400 hover:text-zinc-950 border border-white/10 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {city.isSpaceport ? <Rocket className="w-3.5 h-3.5" /> : <Navigation className="w-3.5 h-3.5" />}
                        <span>{mode === 'title' ? `Deploy to ${city.name}` : `Fast Travel to ${city.name}`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 5: SYSTEM SETTINGS (CONTROLS/GAMEPAD · GRAPHICS · AUDIO)   */}
          {/* =============================================================== */}
          {activePage === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Settings Sub-Page Sidebar / Mobile Strip */}
              <div className="lg:col-span-3 flex lg:flex-col gap-1.5 overflow-x-auto pb-1">
                {settingsTabs.map((tab) => {
                  const active = settingsTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`settings-tab-${tab.id}`}
                      onClick={() => setSettingsTab(tab.id)}
                      className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-amber-400 border-amber-300 text-zinc-950'
                          : 'bg-[#12141b]/95 border-white/10 text-stone-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Settings Sub-Page Content */}
              <div className="lg:col-span-9 rounded-xl bg-[#12141b]/95 border border-white/12 p-4 sm:p-5">
                {settingsTab === 'controls' && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h3 className="font-display text-2xl tracking-wider text-white">
                        DESKTOP GAMEPAD, TOUCH &amp; KEYBOARD
                      </h3>
                      <p className="text-xs text-stone-400">
                        Play with a USB/Bluetooth Xbox or PlayStation controller, toggle the on-screen Desktop Gamepad, or use Keyboard + Mouse.
                      </p>
                    </div>

                    {/* Touch steering & button size (kept here so they can't be switched by accident mid-drive) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2">Touch steering</div>
                        <div className="grid grid-cols-2 gap-2">
                          {([
                            ['wheel', 'Steering wheel', 'Drag the wheel left and right'],
                            ['arrows', 'Arrow buttons', 'Hold big left / right buttons'],
                          ] as const).map(([id, label, desc]) => (
                            <button
                              key={id}
                              type="button"
                              data-testid={`steer-style-${id}`}
                              onClick={() => onChangeSteerStyle(id)}
                              className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                                steerStyle === id ? 'bg-amber-400/15 border-amber-400 text-white' : 'bg-[#0d0f15] border-white/10 text-stone-300 hover:border-white/25'
                              }`}
                            >
                              <div className="text-xs font-bold text-white">{label}</div>
                              <div className="text-[11px] text-stone-400 mt-0.5 leading-snug">{desc}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2">Touch button size</div>
                        <div className="grid grid-cols-3 gap-2">
                          {([
                            ['normal', 'Normal'],
                            ['large', 'Large'],
                            ['xl', 'Extra large'],
                          ] as const).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              data-testid={`control-size-${id}`}
                              onClick={() => onChangeControlSize(id)}
                              className={`p-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                                controlSize === id ? 'bg-amber-400/15 border-amber-400 text-white' : 'bg-[#0d0f15] border-white/10 text-stone-300 hover:border-white/25'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Input Mode Selector */}
                    <div>
                      <div className="text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2">
                        Control Scheme Mode
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        {CONTROL_MODE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`control-mode-${opt.id}`}
                            onClick={() => onChangeTouchMode(opt.id)}
                            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              touchModePref === opt.id
                                ? 'bg-amber-400/15 border-amber-400 text-white'
                                : 'bg-[#0d0f15] border-white/10 text-stone-300 hover:border-white/25'
                            }`}
                          >
                            <div className="text-xs font-bold text-white">{opt.label}</div>
                            <div className="text-[11px] text-stone-400 mt-0.5 leading-snug">{opt.desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Live Hardware Controller Telemetry & Sensitivity */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-white">
                            <Gamepad2 className="w-4 h-4 text-amber-400" />
                            <span>Controller Input Status</span>
                          </div>
                          <span
                            className={`text-[11px] font-bold ${
                              hud.gamepad.connected ? 'text-emerald-400' : 'text-stone-400'
                            }`}
                          >
                            {hud.gamepad.connected ? `Connected · ${hud.gamepad.name}` : 'Press any gamepad button'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tabular text-stone-300">
                          <div className="p-2 rounded bg-[#141720] border border-white/10">
                            L Stick: {hud.gamepad.leftX.toFixed(2)}, {hud.gamepad.leftY.toFixed(2)}
                          </div>
                          <div className="p-2 rounded bg-[#141720] border border-white/10">
                            R Stick: {hud.gamepad.rightX.toFixed(2)}, {hud.gamepad.rightY.toFixed(2)}
                          </div>
                          <div className="p-2 rounded bg-[#141720] border border-white/10">
                            LT Brake/Lock: {Math.round(hud.gamepad.ltValue * 100)}%
                          </div>
                          <div className="p-2 rounded bg-[#141720] border border-white/10">
                            RT Fire/Gas: {Math.round(hud.gamepad.rtValue * 100)}%
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-bold text-white">Camera Look Sensitivity</span>
                            <span className="font-mono-tabular font-bold text-amber-300">
                              {Math.round(hud.cameraSensitivity * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={180}
                            step={5}
                            value={Math.round(hud.cameraSensitivity * 100)}
                            onChange={(e) => onSetCameraSensitivity(Number(e.target.value) / 100)}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                        <div className="text-[11px] text-stone-400 mt-2">
                          Applies to mouse drag, mobile camera swipe, and gamepad right analog stick.
                        </div>
                      </div>
                    </div>

                    {/* Gamepad & Keyboard Bindings Reference */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10 space-y-1.5">
                        <div className="font-bold text-amber-400 uppercase tracking-wider mb-1">
                          Gamepad · On-Foot
                        </div>
                        <div className="flex justify-between text-stone-300"><span>Move / Sprint</span><span className="font-mono-tabular text-white">L Stick / L3</span></div>
                        <div className="flex justify-between text-stone-300"><span>Look Camera</span><span className="font-mono-tabular text-white">R Stick</span></div>
                        <div className="flex justify-between text-stone-300"><span>Fire / Lock Target</span><span className="font-mono-tabular text-white">RT / LT</span></div>
                        <div className="flex justify-between text-stone-300"><span>Jump / Dodge</span><span className="font-mono-tabular text-white">A / B</span></div>
                        <div className="flex justify-between text-stone-300"><span>Kick (sprint = flying kick)</span><span className="font-mono-tabular text-white">R3</span></div>
                        <div className="flex justify-between text-stone-300"><span>Interact / Enter Car</span><span className="font-mono-tabular text-white">X / Y</span></div>
                        <div className="flex justify-between text-stone-300"><span>Cycle Weapons</span><span className="font-mono-tabular text-white">LB / RB</span></div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10 space-y-1.5">
                        <div className="font-bold text-emerald-400 uppercase tracking-wider mb-1">
                          Gamepad · Driving
                        </div>
                        <div className="flex justify-between text-stone-300"><span>Throttle / Brake</span><span className="font-mono-tabular text-white">RT / LT</span></div>
                        <div className="flex justify-between text-stone-300"><span>Steer / Camera</span><span className="font-mono-tabular text-white">L / R Stick</span></div>
                        <div className="flex justify-between text-stone-300"><span>Handbrake Drift</span><span className="font-mono-tabular text-white">A or B</span></div>
                        <div className="flex justify-between text-stone-300"><span>Exit Car / Horn</span><span className="font-mono-tabular text-white">Y / X</span></div>
                        <div className="flex justify-between text-stone-300"><span>Lights / Radio</span><span className="font-mono-tabular text-white">LB / RB</span></div>
                        <div className="flex justify-between text-stone-300"><span>Map / Pause</span><span className="font-mono-tabular text-white">Back / Start</span></div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10 space-y-1.5">
                        <div className="font-bold text-sky-400 uppercase tracking-wider mb-1">
                          PC Keyboard
                        </div>
                        <div className="flex justify-between text-stone-300"><span>Move / Drive</span><span className="font-mono-tabular text-white">WASD / Arrows</span></div>
                        <div className="flex justify-between text-stone-300"><span>Sprint / Jump·Drift</span><span className="font-mono-tabular text-white">Shift / Space</span></div>
                        <div className="flex justify-between text-stone-300"><span>Shoot / Weapons</span><span className="font-mono-tabular text-white">Click / 1–5</span></div>
                        <div className="flex justify-between text-stone-300"><span>Kick (sprint = flying kick)</span><span className="font-mono-tabular text-white">K</span></div>
                        <div className="flex justify-between text-stone-300"><span>Car / Interact</span><span className="font-mono-tabular text-white">F / E</span></div>
                        <div className="flex justify-between text-stone-300"><span>Map / Camera</span><span className="font-mono-tabular text-white">M / C</span></div>
                        <div className="flex justify-between text-stone-300"><span>Pause</span><span className="font-mono-tabular text-white">P or Esc</span></div>
                      </div>
                    </div>
                  </div>
                )}

                {settingsTab === 'graphics' && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h3 className="font-display text-2xl tracking-wider text-white">
                        GRAPHICS &amp; DISPLAY
                      </h3>
                      <p className="text-xs text-stone-400">
                        Tune rendering fidelity, dynamic shadows, camera angle, and time of day.
                      </p>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2">
                        Rendering Quality
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {QUALITY_OPTIONS.map((q) => (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => onSetGraphicsQuality(q.id)}
                            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              hud.graphicsQuality === q.id
                                ? 'bg-amber-400/15 border-amber-400 text-white'
                                : 'bg-[#0d0f15] border-white/10 text-stone-300 hover:border-white/25'
                            }`}
                          >
                            <div className="text-xs font-bold text-white">{q.label}</div>
                            <div className="text-[11px] text-stone-400 mt-0.5">{q.note}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-white">Dynamic Sun Shadows</div>
                          <div className="text-[11px] text-stone-400">Real-time building &amp; vehicle shadows</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSetShadowsEnabled(!hud.shadowsEnabled)}
                          className={`px-3.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                            hud.shadowsEnabled
                              ? 'bg-emerald-400 text-zinc-950'
                              : 'bg-white/10 text-stone-300'
                          }`}
                        >
                          {hud.shadowsEnabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>

                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-bold text-white">Field of View (FOV)</span>
                          <span className="font-mono-tabular font-bold text-amber-300">
                            {hud.cameraFov}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={52}
                          max={78}
                          step={1}
                          value={hud.cameraFov}
                          onChange={(e) => onSetCameraFov(Number(e.target.value))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2">
                        Driving Camera Mode
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {CAMERA_OPTIONS.map((cam) => (
                          <button
                            key={cam.id}
                            type="button"
                            onClick={() => onSetCameraMode(cam.id)}
                            className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              hud.cameraMode === cam.id
                                ? 'bg-amber-400 text-zinc-950'
                                : 'bg-[#0d0f15] border border-white/10 text-stone-300 hover:text-white'
                            }`}
                          >
                            {cam.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                        <span>Autonomous Day/Night &amp; Weather System</span>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0d0f15] border border-white/10 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-400">Current Simulation Time</span>
                          <span className="font-mono-tabular font-bold text-amber-300">{hud.timeString}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-400">Atmospheric Weather</span>
                          <span className="font-mono-tabular font-bold text-cyan-300">
                            {hud.weather === 'rain' ? 'Rain & Wet Roads' : hud.weather === 'storm' ? 'Thunderstorm & Lightning' : 'Clear Skies'}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-1">
                          The game features a fully autonomous continuous day/night time cycle and dynamic changing weather system.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {settingsTab === 'audio' && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h3 className="font-display text-2xl tracking-wider text-white">
                        AUDIO &amp; FM RADIO
                      </h3>
                      <p className="text-xs text-stone-400">
                        Control master sound volume and tune into live radio stations.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="font-bold text-white">Master Volume</span>
                          <span className="font-mono-tabular font-bold text-amber-300">
                            {Math.round(hud.masterVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={Math.round(hud.masterVolume * 100)}
                          onChange={(e) => onSetMasterVolume(Number(e.target.value) / 100)}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-white">Sound Output</div>
                          <div className="text-[11px] text-stone-400">Engines, gunfire, footsteps &amp; radio</div>
                        </div>
                        <button
                          type="button"
                          onClick={onToggleMute}
                          className={`px-3.5 py-2 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                            hud.muted
                              ? 'bg-rose-500 text-white'
                              : 'bg-emerald-400 text-zinc-950'
                          }`}
                        >
                          {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                          <span>{hud.muted ? 'Muted' : 'Active'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <Radio className="w-4 h-4 text-amber-400" />
                          <span className="text-xs font-bold uppercase tracking-wider text-white">
                            FM Radio Stations
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={onToggleRadio}
                          className={`px-3 py-1 rounded text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                            hud.radioOn
                              ? 'bg-amber-400 text-zinc-950'
                              : 'bg-white/10 text-stone-300'
                          }`}
                        >
                          {hud.radioOn ? 'Radio On' : 'Radio Off'}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {GHANA_STATION_NAMES.map((station, idx) => {
                          const active = hud.radioStationIdx === idx;
                          return (
                            <button
                              key={station}
                              type="button"
                              onClick={() => onSelectRadioStation(idx)}
                              className={`p-2.5 rounded-md border text-left text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'bg-amber-400/15 border-amber-400 text-amber-300'
                                  : 'bg-[#12141b] border-white/10 text-stone-300 hover:text-white'
                              }`}
                            >
                              {station}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {settingsTab === 'career' && (
                  <div className="flex flex-col gap-4">
                    <div>
                      <h3 className="font-display text-2xl tracking-wider text-white">
                        CAREER &amp; PROGRESS STATS
                      </h3>
                      <p className="text-xs text-stone-400">
                        Live statistics for your current Open World session.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10">
                        <div className="text-[10px] uppercase tracking-wider text-stone-400">Bankroll</div>
                        <div className="font-mono-tabular text-xl font-bold text-emerald-400">
                          ₵{hud.cash.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10">
                        <div className="text-[10px] uppercase tracking-wider text-stone-400">Street Rep</div>
                        <div className="font-mono-tabular text-xl font-bold text-amber-300">
                          {hud.story.reputation}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10">
                        <div className="text-[10px] uppercase tracking-wider text-stone-400">Eliminations</div>
                        <div className="font-mono-tabular text-xl font-bold text-white">
                          {hud.kills}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10">
                        <div className="text-[10px] uppercase tracking-wider text-stone-400">Landmarks</div>
                        <div className="font-mono-tabular text-xl font-bold text-white">
                          {hud.postcardsFound}/{hud.postcardsTotal}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="flex justify-between text-stone-300">
                        <span>Active Character</span>
                        <span className="font-semibold text-white">{hud.characterName}</span>
                      </div>
                      <div className="flex justify-between text-stone-300">
                        <span>Current District</span>
                        <span className="font-semibold text-amber-300">{hud.district}</span>
                      </div>
                      <div className="flex justify-between text-stone-300">
                        <span>Equipped Weapon</span>
                        <span className="font-semibold text-white">{hud.weaponName}</span>
                      </div>
                      <div className="flex justify-between text-stone-300">
                        <span>Wanted Level</span>
                        <span className="font-mono-tabular font-semibold text-rose-400">{hud.wantedLevel} / 5 Stars</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* MOBILE BOTTOM NAVIGATION DOCK (Strictly <= 15% aggregate sticky height with compact header) */}
      <nav
        aria-label="Mobile Game Tab Bar"
        className="relative z-10 sm:hidden shrink-0 border-t border-amber-400/20 bg-[#0d0f15]/96 px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1"
      >
        {pages.map((p) => {
          const active = activePage === p.id;
          return (
            <button
              key={p.id}
              type="button"
              data-testid={`mobile-tab-${p.id}`}
              onClick={() => setActivePage(p.id)}
              className={`min-h-[44px] py-1 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-400 text-zinc-950 font-bold'
                  : 'text-stone-300 active:bg-white/10'
              }`}
            >
              {p.icon}
              <span className="text-[10px] leading-none tracking-tight">{p.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
