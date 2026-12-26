import { continentOf, type Continent } from '../game/continents';
import { uiSound } from '../uiSound';
import { checkForUpdate, updateNow, useOffline } from '../updates';
import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Minus, Orbit, Play, Plus, RefreshCw, Rocket, Search } from 'lucide-react';
import { missionStory } from '../game/missionStory';
import menuRiver from '../assets/images/menu_river.jpg';
import type { GamepadMenuAction } from '../game/gamepad';
import { CharacterPreview3D } from './CharacterPreview3D';
import { GameLogo, GameEmblem } from './GameLogo';
import { PauseScreen } from './PauseScreen';
import type { TouchModePref } from './GameHud';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { Confirm, Choice, Meter, money, placeName, SignArrow, Switch, WeaponIcon, Medal } from './ui';
import { SearchInput } from './SearchInput';
import { RADIO_STATIONS, SONG_COUNT, saveAllSongs, songsSaved } from '../game/music';
import { CHARACTER_ORDER, CHARACTER_PROFILES, TOTAL_POLICE_CAMPAIGN_LEVELS } from '../game/storyData';
import { getCampaignMission } from '../game/campaign';
import { loadProgress, suddenStops } from '../game/progress';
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
import { VEHICLE_SPECS, WEAPON_ORDER, WEAPON_SPECS, WORLD_CITIES } from '../game/worldLogic';

export type HubPageId = 'missions' | 'loadout' | 'cities' | 'settings';
export type LoadoutSubTab = 'operators' | 'armory' | 'garage';
export type SettingsTabId = 'controls' | 'graphics' | 'audio' | 'career' | 'game';
type MissionTab = 'story' | 'history' | 'lessons';
type CityFilter = 'all' | 'spaceports' | Continent;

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
  onRetryMission: () => void;
  onFastTravel: (cityId: string) => void;
  onTravelSpace: (dest: WorldRealm, cityId?: string) => void;
  onOpenMap: () => void;
  onPlanFlight?: () => void;
  onResetProgress?: () => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onApplyRespray: (colorHex: number) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onSetShadowsEnabled: (enabled: boolean) => void;
  onSetBlood: (on: boolean) => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onSetCameraFov: (fov: number) => void;
  onSetCameraSensitivity: (sens: number) => void;
  onSetSteerSensitivity: (sens: number) => void;
  onSetUiSounds: (on: boolean) => void;
  onCycleTime: (tod?: TimeOfDay) => void;
  onSetMasterVolume: (vol: number) => void;
  onSetMusicVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleRadio: () => void;
  onSelectRadioStation: (idx: number) => void;
  onChangeTouchMode: (pref: TouchModePref) => void;
  onChangeSteerStyle: (style: 'wheel' | 'arrows') => void;
  onChangeControlSize: (size: 'normal' | 'large' | 'xl') => void;
}

const PAINTS: Array<{ name: string; hex: number }> = [
  { name: 'Gold', hex: 0xf59e0b },
  { name: 'Green', hex: 0x10b981 },
  { name: 'Red', hex: 0xe11d48 },
  { name: 'Blue', hex: 0x06b6d4 },
  { name: 'White', hex: 0xf8fafc },
  { name: 'Violet', hex: 0x8b5cf6 },
];

const PAGES: Array<{ id: HubPageId; label: string }> = [
  { id: 'missions', label: 'Missions' },
  { id: 'loadout', label: 'Character' },
  { id: 'cities', label: 'Cities' },
  { id: 'settings', label: 'Settings' },
];

const CAMERAS: Array<{ id: CameraMode; label: string }> = [
  { id: 'chase-far', label: 'Far' },
  { id: 'chase-close', label: 'Close' },
  { id: 'hood', label: 'Bonnet' },
  { id: 'cinematic', label: 'Cinematic' },
];

const QUALITIES: Array<{ id: GraphicsQuality; label: string; note: string }> = [
  { id: 'fast', label: 'Fast', note: 'Smoothest, no shadows' },
  { id: 'balanced', label: 'Balanced', note: 'Sharp, with shadows' },
  { id: 'high', label: 'High', note: 'Sharpest shadows, longest view' },
];

const INPUTS: Array<{ id: TouchModePref; label: string; note: string }> = [
  { id: 'auto', label: 'Automatic', note: 'Touch on phones, keys on computers' },
  { id: 'on', label: 'Touch buttons', note: 'Always show them' },
  { id: 'off', label: 'Keyboard and mouse', note: 'Never show touch buttons' },
];

const CITY_FILTERS: Array<{ id: CityFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'africa', label: 'Africa' },
  { id: 'asia', label: 'Asia' },
  { id: 'europe', label: 'Europe' },
  { id: 'namerica', label: 'North America' },
  { id: 'samerica', label: 'South America' },
  { id: 'oceania', label: 'Oceania' },
  { id: 'spaceports', label: 'Spaceports' },
];

const KEY_HELP: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: 'Keyboard',
    rows: [
      ['Move or drive', 'W A S D'],
      ['Run', 'Shift'],
      ['Jump, or drift', 'Space'],
      ['Shoot or punch', 'Click'],
      ['Shoot while driving', 'G or click'],
      ['Kick', 'K'],
      ['Change weapon', '1 to 6'],
      ['Get in or out', 'F'],
      ['Use, talk, enter', 'E'],
      ['Map', 'M'],
      ['Camera', 'C'],
      ['Pause', 'Esc'],
    ],
  },
  {
    title: 'Controller on foot',
    rows: [
      ['Move', 'Left stick'],
      ['Look', 'Right stick'],
      ['Run', 'L3'],
      ['Kick', 'R3'],
      ['Fire', 'RT'],
      ['Lock on', 'LT'],
      ['Jump', 'A'],
      ['Dodge', 'B'],
      ['Use', 'X'],
      ['Get in', 'Y'],
      ['Change weapon', 'LB, RB'],
    ],
  },
  {
    title: 'Controller driving',
    rows: [
      ['Gas', 'RT'],
      ['Brake', 'LT'],
      ['Steer', 'Left stick'],
      ['Drift', 'A or B'],
      ['Horn', 'X'],
      ['Get out', 'Y'],
      ['Shoot', 'LB'],
      ['Lights', 'L3'],
      ['Radio', 'RB'],
      ['Map', 'Back'],
      ['Pause', 'Start'],
    ],
  },
];

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const cssHex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

