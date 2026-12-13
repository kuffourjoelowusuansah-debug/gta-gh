import React, { useEffect, useState } from 'react';
import openWorldLogo from '../assets/images/open_world_logo_1796998019595.jpg';
import openWorldSplash from '../assets/images/open_world_splash_1796998020886.jpg';
import cardCityHeist from '../assets/images/card_city_heist_1796998020445.jpg';
import cardPolicePatrol from '../assets/images/card_police_patrol_1796998021841.jpg';
import { GHANA_CITIES } from '../game/worldLogic';

export type LoaderBackdropKind = 'splash' | 'police' | 'city' | 'space';

export interface GameLoaderProps {
  variant: 'boot' | 'transition';
  title: string;
  subtitle: string;
  backdrop?: LoaderBackdropKind;
  progress?: number;
}

const STREET_DISPATCH_TIPS = [
  'Board rockets at Black Star, Cape Canaveral, Paris, or Tokyo Spaceports to reach the ISS & Moon.',
  `Explore over ${GHANA_CITIES.length} cities across 24+ countries on Earth, Orbital ISS & Lunar Colony.`,
  'Meet Xenon Aliens on the Moon, drive Lunar Rovers, or pilot VTOL Alien Saucers across craters.',
  'Open the Tactical Atlas [M] to pan across continents, drop GPS pins, or launch to space.',
  'Press [6] to toss C4 Demolition Bombs or fly Skyhawk planes from major international runways.',
];

const BACKDROP_MAP: Record<LoaderBackdropKind, string> = {
  splash: openWorldSplash,
  police: cardPolicePatrol,
  city: cardCityHeist,
  space: openWorldSplash,
};

export const GameLoader: React.FC<GameLoaderProps> = ({
  variant,
  title,
  subtitle,
  backdrop = 'splash',
  progress,
}) => {
  const [autoProgress, setAutoProgress] = useState(variant === 'boot' ? 14 : 24);
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (typeof progress === 'number') return;
    const stepMs = variant === 'boot' ? 95 : 55;
    const stepAmt = variant === 'boot' ? 7 : 12;
    const timer = window.setInterval(() => {
      setAutoProgress((prev) => (prev >= 96 ? 96 : Math.min(96, prev + stepAmt)));
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [variant, progress]);

  useEffect(() => {
    const tipTimer = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % STREET_DISPATCH_TIPS.length);
    }, 1800);
    return () => window.clearInterval(tipTimer);
  }, []);

  const displayPct = Math.max(8, Math.min(100, Math.round(progress ?? autoProgress)));
  const bgSrc = BACKDROP_MAP[backdrop];

  return (
    <div
      data-testid="game-loader"
      role="status"
      aria-live="polite"
      aria-label={title}
      className="absolute inset-0 z-50 flex flex-col justify-between bg-[#090a0e] text-[#f5f2eb] pointer-events-auto overflow-hidden select-none"
    >
      {/* Full-bleed Key Art Backdrop with Obsidian/Cosmic Gradient Scrim */}
      <img
        src={bgSrc}
        alt=""
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full object-cover ${backdrop === 'space' ? 'opacity-25' : 'opacity-55'}`}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            backdrop === 'space'
              ? 'radial-gradient(circle at 50% 35%, rgba(30,64,175,0.38) 0%, rgba(5,7,14,0.96) 72%)'
              : 'linear-gradient(180deg, rgba(9,10,14,0.72) 0%, rgba(9,10,14,0.45) 42%, rgba(9,10,14,0.96) 100%)',
        }}
      />

      {/* Top Emblem Bar */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <img
            src={openWorldLogo}
            alt="Open World emblem"
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-amber-400/70 shadow-lg"
          />
          <div>
            <div className="font-display text-2xl sm:text-3xl tracking-widest text-white leading-none">
              OPEN WORLD
            </div>
            <div className="text-[10px] sm:text-xs font-semibold tracking-widest uppercase text-amber-400">
              {GHANA_CITIES.length}+ Regions · Earth, ISS &amp; Moon
            </div>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded bg-[#12141b]/90 border border-amber-400/35 text-[11px] font-mono-tabular text-amber-300 uppercase tracking-wider">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Engine Streaming</span>
        </div>
      </div>

      {/* Center Crested Focal Lockup on Boot */}
      {variant === 'boot' && (
        <div className="relative z-10 flex flex-col items-center text-center px-6 my-auto">
          <div className="relative p-1.5 rounded-2xl bg-[#12141b]/90 border-2 border-amber-400/65 shadow-2xl mb-4">
            <img
              src={openWorldLogo}
              alt="Open World"
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-cover"
            />
          </div>
          <h1 className="font-display text-5xl sm:text-6xl tracking-[0.14em] text-white leading-none drop-shadow-lg">
            OPEN WORLD
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm font-medium tracking-wide text-amber-200/90 max-w-md">
            Coastlines, Highland Ridges &amp; Savanna Cities — Powered by Real-Time Street Streaming
          </p>
        </div>
      )}

      {/* Bottom Telemetry Progress Bar & Tip Strip */}
      <div className="relative z-10 px-5 sm:px-10 pb-[max(22px,env(safe-area-inset-bottom))] pt-6 max-w-4xl w-full mx-auto flex flex-col gap-2.5">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400">
              {variant === 'boot' ? 'Initializing Open World' : 'Sector Deployment'}
            </div>
            <h2 className="font-display text-2xl sm:text-4xl tracking-wider text-white truncate leading-tight">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 truncate">{subtitle}</p>
          </div>
          <div className="font-mono-tabular text-xl sm:text-3xl font-bold text-amber-400 shrink-0 leading-none">
            {displayPct}%
          </div>
        </div>

        {/* High-contrast Championship Gold Loader Track */}
        <div className="h-2.5 w-full rounded-full bg-[#181b24] border border-white/15 overflow-hidden shadow-inner">
          <div
            className="h-full rounded-full transition-all duration-150"
            style={{
              width: `${displayPct}%`,
              background: 'linear-gradient(90deg, #d97706 0%, #fbbf24 65%, #fef08a 100%)',
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1 text-[11px] sm:text-xs text-stone-300">
          <span className="truncate">
            <strong className="text-amber-300 uppercase tracking-wider mr-1.5">Street Tip:</strong>
            {STREET_DISPATCH_TIPS[tipIndex]}
          </span>
          <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-stone-400 shrink-0">
            Loading Assets
          </span>
        </div>
      </div>
    </div>
  );
};
