import React, { useEffect, useState } from 'react';
import {
  Clock,
  CloudRain,
  CloudLightning,
  Compass,
  Crosshair,
  Heart,
  MapPin,
  Navigation,
  Plane,
  Play,
  RotateCcw,
  Settings2,
  Shield,
  Sun,
  Swords,
  Users,
  Globe2,
  Zap,
} from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { CHARACTER_PROFILES, TOTAL_POLICE_CAMPAIGN_LEVELS } from '../game/storyData';
import { GameEmblem } from './GameLogo';

export type PauseTarget = 'missions' | 'loadout' | 'cities' | 'settings';

interface PauseScreenProps {
  hud: HudSnapshot;
  onResume: () => void;
  onOpenMap: () => void;
  onRespawn: () => void;
  onOpenPage: (page: PauseTarget) => void;
  /** GPS to the nearest airport and book a flight. */
  onPlanFlight?: () => void;
  /** Lets the gamepad drive this screen while it is open. */
  registerNav?: (handler: ((a: 'up' | 'down' | 'confirm' | 'back') => void) | null) => void;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

function Bar({ value, max, color, label, icon }: { value: number; max: number; color: string; label: string; icon: React.ReactNode }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-4 h-4 shrink-0 text-stone-300">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400 leading-none mb-1">
          <span>{label}</span>
          <span className="font-mono-tabular text-white tracking-normal text-[11px]">{Math.round(value)}</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: color }} />
        </div>
      </div>
    </div>
  );
}