const Tabs = <T extends string>({
  value,
  tabs,
  onPick,
  prefix,
  aside,
}: {
  value: T;
  tabs: ReadonlyArray<{ id: T; label: string }>;
  onPick: (id: T) => void;
  prefix: string;
  aside?: React.ReactNode;
}) => (
  <div className="flex gap-6 short:gap-5 border-b-2 border-white/12 shrink-0 overflow-x-auto no-scrollbar" role="tablist">
    {tabs.map((t) => (
      <button
        key={t.id}
        type="button"
        role="tab"
        aria-selected={value === t.id}
        data-testid={`${prefix}-${t.id}`}
        onClick={() => onPick(t.id)}
        className={`min-h-11 short:min-h-10 -mb-0.5 border-b-4 font-bold text-base whitespace-nowrap ${
          value === t.id ? 'border-white text-white' : 'border-transparent text-mist hover:text-white'
        }`}
      >
        {t.label}
      </button>
    ))}
    {aside && <div className="ml-auto self-center text-sm text-mist whitespace-nowrap num">{aside}</div>}
  </div>
);

const Setting: React.FC<{ title: string; note?: React.ReactNode; inline?: boolean; children?: React.ReactNode }> = ({ title, note, inline, children }) => (
  <section
    className={`py-4 short:py-3 border-b border-white/10 last:border-0 ${
      inline ? 'flex items-center justify-between gap-6' : 'grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-2 lg:gap-6 lg:items-center'
    }`}
  >
    <div className="min-w-0">
      <h3 className="font-bold text-base leading-tight">{title}</h3>
      {note && <p className="text-sm text-mist leading-snug mt-0.5">{note}</p>}
    </div>
    {children && <div className={inline ? 'shrink-0' : 'min-w-0'}>{children}</div>}
  </section>
);

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="pt-5 short:pt-3">
    <h2 className="font-display text-3xl short:text-2xl leading-none">{title}</h2>
    {children}
  </section>
);

/** Is the game itself saved on this device, and is there a newer one? */
const OfflineSettings: React.FC = () => {
  const o = useOffline();
  const built = new Date(__BUILT__).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  const pct = o.total ? Math.floor((o.saved / o.total) * 100) : 0;
  const note = !o.able
    ? 'This browser cannot save the game.'
    : o.ready
      ? 'The game is saved on this device. It opens and plays with no connection.'
      : o.failed
        ? 'Saving stopped before the end. Connect to the internet and it carries on from there.'
        : 'Saving the game to this device. You can play while it finishes.';
  return (
    <>
      <Setting title="Play without internet" note={note} inline>
        <span data-testid="offline-state" className={`num font-display text-3xl short:text-2xl leading-none ${o.ready ? 'text-mint' : 'text-white'}`}>
          {!o.able ? '' : o.ready ? 'Ready' : `${pct}%`}
        </span>
      </Setting>
      <Setting title="Game version" note={o.update ? 'A newer version is ready. Your progress is kept.' : `From ${built}. New versions download by themselves.`} inline>
        {o.update ? (
          <button type="button" className="btn btn-main" onClick={() => void updateNow()}>
            Update now
          </button>
        ) : (
          <button type="button" className="btn" disabled={!o.able || o.checking} onClick={() => void checkForUpdate()}>
            {o.checking ? 'Checking' : 'Check for updates'}
          </button>
        )}
      </Setting>
    </>
  );
};

/** Songs are kept as you hear them; this fetches the rest so they all play with no connection. */
const SaveMusic: React.FC = () => {
  const [saved, setSaved] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void songsSaved().then(setSaved);
  }, []);
  const done = saved !== null && saved >= SONG_COUNT;
  const save = async () => {
    setBusy(true);
    setFailed(false);
    const n = await saveAllSongs(setSaved);
    setBusy(false);
    setFailed(n < SONG_COUNT);
  };
  const note = failed
    ? 'Some songs did not download. Check your connection and save again.'
    : done
      ? 'Every song is saved on this device.'
      : 'Songs are saved as you hear them. Saving them all uses 37 MB of data.';
  return (
    <Setting title="Music without internet" note={note} inline>
      <button type="button" className="btn" disabled={busy || done} onClick={save}>
        {done ? 'All saved' : busy ? `Saving ${saved ?? 0} of ${SONG_COUNT}` : 'Save all music'}
      </button>
    </Setting>
  );
};

/** Only shown once the game has been cut off mid-play: what to pass on when asking for help. */
const StopNote: React.FC = () => {
  const [stop] = useState(() => suddenStops()[0]);
  if (!stop) return null;
  const when = new Date(stop.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const where = stop.place ? ` near ${stop.place}` : '';
  return (
    <Setting
      title="Last sudden stop"
      note={`${when}${where}, after ${stop.minutes || 1} ${stop.minutes > 1 ? 'minutes' : 'minute'}. ${stop.noPicture ? 'The phone took the graphics away.' : 'The phone closed the game.'}`}
    >
      {null}
    </Setting>
  );
};

const Slider: React.FC<{ label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }> = ({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}) => {
  const go = (v: number) => {
    const to = Math.max(min, Math.min(max, v));
    if (to === value) return;
    uiSound('move');
    onChange(to);
  };
  return (
    <div className="flex items-center gap-2">
      <button type="button" data-ui="quiet" aria-label={`${label}: less`} disabled={value <= min} onClick={() => go(value - step)} className="btn !px-0 w-11 shrink-0">
        <Minus className="w-5 h-5" strokeWidth={3} />
      </button>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => go(Number(e.target.value))}
        style={{ '--fill': `calc(${((value - min) / (max - min)) * 100}% + ${7 - ((value - min) / (max - min)) * 14}px)` } as React.CSSProperties}
        className="flex-1 min-w-0 mx-2"
      />
      <button type="button" data-ui="quiet" aria-label={`${label}: more`} disabled={value >= max} onClick={() => go(value + step)} className="btn !px-0 w-11 shrink-0">
        <Plus className="w-5 h-5" strokeWidth={3} />
      </button>
      <span className="num font-display text-2xl w-16 text-right leading-none">
        {value}
        {unit}
      </span>
    </div>
  );
};

const steerWords = (s: number) =>
  s < 0.75 ? 'Turns gently' : s < 0.95 ? 'Turns a little less than normal' : s <= 1.05 ? 'Normal' : s < 1.5 ? 'Turns harder than normal' : 'Turns very hard';

declare const __BUILT__: string;

