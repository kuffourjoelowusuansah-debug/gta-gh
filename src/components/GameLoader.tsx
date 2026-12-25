import React, { useEffect, useState } from 'react';
import { GameLogo } from './GameLogo';
import openWorldSplash from '../assets/images/open_world_splash_1796998020886.jpg';
import cardCityHeist from '../assets/images/card_city_heist_1796998020445.jpg';
import cardPolicePatrol from '../assets/images/card_police_patrol_1796998021841.jpg';

export type LoaderBackdropKind = 'splash' | 'police' | 'city' | 'space';

export interface GameLoaderProps {
  variant: 'boot' | 'transition';
  title: string;
  subtitle: string;
  backdrop?: LoaderBackdropKind;
  progress?: number;
}

const TIPS = [
  'Every city has an airport. Pick a city on the map and tap Fly.',
  'Police only chase what they can see. Break their line of sight and the stars fade.',
  'You can ride horses, camels, elephants, llamas and ostriches.',
  'Rockets leave from Accra, Cape Canaveral, Paris and Tokyo.',
  'Most buildings have a door you can walk through.',
];

const BACKDROP: Record<LoaderBackdropKind, string> = {
  splash: openWorldSplash,
  police: cardPolicePatrol,
  city: cardCityHeist,
  space: openWorldSplash,
};

/** Loading screen: the way ahead shown as a road that gets its centre line painted. */
export const GameLoader: React.FC<GameLoaderProps> = ({ variant, title, subtitle, backdrop = 'splash', progress }) => {
  const [auto, setAuto] = useState(variant === 'boot' ? 14 : 24);
  const [tip] = useState(() => Math.floor(Math.random() * TIPS.length));

  useEffect(() => {
    if (typeof progress === 'number') return;
    const timer = window.setInterval(() => setAuto((p) => Math.min(96, p + (variant === 'boot' ? 7 : 12))), variant === 'boot' ? 95 : 55);
    return () => window.clearInterval(timer);
  }, [variant, progress]);

  const pct = Math.max(8, Math.min(100, Math.round(progress ?? auto)));

  return (
    <div
      data-testid="game-loader"
      role="status"
      aria-label={title}
      className="absolute inset-0 z-50 bg-night text-white pointer-events-auto overflow-hidden select-none"
    >
      <img src={BACKDROP[backdrop]} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute left-10 top-10 short:left-6 short:top-5 rounded-xl bg-night/90 p-5 short:p-3">
        <GameLogo size={variant === 'boot' ? 'lg' : 'sm'} />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-night px-10 pt-6 pb-[max(24px,env(safe-area-inset-bottom))] short:px-6 short:pt-4 short:pb-4">
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <h2 className="font-display text-5xl short:text-3xl leading-none truncate">{title}</h2>
            <p className="mt-1.5 text-base short:text-sm text-mist truncate">{subtitle}</p>
          </div>
          <div className="num font-display text-5xl short:text-3xl leading-none">{pct}%</div>
        </div>
        <div className="mt-4 short:mt-3 h-6 short:h-5 bg-ink flex items-center overflow-hidden rounded-[4px]" aria-hidden="true">
          <div
            className="h-[5px] transition-[width] duration-150"
            style={{
              width: `${pct}%`,
              background: 'repeating-linear-gradient(90deg, #ffc928 0 34px, transparent 34px 54px)',
            }}
          />
        </div>
        <p className="mt-3 text-sm short:text-[13px] text-mist truncate">{TIPS[tip]}</p>
      </div>
    </div>
  );
};