function Stars({ level }: { level: number }) {
  return (
    <div className="flex items-center gap-1" aria-label={`Wanted level ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <svg key={s} viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 [@media(max-height:500px)]:w-3.5 [@media(max-height:500px)]:h-3.5" fill={s <= level ? '#fbbf24' : 'rgba(255,255,255,0.08)'} stroke={s <= level ? '#fff7d6' : 'rgba(255,255,255,0.25)'} strokeWidth="1.4">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

/**
 * The in-game pause screen: the frozen world stays visible behind a blur, a big menu on the left,
 * and your status, current job and whereabouts on the right.
 */
export const PauseScreen: React.FC<PauseScreenProps> = ({ hud, onResume, onOpenMap, onRespawn, onOpenPage, onPlanFlight, registerNav }) => {
  const profile = CHARACTER_PROFILES[hud.characterId];
  const items: Array<{ id: string; label: string; hint: string; icon: React.ReactNode; run: () => void }> = [
    { id: 'resume', label: 'Resume', hint: 'Back to the street', icon: <Play className="w-full h-full" />, run: onResume },
    { id: 'map', label: 'Map', hint: 'Set a route or travel', icon: <Compass className="w-full h-full" />, run: onOpenMap },
    ...(onPlanFlight && hud.realm === 'earth'
      ? [{ id: 'fly', label: 'Book a Flight', hint: 'GPS to the nearest airport', icon: <Plane className="w-full h-full" />, run: onPlanFlight }]
      : []),
    { id: 'missions', label: 'Missions', hint: `${hud.story.totalLevelsCompleted} of ${TOTAL_POLICE_CAMPAIGN_LEVELS} passed`, icon: <Swords className="w-full h-full" />, run: () => onOpenPage('missions') },
    { id: 'character', label: 'Character', hint: 'Switch lead, weapons, garage', icon: <Users className="w-full h-full" />, run: () => onOpenPage('loadout') },
    { id: 'world', label: 'World Atlas', hint: 'Cities and fast travel', icon: <Globe2 className="w-full h-full" />, run: () => onOpenPage('cities') },
    { id: 'settings', label: 'Settings', hint: 'Controls, graphics, audio', icon: <Settings2 className="w-full h-full" />, run: () => onOpenPage('settings') },
    { id: 'respawn', label: 'Respawn', hint: 'Start again at the safehouse', icon: <RotateCcw className="w-full h-full" />, run: onRespawn },
  ];
  const [idx, setIdx] = useState(0);

  // Keyboard: arrows or W/S to move, Enter to choose, Esc/P handled by the game to resume
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowDown' || k === 's' || k === 'S') setIdx((i) => (i + 1) % items.length);
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') setIdx((i) => (i - 1 + items.length) % items.length);
      else if (k === 'Enter' || k === ' ') items[idx].run();
      else if (k === 'm' || k === 'M') onOpenMap();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => {
    if (!registerNav) return;
    registerNav((a) => {
      if (a === 'down') setIdx((i) => (i + 1) % items.length);
      else if (a === 'up') setIdx((i) => (i - 1 + items.length) % items.length);
      else if (a === 'confirm') items[idx].run();
      else if (a === 'back') onResume();
    });
    return () => registerNav(null);
  });

  const s = hud.story;
  const total = Math.max(1, s.objectiveTotal);
  const progress = Math.min(1, s.objectiveProgress / total);
  const dist = s.distanceMeters >= 1000 ? `${(s.distanceMeters / 1000).toFixed(1)} km` : `${s.distanceMeters} m`;
  const WeatherIcon = hud.weather === 'storm' ? CloudLightning : hud.weather === 'rain' ? CloudRain : Sun;
  const place =
    hud.realm === 'iss' ? 'International Space Station' : hud.realm === 'moon' ? 'The Moon' : `${hud.district}`;

  return (
    <div
      data-testid="pause-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
      className="absolute inset-0 z-30 pointer-events-auto select-none overflow-hidden text-white animate-[pauseIn_0.22s_ease-out]"
    >
      {/* The frozen world behind, blurred and darkened toward the menu side */}
      <div aria-hidden="true" className="absolute inset-0 backdrop-blur-[6px] bg-black/35" />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(4,5,8,0.92) 0%, rgba(4,5,8,0.78) 34%, rgba(4,5,8,0.35) 62%, rgba(4,5,8,0.7) 100%)',
        }}
      />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-amber-400/70 via-amber-400/20 to-transparent" />

      <div className="relative h-full flex flex-col px-5 sm:px-10 lg:px-16 pt-[max(14px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] landscape:pt-[max(10px,env(safe-area-inset-top))]">
        {/* Top bar */}
        <header className="shrink-0 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <GameEmblem className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" />
            <div className="min-w-0">
              <div className="font-game font-extrabold italic uppercase text-3xl sm:text-4xl leading-none tracking-wide">Paused</div>
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.25em] text-amber-300/90 truncate">
                <span className="hidden [@media(max-height:500px)]:inline">{place}{hud.realm === 'earth' ? ` · ${hud.country}` : ''} · {hud.kills} takedowns</span>
                <span className="[@media(max-height:500px)]:hidden">{s.actTitle ?? `Chapter ${s.chapterIndex + 1}`} · {s.rankTitle}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:gap-6 shrink-0 text-right">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">Time</span>
              <span className="flex items-center gap-1.5 font-mono-tabular text-sm text-white">
                <WeatherIcon className="w-3.5 h-3.5 text-amber-300" /> {hud.timeString}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">Cash</span>
              <span className="font-display text-2xl sm:text-3xl leading-none text-emerald-300">₵{hud.cash.toLocaleString()}</span>
            </div>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] gap-6 sm:gap-10 items-stretch py-3 [@media(max-height:500px)]:py-1.5">
          {/* Menu */}
          <nav aria-label="Pause menu" className="flex flex-col justify-center min-h-0 overflow-y-auto pl-4 -ml-1 py-1">
            {items.map((it, i) => {
              const active = i === idx;
              return (
                <button
                  key={it.id}
                  type="button"
                  data-testid={`pause-${it.id}`}
                  data-active={active ? 'true' : 'false'}
                  onMouseEnter={() => setIdx(i)}
                  onFocus={() => setIdx(i)}
                  onClick={it.run}
                  className={`menu-item group text-left cursor-pointer outline-none flex items-center gap-3 py-1 sm:py-1.5 [@media(max-height:430px)]:py-0.5 ${
                    active ? 'text-white' : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <span className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 transition-colors ${active ? 'text-amber-400' : 'text-stone-500'}`}>{it.icon}</span>
                  <span className="min-w-0">
                    <span
                      className={`block font-game font-extrabold uppercase leading-none transition-all ${
                        active ? 'text-3xl sm:text-4xl [@media(max-height:430px)]:text-2xl' : 'text-xl sm:text-2xl [@media(max-height:430px)]:text-lg'
                      }`}
                    >
                      {it.label}
                    </span>
                    {active && (
                      <span className="block mt-0.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] text-amber-300/90 truncate [@media(max-height:430px)]:hidden">
                        {it.hint}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Status column */}
          <div className="flex flex-col justify-center gap-3 [@media(max-height:500px)]:gap-1.5 min-h-0 overflow-y-auto">
            {/* Current job */}
            <section className="rounded-xl border border-white/10 bg-black/55 overflow-hidden">
              <div className="flex items-center justify-between px-4 pt-3 [@media(max-height:500px)]:pt-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-400">
                  {s.completed ? 'Campaign complete' : `Mission ${s.levelNumber}`}
                </span>
                {s.distanceMeters > 0 && (
                  <span className="flex items-center gap-1 text-[11px] font-mono-tabular font-bold text-amber-300">
                    <Navigation className="w-3 h-3" /> {dist}
                  </span>
                )}
              </div>
              <div className="px-4 pb-3 [@media(max-height:500px)]:pb-2">
                <div className="font-display text-2xl sm:text-3xl [@media(max-height:500px)]:text-xl tracking-wide leading-tight truncate">{s.missionTitle ?? s.chapterTitle}</div>
                <div className="mt-1 text-xs sm:text-sm [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:mt-0 text-stone-200 leading-snug line-clamp-2 [@media(max-height:500px)]:line-clamp-1">{s.objective}</div>
                <div className="mt-2.5 [@media(max-height:500px)]:mt-1 flex items-center gap-2">
                  <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${progress * 100}%` }} />
                  </div>
                  <span className="text-[10px] font-mono-tabular text-stone-400">
                    {Math.min(s.objectiveProgress + 1, total)}/{total}
                  </span>
                </div>
              </div>
            </section>

            {/* Player */}
            <section className="rounded-xl border border-white/10 bg-black/55 px-4 py-3 [@media(max-height:500px)]:py-2">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 [@media(max-height:500px)]:w-8 [@media(max-height:500px)]:h-8 rounded-full shrink-0 border-2 border-amber-400/80 flex items-center justify-center font-game font-extrabold text-lg text-black"
                  style={{ background: `linear-gradient(135deg, ${hex(profile.shirtColor)}, #111)` }}
                  aria-hidden="true"
                >
                  <span className="text-white drop-shadow">{profile.alias.slice(0, 1)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-game font-extrabold uppercase text-lg leading-none truncate">{profile.name}</div>
                  <div className="text-[11px] text-stone-400 truncate">{profile.role}</div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Stars level={hud.wantedLevel} />
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                    {hud.wantedLevel > 0 ? 'Wanted' : 'Clean'}
                  </span>
                </div>
              </div>
              <div className="mt-3 [@media(max-height:500px)]:mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 [@media(max-height:500px)]:grid-cols-3 [@media(max-height:500px)]:gap-3">
                <Bar value={hud.health} max={hud.maxHealth} color="linear-gradient(90deg,#10b981,#6ee7b7)" label="Health" icon={<Heart className="w-4 h-4" />} />
                <Bar value={hud.armor} max={100} color="linear-gradient(90deg,#d97706,#fbbf24)" label="Armor" icon={<Shield className="w-4 h-4" />} />
                <Bar value={hud.stamina} max={100} color="linear-gradient(90deg,#0ea5e9,#7dd3fc)" label="Stamina" icon={<Zap className="w-4 h-4" />} />
              </div>
            </section>

            {/* Whereabouts + stats */}
            <section className="grid grid-cols-3 gap-2 [@media(max-height:500px)]:hidden">
              <div className="rounded-xl border border-white/10 bg-black/55 px-3 py-2 min-w-0 col-span-2">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
                  <MapPin className="w-3 h-3" /> Location
                </div>
                <div className="text-sm font-semibold truncate">{place}</div>
                <div className="text-[11px] text-amber-300 truncate">{hud.realm === 'earth' ? hud.country : 'Off-world'}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/55 px-3 py-2 min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
                  <Crosshair className="w-3 h-3" /> Takedowns
                </div>
                <div className="font-mono-tabular text-lg font-bold leading-tight">{hud.kills}</div>
                <div className="flex items-center gap-1 text-[11px] text-stone-400 truncate sm:hidden">
                  <Clock className="w-3 h-3" /> {hud.timeString}
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Key hints */}
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-xs font-game uppercase tracking-[0.18em] text-stone-400">
          <button type="button" onClick={onResume} className="press-start text-amber-200 cursor-pointer">
            {hud.gamepad.connected ? 'Press Start to resume' : 'Tap Resume to play'}
          </button>
          <div className="hidden sm:flex [@media(pointer:coarse)]:hidden items-center gap-4">
            <span><kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono-tabular text-[11px]">↑↓</kbd> Navigate</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono-tabular text-[11px]">Enter</kbd> Select</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono-tabular text-[11px]">M</kbd> Map</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono-tabular text-[11px]">Esc</kbd> Resume</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