export const GameMenuHub: React.FC<GameMenuHubProps> = ({
  mode,
  hud,
  selectedCharacter,
  touchModePref,
  steerStyle,
  controlSize,
  initialPage = 'missions',
  onRegisterGamepadMenuAction,
  onStartCharacter,
  onSwitchCharacter,
  onStartLevel,
  onStartTutorial,
  onResume,
  onRespawn,
  onRetryMission,
  onFastTravel,
  onTravelSpace,
  onOpenMap,
  onPlanFlight,
  onResetProgress,
  onSelectWeapon,
  onApplyRespray,
  onSetGraphicsQuality,
  onSetShadowsEnabled,
  onSetBlood,
  onSetCameraMode,
  onSetCameraFov,
  onSetCameraSensitivity,
  onSetSteerSensitivity,
  onSetUiSounds,
  onSetMasterVolume,
  onSetMusicVolume,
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
  const [missionTab, setMissionTab] = useState<MissionTab>('story');
  const [charId, setCharId] = useState<CharacterId>(mode === 'paused' ? hud.characterId : selectedCharacter);
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>(CHARACTER_PROFILES[charId].starterWeapon);
  const [citySearch, setCitySearch] = useState('');
  const [cityFilter, setCityFilter] = useState<CityFilter>('all');

  // Saved on this device: which missions are passed and when
  const progress = useMemo(() => loadProgress(), [hud.story.totalLevelsCompleted, hud.story.unlockedLevel, mode]);
  const unlockedLevel = Math.max(1, hud.story.unlockedLevel ?? progress.unlockedLevel);
  const passed = useMemo(() => new Set(progress.history.map((r) => r.level)), [progress]);
  const clampLevel = (l: number) => Math.min(TOTAL_POLICE_CAMPAIGN_LEVELS, Math.max(1, Math.floor(l)));
  const [level, setLevel] = useState(clampLevel(hud.story.levelNumber));
  useEffect(() => setLevel(clampLevel(hud.story.levelNumber)), [hud.story.levelNumber]);
  const missionActs = useMemo(() => {
    const acts: Array<{ title: string; levels: number[] }> = [];
    for (let l = 1; l <= TOTAL_POLICE_CAMPAIGN_LEVELS; l++) {
      const m = getCampaignMission(l);
      const last = acts[acts.length - 1];
      if (last?.title === m.actTitle) last.levels.push(l);
      else acts.push({ title: m.actTitle, levels: [l] });
    }
    return acts;
  }, []);
  const chosen = getCampaignMission(level);

  const profile = CHARACTER_PROFILES[charId];
  const vehicles = useMemo(() => Object.values(VEHICLE_SPECS), []);
  const cities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    return WORLD_CITIES.filter((c) => {
      const ok = cityFilter === 'all' || (cityFilter === 'spaceports' ? Boolean(c.isSpaceport) : continentOf(c.country) === cityFilter);
      return ok && (!q || [c.name, c.country ?? 'Ghana', c.region].some((t) => t.toLowerCase().includes(q)));
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [citySearch, cityFilter]);

  // The title screen, and the pause menu, come first; the full pages open from them.
  const [front, setFront] = useState(true);
  const [frontIdx, setFrontIdx] = useState(0);
  const [asking, setAsking] = useState<{ title: string; note: string; yes: string; run: () => void } | null>(null);
  const offline = useOffline();
  const goFront = () => {
    uiSound('back');
    setFront(true);
  };
  // Escape steps back to the menu instead of dropping you into the game
  useEffect(() => {
    if (front || asking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.documentElement.classList.contains('kb-open')) return;
      e.preventDefault();
      e.stopPropagation();
      goFront();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [front, asking]);
  // open the mission list where you are in it
  useEffect(() => {
    if (front || activePage !== 'missions' || missionTab !== 'story') return;
    document.querySelector(`[data-testid="level-${level}"]`)?.scrollIntoView({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, activePage, missionTab]);
  const pauseNavRef = React.useRef<((a: 'up' | 'down' | 'confirm' | 'back') => void) | null>(null);

  const inspect = (id: CharacterId) => {
    setCharId(id);
    setPreviewWeapon(CHARACTER_PROFILES[id].starterWeapon);
  };
  const cycleCharacter = (dir: 1 | -1) =>
    inspect(CHARACTER_ORDER[(CHARACTER_ORDER.indexOf(charId) + dir + CHARACTER_ORDER.length) % CHARACTER_ORDER.length]);
  const play = () => {
    if (mode === 'title') onStartCharacter(charId);
    else {
      if (charId !== hud.characterId) onSwitchCharacter(charId, false);
      onResume();
    }
  };
  const openPage = (page: HubPageId) => {
    setActivePage(page);
    if (page === 'loadout') setLoadoutTab('operators');
    setFront(false);
  };

  const frontItems: Array<{ id: string; label: string; run: () => void }> = [
    { id: 'story', label: 'Play', run: play },
    { id: 'missions', label: 'Missions', run: () => openPage('missions') },
    { id: 'characters', label: 'Characters', run: () => openPage('loadout') },
    { id: 'world', label: 'Cities', run: () => openPage('cities') },
    { id: 'settings', label: 'Settings', run: () => openPage('settings') },
  ];
  const showFront = mode === 'title' && front;

  // Gamepad: LB/RB changes page, A chooses, B goes back
  useEffect(() => {
    if (!onRegisterGamepadMenuAction) return;
    onRegisterGamepadMenuAction((action) => {
      if (!action) return;
      if (mode === 'paused' && front) {
        if (action === 'up' || action === 'down' || action === 'confirm' || action === 'back') pauseNavRef.current?.(action);
        return;
      }
      if (asking) {
        if (action === 'back') {
          uiSound('back');
          setAsking(null);
        }
        return;
      }
      uiSound(action === 'confirm' ? 'go' : action === 'back' ? 'back' : 'move');
      if (showFront) {
        if (action === 'down') setFrontIdx((i) => (i + 1) % frontItems.length);
        else if (action === 'up') setFrontIdx((i) => (i - 1 + frontItems.length) % frontItems.length);
        else if (action === 'left') cycleCharacter(-1);
        else if (action === 'right') cycleCharacter(1);
        else if (action === 'confirm') frontItems[frontIdx].run();
        return;
      }
      if (action === 'prevTab' || action === 'nextTab') {
        const d = action === 'nextTab' ? 1 : -1;
        setActivePage((cur) => PAGES[(PAGES.findIndex((p) => p.id === cur) + d + PAGES.length) % PAGES.length].id);
      } else if (action === 'confirm') play();
      else if (action === 'back') setFront(true);
      else if (action === 'left') cycleCharacter(-1);
      else if (action === 'right') cycleCharacter(1);
    });
    return () => onRegisterGamepadMenuAction(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterGamepadMenuAction, activePage, charId, mode, hud.characterId, front, frontIdx, asking]);

  // Keyboard on the title screen: arrows or W/S, Enter, Q/E to change character
  useEffect(() => {
    if (!showFront) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowdown' || k === 's') setFrontIdx((i) => (i + 1) % frontItems.length);
      else if (k === 'arrowup' || k === 'w') setFrontIdx((i) => (i - 1 + frontItems.length) % frontItems.length);
      else if (k === 'arrowleft' || k === 'q') cycleCharacter(-1);
      else if (k === 'arrowright' || k === 'e') cycleCharacter(1);
      else if (k === 'enter' || k === ' ') frontItems[frontIdx]?.run();
      else return;
      uiSound(k === 'enter' || k === ' ' ? 'go' : 'move');
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (mode === 'paused' && front) {
    return (
      <PauseScreen
        hud={hud}
        onResume={onResume}
        onOpenMap={onOpenMap}
        onPlanFlight={onPlanFlight}
        onRetryMission={onRetryMission}
        onRespawn={() => {
          onRespawn();
          onResume();
        }}
        onOpenPage={openPage}
        registerNav={(h) => {
          pauseNavRef.current = h;
        }}
      />
    );
  }

  if (showFront) {
    const next = getCampaignMission(clampLevel(hud.story.levelNumber));
    return (
      <div
        data-testid="game-menu-hub"
        className="absolute inset-0 z-30 overflow-hidden bg-night text-white pointer-events-auto select-none flex"
        role="dialog"
        aria-modal="true"
        aria-label="Open World main menu"
      >
        <img src={menuRiver} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full object-cover" />

        <div className="relative z-10 h-full w-[430px] short:w-[312px] shrink-0 bg-night flex flex-col justify-between gap-3 short:gap-1.5 pl-[max(24px,env(safe-area-inset-left))] pr-6 short:pr-4 py-9 short:py-3">
          <GameLogo />
          <nav aria-label="Main menu" className="flex flex-col gap-1 short:gap-0">
            <button
              type="button"
              data-testid="front-story"
              data-start="true"
              onMouseEnter={() => setFrontIdx(0)}
              onFocus={() => setFrontIdx(0)}
              onClick={play}
              className="sign text-left flex items-center gap-4 short:gap-3 px-5 py-4 short:px-3.5 short:py-2 mb-4 short:mb-2 transition-transform"
              style={frontIdx === 0 ? { outline: '4px solid #ffc928', outlineOffset: '5px' } : undefined}
            >
              <span className="flex-1 min-w-0">
                <span className="block font-display text-6xl short:text-[38px] leading-[0.85] pt-1">Play</span>
                <span className="flex items-center gap-2 mt-2 short:mt-1 text-lg short:text-[15px] font-bold leading-none">
                  <span className="shield text-lg short:text-sm">{clampLevel(hud.story.levelNumber)}</span>
                  <span className="truncate pt-0.5">{next.title}</span>
                </span>
              </span>
              <SignArrow className="w-14 h-14 short:w-10 short:h-10 shrink-0" />
            </button>
            {frontItems.slice(1).map((it, i) => (
              <button
                key={it.id}
                type="button"
                data-testid={`front-${it.id}`}
                data-active={frontIdx === i + 1}
                onMouseEnter={() => setFrontIdx(i + 1)}
                onFocus={() => setFrontIdx(i + 1)}
                onClick={it.run}
                className="menu-row px-4 short:px-3 pt-1 h-[52px] short:h-[34px] text-[36px] short:text-[25px]"
              >
                {it.label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2 min-h-9 short:min-h-0 short:absolute short:left-[calc(100%+12px)] short:top-3">
            <PWAInstallButton />
            <OfflineIndicator />
            {offline.update && (
              <button type="button" data-testid="update-now" onClick={() => void updateNow()} className="btn btn-white short:min-h-[38px]">
                <RefreshCw className="w-4 h-4" /> <span className="pt-0.5">Update the game</span>
              </button>
            )}
          </div>
        </div>

        {/* Who you play as */}
        <div className="relative flex-1 min-w-0 h-full">
          <div className="absolute inset-x-0 top-[4%] bottom-[92px] short:top-0 short:bottom-[54px]">
            <CharacterPreview3D profile={profile} weapon={previewWeapon} />
          </div>
          <div className="absolute inset-x-0 bottom-0 bg-night/90 flex items-center justify-center gap-5 h-[92px] short:h-[54px] pr-[env(safe-area-inset-right)]">
            <button type="button" aria-label="Previous character" onClick={() => cycleCharacter(-1)} className="btn w-12 short:w-11 !px-0">
              <ChevronLeft className="w-7 h-7" />
            </button>
            <div className="text-center w-[300px] short:w-[230px]">
              <div className="font-display text-4xl short:text-[26px] leading-none truncate">{profile.name}</div>
              <div className="text-sm short:text-xs text-mist truncate">{profile.role}</div>
            </div>
            <button type="button" aria-label="Next character" onClick={() => cycleCharacter(1)} className="btn w-12 short:w-11 !px-0">
              <ChevronRight className="w-7 h-7" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const spaceTrips = [
    { id: 'iss', name: 'Space Station', note: 'Float inside, or walk outside it', icon: <Orbit className="w-6 h-6" />, go: () => onTravelSpace('iss') },
    { id: 'moon', name: 'Moon, Tranquility', note: 'Domes, rovers and low gravity', icon: <Rocket className="w-6 h-6" />, go: () => onTravelSpace('moon', 'moon-tranquility') },
    { id: 'xenon', name: 'Moon, Xenon Citadel', note: 'Meet the aliens who live there', icon: <Rocket className="w-6 h-6" />, go: () => onTravelSpace('moon', 'moon-xenon') },
  ];

  return (
    <div
      data-testid="game-menu-hub"
      className="absolute inset-0 z-30 flex flex-col bg-night text-white pointer-events-auto overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={PAGES.find((p) => p.id === activePage)?.label}
    >
      <header className="shrink-0 bg-ink/55 flex items-stretch gap-2 h-[68px] short:h-[50px] pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))]">
        <button
          type="button"
          data-testid="hub-back-to-front"
          data-ui="back"
          onClick={() => setFront(true)}
          className="self-center flex items-center gap-1 min-h-11 pr-4 short:pr-2 font-bold text-base hover:text-road"
        >
          <ChevronLeft className="w-7 h-7" /> <span className="pt-0.5">Back</span>
        </button>
        <GameEmblem className="self-center w-10 h-10 hidden lg:block mr-3" />
        <nav aria-label="Menu pages" className="flex items-stretch min-w-0 overflow-x-auto no-scrollbar">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`hub-tab-${p.id}`}
              aria-current={activePage === p.id ? 'page' : undefined}
              onClick={() => setActivePage(p.id)}
              className={`px-5 short:px-3.5 pt-1 font-display text-[30px] short:text-[23px] leading-none whitespace-nowrap ${
                activePage === p.id ? 'bg-paper text-ink' : 'text-white hover:bg-white/10'
              }`}
            >
              {p.label}
            </button>
          ))}
        </nav>
        <button type="button" data-start="true" onClick={play} className="btn btn-main self-center ml-auto short:min-h-[40px]">
          <Play className="w-4 h-4 fill-current" />
          <span className="pt-0.5">{mode === 'title' ? `Play as ${profile.alias}` : charId !== hud.characterId ? `Switch to ${profile.alias}` : 'Resume'}</span>
        </button>
      </header>

      <main className="flex-1 min-h-0 flex flex-col px-8 short:px-3 pt-3 short:pt-0 pb-[max(10px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))]">
        <div key={activePage} className="page-in w-full max-w-[1240px] mx-auto flex-1 min-h-0 flex flex-col">
          {/* ------------------------------------------------ Missions */}
          {activePage === 'missions' && (
            <>
              <Tabs
                prefix="mission-tab"
                value={missionTab}
                onPick={setMissionTab}
                aside={`${passed.size} of ${TOTAL_POLICE_CAMPAIGN_LEVELS} passed`}
                tabs={[
                  { id: 'story', label: 'Black Star Odyssey' },
                  { id: 'history', label: 'Passed missions' },
                  { id: 'lessons', label: 'Lessons' },
                ]}
              />
              {missionTab === 'story' && (
                <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6 short:gap-3 pt-4 short:pt-2">
                  <div className="overflow-y-auto thin-scroll touch-pan-y pr-2">
                    {missionActs.map((act) => (
                      <section key={act.title} className="mb-5 short:mb-3">
                        <h2 className="font-display text-2xl short:text-xl leading-none py-2 sticky top-0 bg-night z-10">
                          {act.title}
                          <span className="num text-mist ml-2 font-bold">
                            {act.levels.filter((l) => passed.has(l)).length}/{act.levels.length}
                          </span>
                        </h2>
                        <div className="flex flex-col gap-1">
                          {act.levels.map((l) => {
                            const m = getCampaignMission(l);
                            const locked = l > unlockedLevel;
                            const best = progress.bestTimes[l];
                            return (
                              <button
                                key={l}
                                type="button"
                                data-testid={`level-${l}`}
                                aria-label={locked ? `Mission ${l}, locked` : `Mission ${l}, ${m.title}`}
                                aria-describedby={locked ? 'locked-note' : undefined}
                                data-ui={locked ? 'no' : undefined}
                                data-on={level === l}
                                onClick={() => setLevel(l)}
                                className={`opt flex items-center gap-3 !py-1.5 ${locked && level !== l ? 'opacity-55' : ''}`}
                              >
                                <span className="num font-display text-2xl leading-none w-7 text-center pt-1">{l}</span>
                                <span className="flex-1 min-w-0">
                                  <span className="block truncate font-bold">{m.title}</span>
                                  <span className="block truncate text-[13px] opacity-75 font-normal">{placeName(m.locationName)}</span>
                                </span>
                                {locked ? (
                                  <Lock className="w-4 h-4 shrink-0" />
                                ) : passed.has(l) ? (
                                  <span className="flex items-center gap-1.5 num text-sm shrink-0">
                                    {best ? clock(best) : ''} {progress.medals[l] ? <Medal medal={progress.medals[l]} className="w-6 h-6" /> : <Check className="w-5 h-5" strokeWidth={3} />}
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                  <div className="min-h-0 flex flex-col pb-1">
                    <article className={`sign ${chosen.act === 6 ? 'sign-space' : ''} min-h-0 p-7 short:p-3 flex flex-col gap-4 short:gap-1.5`}>
                      <div className="flex items-center gap-4 short:gap-3">
                        <span className="shield text-5xl short:text-2xl">{level}</span>
                        <div className="min-w-0">
                          <h1 className="font-display text-[56px] short:text-[32px] leading-[0.9] pt-1">{chosen.title}</h1>
                          <div className="font-bold text-lg short:text-sm leading-tight">{placeName(chosen.locationName)}</div>
                        </div>
                      </div>
                      <div className="min-h-0 overflow-y-auto thin-scroll touch-pan-y flex flex-col gap-4 short:gap-2">
                      <p className="text-lg short:text-[14px] leading-snug max-w-[52ch]">
                        {level > unlockedLevel ? chosen.brief : `${missionStory(level).opening} ${chosen.brief}`}
                      </p>
                      {level <= unlockedLevel && <ol className="flex flex-col gap-1.5 short:gap-0.5 text-base short:text-[13px]">
                        {chosen.steps.map((st, i) => (
                          <li key={i} className="flex gap-2.5 leading-snug">
                            <SignArrow className="w-4 h-4 mt-0.5 shrink-0" deg={i === chosen.steps.length - 1 ? 0 : 90} />
                            <span>
                              <b className="block">{st.label}</b>
                              {missionStory(level).plan[i]}
                            </span>
                          </li>
                        ))}
                      </ol>}
                      </div>
                      <div className="shrink-0 flex items-center justify-between gap-3 pt-1">
                        <span className="num font-display text-4xl short:text-2xl leading-none">{money(chosen.rewardCash)}</span>
                        {level > unlockedLevel ? (
                          <button type="button" id="locked-note" onClick={() => { setLevel(unlockedLevel); document.querySelector(`[data-testid="level-${unlockedLevel}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }} className="btn btn-white">
                            <Lock className="w-4 h-4" /> <span className="pt-0.5">Pass mission {level - 1} first</span>
                          </button>
                        ) : (
                          <button type="button" data-testid="start-mission" onClick={() => onStartLevel(level)} className="btn btn-main">
                            <Play className="w-4 h-4 fill-current" /> <span className="pt-0.5">{passed.has(level) ? 'Play again' : 'Start mission'}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  </div>
                </div>
              )}
              {missionTab === 'history' && (
                <div data-testid="level-history" className="flex-1 min-h-0 overflow-y-auto thin-scroll touch-pan-y pt-4 short:pt-2">
                  {progress.history.length === 0 ? (
                    <div className="py-8">
                      <p className="text-lg font-bold">No missions passed yet.</p>
                      <p className="text-mist mt-1">Pass mission 1 and it will be listed here with your time and pay.</p>
                    </div>
                  ) : (
                    <>
                      <ol className="flex flex-col">
                        {[...progress.history].reverse().slice(0, 50).map((r, i) => (
                          <li key={`${r.completedAt}-${i}`} className="py-2.5 flex items-center gap-4 border-b border-white/10">
                            <span className="shield text-xl">{r.level}</span>
                            <span className="flex-1 min-w-0">
                              <span className="block font-bold truncate">{r.title}</span>
                              <span className="block text-sm text-mist">
                                {new Date(r.completedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                              </span>
                            </span>
                            <span className="num text-mist">{clock(r.timeSec)}</span>
                            <span className="num font-display text-2xl text-mint w-24 text-right leading-none">{money(r.rewardCash)}</span>
                          </li>
                        ))}
                      </ol>
                      <p className="text-sm text-mist mt-3">Your progress is saved on this device only.</p>
                    </>
                  )}
                </div>
              )}
              {missionTab === 'lessons' && (
                <div className="flex-1 min-h-0 overflow-y-auto thin-scroll touch-pan-y pt-2">
                  {TUTORIAL_MODES.map((t) => (
                    <div key={t.id} className="flex items-center gap-5 py-4 short:py-3 border-b border-white/10">
                      <div className="flex-1 min-w-0">
                        <h2 className="font-display text-3xl short:text-2xl leading-none">{t.title.replace(/^\d+\.\s*/, '')}</h2>
                        <p className="text-mist mt-1 leading-snug max-w-[62ch]">{t.summary}</p>
                      </div>
                      <button type="button" onClick={() => onStartTutorial(t.id)} className="btn btn-white shrink-0">
                        Start lesson
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ------------------------------------------------ Character, weapons, vehicles */}
          {activePage === 'loadout' && (
            <>
              <Tabs
                prefix="loadout-tab"
                value={loadoutTab}
                onPick={setLoadoutTab}
                tabs={[
                  { id: 'operators', label: 'Characters' },
                  { id: 'armory', label: 'Weapons' },
                  { id: 'garage', label: 'Vehicles and paint' },
                ]}
              />
              {loadoutTab === 'operators' && (
                <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] gap-8 short:gap-4 pt-4 short:pt-2">
                  <div className="relative min-h-0 rounded-[10px] overflow-hidden bg-gradient-to-b from-[#3f7583] to-[#16303b]">
                    <CharacterPreview3D profile={profile} weapon={previewWeapon} />
                    <div className="absolute left-2 top-2 flex flex-col gap-1" role="group" aria-label="Weapon in hand">
                      {WEAPON_ORDER.filter((w) => w !== 'bomb').map((w) => (
                        <button
                          key={w}
                          type="button"
                          aria-label={WEAPON_SPECS[w].name}
                          data-on={previewWeapon === w}
                          onClick={() => setPreviewWeapon(w)}
                          className="opt !min-h-0 h-10 short:h-9 w-14 !p-0 flex items-center justify-center !bg-ink/45 data-[on=true]:!bg-paper"
                        >
                          <WeaponIcon id={w} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="overflow-y-auto thin-scroll touch-pan-y pr-1 flex flex-col gap-5 short:gap-3">
                    <div className="grid grid-cols-2 gap-1.5">
                      {CHARACTER_ORDER.map((id) => (
                        <button key={id} type="button" className="opt" data-on={charId === id} onClick={() => inspect(id)}>
                          {CHARACTER_PROFILES[id].alias}
                          {mode === 'paused' && hud.characterId === id && <span className="sub">Playing now</span>}
                        </button>
                      ))}
                    </div>
                    <div>
                      <h1 className="font-display text-6xl short:text-4xl leading-[0.9]">{profile.name}</h1>
                      <p className="text-mist font-semibold mt-1">
                        {profile.role} from {placeName(profile.hometown)}
                      </p>
                    </div>
                    <p className="text-base short:text-sm leading-relaxed max-w-[60ch]">{profile.bio}</p>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                      <Meter label="Health" value={profile.maxHealth} max={185} color="#86e6ae" />
                      <Meter label="Armour" value={profile.startingArmor} color="#7cc8f2" />
                      <Meter label="Speed" value={profile.speedMult * 80} color="#ffc928" />
                      <Meter label="Strength" value={profile.damageMult * 75} color="#ff5f42" />
                    </div>
                    <p className="text-sm text-mist">
                      Starts with {money(profile.startingCash)} and a {WEAPON_SPECS[profile.starterWeapon].name}.
                    </p>
                    {mode === 'paused' && (
                      <div className="flex flex-wrap gap-2">
                        {charId !== hud.characterId && (
                          <button type="button" onClick={play} className="btn btn-white">
                            Switch to {profile.alias}
                          </button>
                        )}
                        <button type="button" onClick={() => setAsking({ title: `Restart as ${profile.alias}?`, note: 'This leaves what you are doing and starts the story again from mission 1. Missions you have passed stay unlocked.', yes: 'Restart', run: () => onSwitchCharacter(charId, true) })} className="btn">
                          Restart as {profile.alias}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {loadoutTab === 'armory' && (
                <div className="flex-1 min-h-0 overflow-y-auto thin-scroll touch-pan-y pt-2">
                  {WEAPON_ORDER.map((w) => {
                    const spec = WEAPON_SPECS[w];
                    const on = hud.weaponId === w;
                    return (
                      <div key={w} className="grid grid-cols-[96px_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_112px] short:grid-cols-[64px_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_104px] items-center gap-6 short:gap-3 py-3.5 short:py-2.5 border-b border-white/10">
                        <WeaponIcon id={w} className="w-full h-10 short:h-7" />
                        <h2 className="font-display text-3xl short:text-xl leading-none">{spec.name}</h2>
                        <Meter label="Damage" value={spec.damage * spec.pellets} max={110} color="#ff5f42" />
                        <Meter label="Range" value={spec.range} max={125} unit=" m" />
                        {mode === 'paused' ? (
                          <button type="button" onClick={() => onSelectWeapon(w)} disabled={on} className={`btn ${on ? '' : 'btn-white'} !px-2`}>
                            {on ? 'In hand' : 'Use'}
                          </button>
                        ) : (
                          <span className="text-sm text-mist text-right">{spec.isMelee ? 'Always ready' : <><span className="num font-display text-2xl text-white leading-none">{(1 / spec.fireInterval).toFixed(1)}</span> shots/s</>}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {loadoutTab === 'garage' && (
                <div className="flex-1 min-h-0 overflow-y-auto thin-scroll touch-pan-y pt-4 short:pt-2">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-4 short:pb-3 border-b border-white/10">
                    <h2 className="font-bold">Paint my vehicle</h2>
                    <div className="flex gap-2">
                      {PAINTS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          aria-label={`Paint it ${p.name.toLowerCase()}`}
                          title={p.name}
                          onClick={() => onApplyRespray(p.hex)}
                          className="w-14 h-11 rounded-[7px] border-2 border-white/70 hover:scale-105 transition-transform"
                          style={{ background: cssHex(p.hex) }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-10">
                    {vehicles.map((v) => (
                      <div key={v.kind} className="flex items-center gap-4 py-2.5 border-b border-white/10">
                        <span className="w-3 h-8 rounded-[3px] shrink-0" style={{ background: cssHex(v.bodyColor) }} aria-hidden="true" />
                        <span className="flex-1 min-w-0 font-bold truncate">{v.name}</span>
                        <span className="num text-sm text-mist">{v.mass.toLocaleString()} kg</span>
                        <span className="num font-display text-2xl leading-none w-24 text-right">{Math.round(v.maxSpeed * 3.6)} km/h</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ------------------------------------------------ Cities */}
          {activePage === 'cities' && (
            <div className="flex-1 min-h-0 overflow-y-auto thin-scroll touch-pan-y pt-3 short:pt-2 pr-1">
              <div className="grid grid-cols-3 gap-3 short:gap-2 mb-4 short:mb-1">
                {spaceTrips.map((t) => (
                  <button key={t.id} type="button" onClick={t.go} className="sign sign-space text-left p-4 short:p-2.5 flex items-center gap-3 hover:brightness-110">
                    <span className="short:hidden">{t.icon}</span>
                    <span className="min-w-0">
                      <span className="block font-display text-3xl short:text-xl leading-none truncate">{t.name}</span>
                      <span className="block text-sm short:text-xs leading-tight mt-0.5">{t.note}</span>
                    </span>
                  </button>
                ))}
              </div>
              <div data-kb-pad className="flex flex-wrap short:flex-nowrap items-center gap-2 sticky top-0 bg-night py-2 z-10">
                <label className="field flex-1 min-w-[220px] short:min-w-[200px]">
                  <Search className="w-5 h-5" />
                  <SearchInput value={citySearch} onChange={setCitySearch} placeholder="City or country" />
                </label>
                <div data-kb-hide className="flex gap-1.5 overflow-x-auto no-scrollbar min-w-0">
                  {CITY_FILTERS.map((f) => (
                    <button key={f.id} type="button" className="opt whitespace-nowrap" data-on={cityFilter === f.id} onClick={() => setCityFilter(f.id)}>
                      {f.label}
                    </button>
                  ))}
                </div>
                {mode === 'paused' && (
                  <button type="button" onClick={onOpenMap} className="btn btn-white">
                    Open map
                  </button>
                )}
              </div>
              <div data-kb-pad data-kb-one className="grid grid-cols-2 lg:grid-cols-3 gap-x-6 short:gap-x-4">
                {cities.map((c, i) => (
                  <button
                    key={`${c.id}-${i}`}
                    type="button"
                    onClick={() => onFastTravel(c.id)}
                    className="group flex items-center gap-3 py-2.5 text-left border-b border-white/10 rounded-[4px] hover:bg-paper hover:text-ink px-2 -mx-2"
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block font-display text-[26px] short:text-xl leading-none truncate pt-0.5">{c.name}</span>
                      <span className="block text-sm short:text-xs text-mist group-hover:text-ink truncate">{c.country ?? 'Ghana'}</span>
                    </span>
                    {c.isSpaceport && <Rocket className="w-5 h-5 shrink-0" aria-label="Spaceport" />}
                    <span className="font-bold text-sm shrink-0">Travel</span>
                  </button>
                ))}
              </div>
              {cities.length === 0 && (
                <p className="py-8 text-mist">No city matches “{citySearch}”. Try a country, or choose All.</p>
              )}
            </div>
          )}

          {/* ------------------------------------------------ Settings */}
          {activePage === 'settings' && (
            <>
              <Tabs
                prefix="settings-tab"
                value={settingsTab}
                onPick={setSettingsTab}
                tabs={[
                  { id: 'controls', label: 'Controls' },
                  { id: 'graphics', label: 'Graphics' },
                  { id: 'audio', label: 'Sound' },
                  { id: 'game', label: 'Game' },
                  { id: 'career', label: 'My stats' },
                ]}
              />
              <div className="flex-1 min-h-0 overflow-y-auto thin-scroll touch-pan-y pr-1 pb-4">
                {settingsTab === 'controls' && (
                  <>
                    <Group title="Driving">
                      <Setting title="Steering sensitivity" note={`${steerWords(hud.steerSensitivity)}. For cars, bikes, boats and planes`}>
                        <Slider
                          label="Steering sensitivity"
                          value={Math.round(hud.steerSensitivity * 100)}
                          min={50}
                          max={200}
                          step={10}
                          unit="%"
                          onChange={(v) => onSetSteerSensitivity(v / 100)}
                        />
                      </Setting>
                      <Setting title="Steering" note="When you drive with touch buttons">
                        <Choice
                          className="grid-cols-2"
                          testPrefix="steer-style"
                          value={steerStyle}
                          onPick={onChangeSteerStyle}
                          options={[
                            { id: 'wheel', label: 'Steering wheel', note: 'Drag it left and right' },
                            { id: 'arrows', label: 'Arrows', note: 'Hold left or right' },
                          ]}
                        />
                      </Setting>
                    </Group>
                    <Group title="Looking and touch">
                      <Setting title="Look speed" note="How fast the camera turns">
                        <Slider
                          label="Look speed"
                          value={Math.round(hud.cameraSensitivity * 100)}
                          min={40}
                          max={200}
                          step={10}
                          unit="%"
                          onChange={(v) => onSetCameraSensitivity(v / 100)}
                        />
                      </Setting>
                      <Setting title="Touch button size">
                        <Choice
                          className="grid-cols-3"
                          testPrefix="control-size"
                          value={controlSize}
                          onPick={onChangeControlSize}
                          options={[
                            { id: 'normal', label: 'Normal' },
                            { id: 'large', label: 'Large' },
                            { id: 'xl', label: 'Extra large' },
                          ]}
                        />
                      </Setting>
                      <Setting title="Play with">
                        <Choice className="grid-cols-3" testPrefix="control-mode" value={touchModePref} onPick={onChangeTouchMode} options={INPUTS} />
                      </Setting>
                      <Setting title="Standard controls" note="Puts everything above back the way it came" inline>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            onSetSteerSensitivity(1);
                            onSetCameraSensitivity(1);
                            onChangeSteerStyle('wheel');
                            onChangeControlSize('large');
                            onChangeTouchMode('auto');
                          }}
                        >
                          Reset controls
                        </button>
                      </Setting>
                    </Group>
                    <Setting title="Controller">
                      <p className={hud.gamepad.connected ? 'font-bold text-mint' : 'text-mist'}>
                        {hud.gamepad.connected
                          ? `${hud.gamepad.name ?? 'Controller'} is connected`
                          : 'None connected. Plug one in or pair it, then press any button on it.'}
                      </p>
                    </Setting>
                    <div className="grid grid-cols-3 gap-8 short:gap-4 pt-5">
                      {KEY_HELP.map((k) => (
                        <div key={k.title}>
                          <h3 className="font-display text-2xl short:text-xl leading-none mb-2">{k.title}</h3>
                          <dl className="text-sm short:text-xs">
                            {k.rows.map(([what, key]) => (
                              <div key={what} className="flex justify-between gap-2 py-1 border-b border-white/8">
                                <dt className="text-mist">{what}</dt>
                                <dd className="font-bold text-right">{key}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {settingsTab === 'graphics' && (
                  <>
                    <Setting title="Picture quality">
                      <Choice className="grid-cols-3" value={hud.graphicsQuality} onPick={onSetGraphicsQuality} options={QUALITIES} />
                    </Setting>
                    <Setting title="Sun shadows" note="Buildings, people and cars cast shadows" inline>
                      <Switch on={hud.shadowsEnabled} onChange={() => onSetShadowsEnabled(!hud.shadowsEnabled)} label="Sun shadows" />
                    </Setting>
                    <Setting title="Blood" note="Off removes blood, and its sound, when someone is hurt" inline>
                      <Switch on={hud.bloodOn} onChange={() => onSetBlood(!hud.bloodOn)} label="Blood" />
                    </Setting>
                    <Setting title="Camera">
                      <Choice className="grid-cols-4" value={hud.cameraMode} onPick={onSetCameraMode} options={CAMERAS} />
                    </Setting>
                    <Setting title="Field of view" note="Higher shows more of the street">
                      <Slider label="Field of view" value={hud.cameraFov} min={52} max={78} step={1} unit="°" onChange={onSetCameraFov} />
                    </Setting>
                  </>
                )}
                {settingsTab === 'audio' && (
                  <>
                    <Setting title="Sound" note="Everything: engines, voices, music and buttons" inline>
                      <Switch on={!hud.muted} onChange={onToggleMute} label="Sound" />
                    </Setting>
                    <Setting title="Button sounds" note="The clicks when you use menus" inline>
                      <Switch on={hud.uiSounds} onChange={() => onSetUiSounds(!hud.uiSounds)} label="Button sounds" />
                    </Setting>
                    <Setting title="Volume">
                      <Slider label="Volume" value={Math.round(hud.masterVolume * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => onSetMasterVolume(v / 100)} />
                    </Setting>
                    <Setting title="Music">
                      <Slider label="Music" value={Math.round(hud.musicVolume * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => onSetMusicVolume(v / 100)} />
                    </Setting>
                    <Setting title="Car radio" inline>
                      <Switch on={hud.radioOn} onChange={onToggleRadio} label="Car radio" />
                    </Setting>
                    <Setting title="Station">
                      <div className="grid grid-cols-2 gap-1.5">
                        {RADIO_STATIONS.map(({ name, about }, i) => (
                          <button key={name} type="button" className="opt" data-on={hud.radioStationIdx === i} onClick={() => onSelectRadioStation(i)}>
                            {name}
                            <span className="block text-sm font-medium opacity-75">{about}</span>
                          </button>
                        ))}
                      </div>
                    </Setting>
                  </>
                )}
                {settingsTab === 'game' && (
                  <>
                    <OfflineSettings />
                    <SaveMusic />
                    {onResetProgress && (
                      <Setting title="Start over" note="Your progress is saved on this device only" inline>
                        <button
                          type="button"
                          className="btn"
                          onClick={() =>
                            setAsking({
                              title: 'Erase your progress?',
                              note: `You will lose your cash, medals and ${passed.size === 1 ? '1 passed mission' : `${passed.size} passed missions`}, and start again from mission 1. This cannot be undone.`,
                              yes: 'Erase it all',
                              run: onResetProgress,
                            })
                          }
                        >
                          Erase my progress
                        </button>
                      </Setting>
                    )}
                    <StopNote />
                  </>
                )}
                {settingsTab === 'career' && (
                  <dl className="grid grid-cols-2 gap-x-12 short:gap-x-6">
                    {(
                      [
                        ['Cash', money(hud.cash)],
                        ['Rank', hud.story.rankTitle],
                        ['Reputation', hud.story.reputation.toLocaleString()],
                        ['Missions passed', `${hud.story.totalLevelsCompleted} of ${TOTAL_POLICE_CAMPAIGN_LEVELS}`],
                        ['Medals', (['gold', 'silver', 'bronze'] as const).map((n, i) => `${Object.values(progress.medals).filter((m) => m === 3 - i).length} ${n}`).join(', ')],
                        ['Takedowns', hud.kills.toLocaleString()],
                        ['Postcards found', `${hud.postcardsFound} of ${hud.postcardsTotal}`],
                        ['Playing as', hud.characterName],
                        ['Where you are', `${placeName(hud.district)}, ${hud.country}`],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-4 py-3 short:py-2 border-b border-white/10">
                        <dt className="text-mist whitespace-nowrap">{k}</dt>
                        <dd className="num font-display text-3xl short:text-xl truncate leading-none text-right">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      {asking && (
        <Confirm
          title={asking.title}
          note={asking.note}
          yes={asking.yes}
          onNo={() => setAsking(null)}
          onYes={() => {
            setAsking(null);
            asking.run();
          }}
        />
      )}
    </div>
  );
};
