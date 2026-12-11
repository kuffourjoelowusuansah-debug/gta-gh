import React, { useMemo, useState } from 'react';
import {
  Award,
  Car,
  Compass,
  Crosshair,
  Gamepad2,
  GraduationCap,
  MapPin,
  Monitor,
  Navigation,
  Paintbrush,
  Play,
  Radio,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Sun,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import openWorldLogo from '../assets/images/open_world_logo_1796998019595.jpg';
import openWorldSplash from '../assets/images/open_world_splash_1796998020886.jpg';
import cardCityHeist from '../assets/images/card_city_heist_1796998020445.jpg';
import cardPolicePatrol from '../assets/images/card_police_patrol_1796998021841.jpg';
import { CharacterPreview3D } from './CharacterPreview3D';
import type { TouchModePref } from './GameHud';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { GHANA_STATION_NAMES } from '../game/audio';
import { CHARACTER_ORDER, CHARACTER_PROFILES, LIFE_PATHS } from '../game/storyData';
import { TUTORIAL_MODES } from '../game/tutorialData';
import type {
  CameraMode,
  CharacterId,
  GraphicsQuality,
  HudSnapshot,
  TimeOfDay,
  TutorialModeId,
  WeaponId,
} from '../game/types';
import { GHANA_CITIES, VEHICLE_SPECS, WEAPON_ORDER, WEAPON_SPECS } from '../game/worldLogic';

export type HubPageId = 'play' | 'characters' | 'cities' | 'garage' | 'settings';
export type SettingsTabId = 'graphics' | 'audio' | 'controls' | 'career';

interface GameMenuHubProps {
  mode: 'title' | 'paused';
  hud: HudSnapshot;
  selectedCharacter: CharacterId;
  touchModePref: TouchModePref;
  initialPage?: HubPageId;
  onStartCharacter: (charId: CharacterId) => void;
  onSwitchCharacter: (charId: CharacterId, restartStory: boolean) => void;
  onStartLevel: (level: number) => void;
  onStartTutorial: (tutorialMode: TutorialModeId) => void;
  onResume: () => void;
  onRespawn: () => void;
  onFastTravel: (cityId: string) => void;
  onOpenMap: () => void;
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
  { name: 'Ghana Gold', hex: 0xf59e0b, css: '#f59e0b' },
  { name: 'Emerald Coast', hex: 0x10b981, css: '#10b981' },
  { name: 'Crimson Star', hex: 0xe11d48, css: '#e11d48' },
  { name: 'Atlantic Cyan', hex: 0x06b6d4, css: '#06b6d4' },
  { name: 'Pearl White', hex: 0xf8fafc, css: '#f8fafc' },
  { name: 'Royal Violet', hex: 0x8b5cf6, css: '#8b5cf6' },
];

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
  { id: 'fast', label: 'Fast 60FPS', note: 'Lightweight shaders & 1x resolution' },
  { id: 'balanced', label: 'Balanced', note: 'Crisp shadows & balanced draw distance' },
  { id: 'high', label: 'High Ultra', note: '2048px shadows & maximum horizon' },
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
  initialPage = 'play',
  onStartCharacter,
  onSwitchCharacter,
  onStartLevel,
  onStartTutorial,
  onResume,
  onRespawn,
  onFastTravel,
  onOpenMap,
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
}) => {
  const [activePage, setActivePage] = useState<HubPageId>(initialPage);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('graphics');
  const [inspectedCharId, setInspectedCharId] = useState<CharacterId>(
    mode === 'paused' ? hud.characterId : selectedCharacter,
  );
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>(
    CHARACTER_PROFILES[mode === 'paused' ? hud.characterId : selectedCharacter].starterWeapon,
  );
  const [showArmorPreview, setShowArmorPreview] = useState<boolean>(false);
  const [citySearch, setCitySearch] = useState<string>('');
  const [cityBiomeFilter, setCityBiomeFilter] = useState<'all' | 'coast' | 'forest' | 'volta' | 'savanna'>('all');

  const inspectedProfile = CHARACTER_PROFILES[inspectedCharId];
  const inspectedPath = LIFE_PATHS[inspectedProfile.lifePathId];
  const activeProfile = CHARACTER_PROFILES[mode === 'paused' ? hud.characterId : selectedCharacter];

  const vehicleRows = useMemo(() => Object.values(VEHICLE_SPECS), []);
  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    return GHANA_CITIES.filter((c) => {
      const biomeOk = cityBiomeFilter === 'all' || c.biome === cityBiomeFilter;
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q);
      return biomeOk && qOk;
    });
  }, [citySearch, cityBiomeFilter]);

  const handleInspectCharacter = (id: CharacterId) => {
    setInspectedCharId(id);
    setPreviewWeapon(CHARACTER_PROFILES[id].starterWeapon);
  };

  const handlePrimaryDeploy = () => {
    if (mode === 'title') {
      onStartCharacter(inspectedCharId);
    } else {
      onResume();
    }
  };

  const pages: Array<{ id: HubPageId; label: string; icon: React.ReactNode }> = [
    { id: 'play', label: mode === 'title' ? 'Campaign' : 'Overview', icon: <Play className="w-3.5 h-3.5" /> },
    { id: 'characters', label: '3D Characters', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'cities', label: `Cities (${GHANA_CITIES.length})`, icon: <MapPin className="w-3.5 h-3.5" /> },
    { id: 'garage', label: 'Garage & Armory', icon: <Car className="w-3.5 h-3.5" /> },
    { id: 'settings', label: 'Settings', icon: <Sliders className="w-3.5 h-3.5" /> },
  ];

  const settingsTabs: Array<{ id: SettingsTabId; label: string; icon: React.ReactNode }> = [
    { id: 'graphics', label: 'Graphics & Display', icon: <Monitor className="w-4 h-4" /> },
    { id: 'audio', label: 'Audio & Radio', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'controls', label: 'Controls & Touch', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'career', label: 'Career Stats', icon: <Award className="w-4 h-4" /> },
  ];

  const tutorialArtByIndex = [cardPolicePatrol, openWorldSplash, cardCityHeist];

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col bg-[#090a0e]/95 pointer-events-auto overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Open World Menu Hub"
    >
      {/* Atmospheric Key Art Backdrop */}
      <img
        src={openWorldSplash}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${
          mode === 'title' ? 'opacity-25' : 'opacity-10'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(9,10,14,0.86) 0%, rgba(9,10,14,0.78) 45%, rgba(9,10,14,0.96) 100%)',
        }}
      />

      {/* Top 3-Zone Navigation Bar */}
      <header className="relative z-10 shrink-0 border-b border-amber-400/20 bg-[#0d0f15]/95 px-4 sm:px-6 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 landscape:pt-[max(6px,env(safe-area-inset-top))] landscape:pb-1.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={openWorldLogo}
              alt="Open World badge crest"
              className="w-10 h-10 landscape:w-8 landscape:h-8 rounded-lg object-cover shrink-0 border border-amber-400/60 shadow-md"
            />
            <div className="min-w-0">
              <div className="font-display text-2xl sm:text-3xl landscape:text-xl tracking-wider text-white leading-none truncate">
                OPEN WORLD
              </div>
              <div className="text-[11px] landscape:hidden sm:landscape:block text-amber-300/90 font-medium truncate">
                {mode === 'title'
                  ? `${GHANA_CITIES.length} Cities · 100x Scale · 250+ Police & Free-Roam Ops`
                  : `Lvl ${hud.story.levelNumber} · ${hud.story.rankTitle} · ${hud.district}`}
              </div>
            </div>
          </div>

          {/* Desktop Centered Nav */}
          <nav className="hidden lg:flex items-center gap-1 bg-[#141720] p-1 rounded-lg border border-white/10">
            {pages.map((p) => {
              const active = activePage === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePage(p.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
          </nav>

          {/* Header Actions & PWA Install */}
          <div className="flex items-center gap-2 shrink-0">
            <OfflineIndicator />
            <PWAInstallButton compact />
            <div className="hidden sm:flex items-center gap-2">
              {mode === 'paused' && (
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="px-3.5 py-2 rounded-md bg-[#181b24] hover:bg-white/15 border border-white/15 text-stone-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-emerald-400" />
                  <span>World Map</span>
                </button>
              )}
              <button
                type="button"
                onClick={handlePrimaryDeploy}
                className="px-4 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {mode === 'title'
                    ? `Play as ${inspectedProfile.alias}`
                    : 'Resume Game'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Tablet & Mobile Horizontal Page Strip */}
        <nav className="lg:hidden mt-2 landscape:mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {pages.map((p) => {
            const active = activePage === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePage(p.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-zinc-950'
                    : 'bg-[#141720] border border-white/12 text-stone-300'
                }`}
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Scrollable Content Stage */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain px-4 sm:px-6 py-4 landscape:py-3">
        <div className="max-w-7xl mx-auto">
          {/* PAGE 1: PLAY / OVERVIEW */}
          {activePage === 'play' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Hero / Current Character Card */}
              <div className="lg:col-span-5 rounded-xl bg-[#12141b]/95 border border-amber-400/20 p-5 flex flex-col justify-between gap-4 shadow-xl">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400 mb-1">
                    {mode === 'title' ? 'Active Protagonist' : 'Current Character'}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl tracking-wider text-white leading-none">
                    {activeProfile.name}
                  </h2>
                  <p className="text-xs text-stone-300 mt-1">
                    {activeProfile.role} · {activeProfile.hometown}
                  </p>
                  <p className="text-sm text-stone-200 mt-3 leading-relaxed">
                    {activeProfile.bio}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-white/10">
                  <div className="p-2.5 rounded-lg bg-[#0d0f15] border border-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-stone-400">Cash</div>
                    <div className="font-mono-tabular text-sm font-bold text-emerald-400">
                      ₵{(mode === 'paused' ? hud.cash : activeProfile.startingCash).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0d0f15] border border-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-stone-400">Health</div>
                    <div className="font-mono-tabular text-sm font-bold text-white">
                      {mode === 'paused' ? `${hud.health}%` : activeProfile.maxHealth}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0d0f15] border border-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-stone-400">Starter</div>
                    <div className="text-xs font-semibold text-amber-300 truncate">
                      {WEAPON_SPECS[activeProfile.starterWeapon].name.split(' ')[0]}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePage('characters')}
                    className="px-3.5 py-2.5 rounded-md bg-[#1a1d27] hover:bg-white/15 border border-white/12 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    <span>Browse 8 3D Characters</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage('settings')}
                    className="px-3.5 py-2.5 rounded-md bg-[#1a1d27] hover:bg-white/15 border border-white/12 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5 text-amber-300" />
                    <span>Settings</span>
                  </button>
                </div>
              </div>

              {/* Simplified Mission & Tutorial Launchpad */}
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="relative overflow-hidden rounded-xl bg-[#12141b]/95 border border-amber-400/25 p-4 sm:p-5 shadow-xl">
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
                        'linear-gradient(95deg, rgba(13,15,21,0.97) 0%, rgba(13,15,21,0.88) 56%, rgba(13,15,21,0.62) 100%)',
                    }}
                  />
                  <div className="relative z-10">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                        Level {hud.story.levelNumber} / 250+ · {hud.story.rankTitle}
                      </div>
                      <div className="text-[11px] font-mono-tabular font-semibold text-emerald-300">
                        {hud.story.totalLevelsCompleted} Ops Cleared
                      </div>
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl tracking-wider text-white">
                      {hud.story.chapterTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-200 mt-1 mb-4">
                      {hud.story.objective}
                    </p>

                    {/* 250+ Level Quick Jump */}
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
                      {[
                        { lvl: 1, label: 'Lvl 1 Patrol' },
                        { lvl: 10, label: 'Lvl 10 Lord' },
                        { lvl: 25, label: 'Lvl 25 Raid' },
                        { lvl: 50, label: 'Lvl 50 Boss' },
                        { lvl: 100, label: 'Lvl 100 Elite' },
                        { lvl: 250, label: 'Lvl 250 Final' },
                      ].map((tier) => (
                        <button
                          key={tier.lvl}
                          type="button"
                          onClick={() => onStartLevel(tier.lvl)}
                          className={`py-2 px-2 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            hud.story.levelNumber === tier.lvl
                              ? 'bg-amber-400 text-zinc-950'
                              : 'bg-[#0d0f15]/90 border border-white/15 text-stone-200 hover:border-amber-400'
                          }`}
                        >
                          {tier.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handlePrimaryDeploy}
                        className="px-5 py-2.5 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-md"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>{mode === 'title' ? `Launch as ${activeProfile.alias}` : 'Resume Police Ops'}</span>
                      </button>
                      {mode === 'paused' && (
                        <>
                          <button
                            type="button"
                            onClick={onRespawn}
                            className="px-4 py-2.5 rounded-md bg-[#181b24]/95 hover:bg-white/15 border border-white/15 text-stone-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Respawn</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSwitchCharacter(hud.characterId, true)}
                            className="px-4 py-2.5 rounded-md bg-[#181b24]/95 hover:bg-white/15 border border-white/15 text-stone-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                            <span>Reset Lvl 1</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setActivePage('cities')}
                        className="px-4 py-2.5 rounded-md bg-[#181b24]/95 hover:bg-white/15 border border-white/15 text-stone-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{GHANA_CITIES.length} Cities</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Interactive Tutorial Modes with Key Art Headers */}
                <div className="rounded-xl bg-[#12141b]/95 border border-amber-400/20 p-4 sm:p-5 shadow-xl">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                        Interactive Tutorial Modes
                      </span>
                    </div>
                    <span className="text-[11px] text-stone-400">Guided step-by-step practice</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {TUTORIAL_MODES.map((tut, idx) => (
                      <div
                        key={tut.id}
                        className="rounded-lg bg-[#0d0f15] border border-white/10 overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative h-20 w-full overflow-hidden">
                            <img
                              src={tutorialArtByIndex[idx % tutorialArtByIndex.length]}
                              alt=""
                              aria-hidden="true"
                              className="w-full h-full object-cover opacity-75"
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-[#0d0f15] via-[#0d0f15]/45 to-transparent"
                            />
                            <span className="absolute bottom-1.5 left-2.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              {tut.badge}
                            </span>
                          </div>
                          <div className="px-3 pt-1.5 pb-2">
                            <div className="text-xs font-bold text-white">{tut.title}</div>
                            <p className="text-[11px] text-stone-300 mt-1 leading-snug">{tut.summary}</p>
                          </div>
                        </div>
                        <div className="px-3 pb-3">
                          <button
                            type="button"
                            onClick={() => onStartTutorial(tut.id)}
                            className="w-full py-2 px-3 rounded bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
            </div>
          )}

          {/* PAGE 2: 3D CHARACTER SELECTION LIBRARY */}
          {activePage === 'characters' && (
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

                <div className="relative h-[220px] landscape:h-[175px] sm:h-[300px] lg:h-[390px] w-full">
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
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-stone-300">
                      Select Playable Character ({CHARACTER_ORDER.length} Custom 3D Models)
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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

                {/* Character Dossier & Deploy CTA */}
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

          {/* PAGE 3: OPEN WORLD CITIES & REGIONS */}
          {activePage === 'cities' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl tracking-wider text-white">
                    {GHANA_CITIES.length} OPEN-WORLD CITIES &amp; REGIONS
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-300">
                    Deploy or fast travel directly across a 100× expanded world packed with homes, churches, shops &amp; patrols.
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

              {/* City Search & Biome Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={citySearch}
                    onChange={(e) => setCitySearch(e.target.value)}
                    placeholder={`Search ${GHANA_CITIES.length} cities or regions...`}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0d0f15] border border-white/15 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(['all', 'coast', 'forest', 'volta', 'savanna'] as const).map((biome) => (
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
                      {biome === 'all' ? `All (${GHANA_CITIES.length})` : biome}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredCities.map((city) => {
                  const info = CITY_HIGHLIGHTS[city.id];
                  return (
                    <div
                      key={city.id}
                      className="rounded-xl bg-[#12141b]/95 border border-white/12 p-4 flex flex-col justify-between gap-3 hover:border-amber-400/40 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                            {info?.subtitle ?? city.region}
                          </span>
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: info?.color ?? city.color }}
                          />
                        </div>
                        <h3 className="font-display text-2xl tracking-wider text-white">{city.name}</h3>
                        <p className="text-xs text-stone-300 mt-1">{info?.landmarks ?? city.description}</p>
                        <div className="mt-2.5 pt-2.5 border-t border-white/10 text-[11px] text-stone-400">
                          <span className="text-emerald-400 font-semibold">Enterables: </span>
                          {info?.enterables ?? 'Community Church · Residential Homes · Chop Bar · Armory · Bank'}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onFastTravel(city.id)}
                        className="w-full py-2.5 px-3 rounded-md bg-[#181b24] hover:bg-amber-400 hover:text-zinc-950 border border-white/10 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>{mode === 'title' ? `Deploy to ${city.name}` : `Fast Travel to ${city.name}`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PAGE 4: GARAGE & ARMORY */}
          {activePage === 'garage' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Custom Paint Respray & Fleet Specs */}
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="rounded-xl bg-[#12141b]/95 border border-white/12 p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Paintbrush className="w-4 h-4 text-amber-400" />
                    <h3 className="font-display text-xl tracking-wider text-white">
                      KANTANKA &amp; STREET VEHICLE RESPRAY
                    </h3>
                  </div>
                  <p className="text-xs text-stone-300 mb-3">
                    Apply a custom metallic gloss finish to your current or starter ride.
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {RESPRAY_SWATCHES.map((sw) => (
                      <button
                        key={sw.name}
                        type="button"
                        onClick={() => onApplyRespray(sw.hex)}
                        className="p-2 rounded-lg bg-[#0d0f15] border border-white/12 hover:border-amber-400 flex flex-col items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <span
                          className="w-6 h-6 rounded-full border border-white/25"
                          style={{ backgroundColor: sw.css }}
                        />
                        <span className="text-[10px] font-semibold text-stone-200 whitespace-nowrap">
                          {sw.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[#12141b]/95 border border-white/12 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-stone-300 mb-3">
                    Open World Vehicle Fleet ({vehicleRows.length} Drivable Models)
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
                              {spec.isPolice ? 'GPS Interceptor' : spec.kind} · {spec.mass} kg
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

              {/* 5-Weapon Armory */}
              <div className="lg:col-span-5 rounded-xl bg-[#12141b]/95 border border-white/12 p-4 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-rose-400" />
                  <h3 className="font-display text-xl tracking-wider text-white">ARMORY &amp; LOADOUT</h3>
                </div>
                <div className="flex flex-col gap-2">
                  {WEAPON_ORDER.map((wId, idx) => {
                    const w = WEAPON_SPECS[wId];
                    const active = hud.weaponId === wId;
                    return (
                      <div
                        key={wId}
                        className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-amber-400/15 border-amber-400'
                            : 'bg-[#0d0f15] border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white">
                            [{idx + 1}] {w.name}
                          </div>
                          <div className="text-[11px] text-stone-400 mt-0.5">
                            DMG {w.damage}{w.pellets > 1 ? `×${w.pellets}` : ''} · Range {w.range}m ·{' '}
                            {w.isMelee ? 'Melee' : `Rate ${(1 / w.fireInterval).toFixed(1)}/s`}
                          </div>
                        </div>
                        {mode === 'paused' && (
                          <button
                            type="button"
                            onClick={() => onSelectWeapon(wId)}
                            className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-amber-400 text-zinc-950'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {active ? 'Equipped' : 'Equip'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PAGE 5: MULTIPAGE SETTINGS */}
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
              <div className="lg:col-span-9 rounded-xl bg-[#12141b]/95 border border-white/12 p-5">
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

                    {/* Graphics Quality */}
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

                    {/* Dynamic Shadows Toggle + FOV Slider */}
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

                    {/* Camera Angle */}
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

                    {/* Time of Day */}
                    <div>
                      <div className="text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                        <span>Time of Day</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TIME_OPTIONS.map((tod) => (
                          <button
                            key={tod.id}
                            type="button"
                            onClick={() => onCycleTime(tod.id)}
                            className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              hud.timeOfDay === tod.id
                                ? 'bg-amber-400 text-zinc-950'
                                : 'bg-[#0d0f15] border border-white/10 text-stone-300 hover:text-white'
                            }`}
                          >
                            {tod.label}
                          </button>
                        ))}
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

                {settingsTab === 'controls' && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h3 className="font-display text-2xl tracking-wider text-white">
                        CONTROLS &amp; TOUCH
                      </h3>
                      <p className="text-xs text-stone-400">
                        Configure mobile touch overlays, camera orbit sensitivity, and review keybindings.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10">
                        <div className="text-xs font-bold text-white mb-2">On-Screen Touch Controls</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['auto', 'on', 'off'] as TouchModePref[]).map((pref) => (
                            <button
                              key={pref}
                              type="button"
                              onClick={() => onChangeTouchMode(pref)}
                              className={`py-2 rounded text-xs font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                                touchModePref === pref
                                  ? 'bg-amber-400 text-zinc-950'
                                  : 'bg-white/5 text-stone-300 hover:text-white'
                              }`}
                            >
                              {pref}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-4 rounded-lg bg-[#0d0f15] border border-white/10">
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
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10 space-y-1.5">
                        <div className="font-bold text-amber-400 uppercase tracking-wider mb-1">
                          On-Foot &amp; Combat
                        </div>
                        <div className="flex justify-between text-stone-300"><span>Move / Sprint</span><span className="font-mono-tabular text-white">WASD + Shift</span></div>
                        <div className="flex justify-between text-stone-300"><span>Jump / Dodge Roll</span><span className="font-mono-tabular text-white">Space / V</span></div>
                        <div className="flex justify-between text-stone-300"><span>Fire / Punch</span><span className="font-mono-tabular text-white">Click / Right Click</span></div>
                        <div className="flex justify-between text-stone-300"><span>Switch Weapons</span><span className="font-mono-tabular text-white">1–5 or Wheel</span></div>
                        <div className="flex justify-between text-stone-300"><span>Enter Building / Trade</span><span className="font-mono-tabular text-white">E</span></div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0d0f15] border border-white/10 space-y-1.5">
                        <div className="font-bold text-emerald-400 uppercase tracking-wider mb-1">
                          Vehicles &amp; Navigation
                        </div>
                        <div className="flex justify-between text-stone-300"><span>Hijack / Enter / Exit Car</span><span className="font-mono-tabular text-white">F</span></div>
                        <div className="flex justify-between text-stone-300"><span>Drive / Handbrake</span><span className="font-mono-tabular text-white">WASD + Space</span></div>
                        <div className="flex justify-between text-stone-300"><span>Horn / Lights / Siren</span><span className="font-mono-tabular text-white">H / L / X</span></div>
                        <div className="flex justify-between text-stone-300"><span>FM Radio / Next Station</span><span className="font-mono-tabular text-white">R / N</span></div>
                        <div className="flex justify-between text-stone-300"><span>World Map / Camera</span><span className="font-mono-tabular text-white">M / C</span></div>
                        <div className="flex justify-between text-stone-300"><span>Pause Menu</span><span className="font-mono-tabular text-white">P or Esc</span></div>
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

      {/* Mobile Sticky Bottom CTA Bar (Always Reachable without Scrolling in Portrait & Landscape) */}
      <footer className="relative z-10 sm:hidden shrink-0 border-t border-amber-400/20 bg-[#0d0f15]/95 px-4 pt-2 landscape:pt-1.5 pb-[max(16px,env(safe-area-inset-bottom))] landscape:pb-[max(10px,env(safe-area-inset-bottom))] flex items-center gap-2">
        {mode === 'paused' && (
          <button
            type="button"
            onClick={onOpenMap}
            className="py-2.5 landscape:py-2 px-3.5 rounded-md bg-[#181b24] border border-white/15 text-emerald-400 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Map</span>
          </button>
        )}
        <button
          type="button"
          onClick={handlePrimaryDeploy}
          className="flex-1 py-2.5 landscape:py-2 px-4 rounded-md bg-amber-400 active:bg-amber-300 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shadow-md"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>
            {mode === 'title'
              ? `Play as ${inspectedProfile.alias}`
              : 'Resume Game'}
          </span>
        </button>
      </footer>
    </div>
  );
};
