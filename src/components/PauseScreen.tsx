import React, { useEffect, useState } from 'react';
import type { HudSnapshot } from '../game/types';
import { CHARACTER_PROFILES } from '../game/storyData';
import { uiSound } from '../uiSound';
import { Confirm, Meter, metres, money, placeName, SignArrow, WantedStars } from './ui';

export type PauseTarget = 'missions' | 'loadout' | 'cities' | 'settings';

interface PauseScreenProps {
  hud: HudSnapshot;
  onResume: () => void;
  onOpenMap: () => void;
  onRespawn: () => void;
  onRetryMission: () => void;
  onOpenPage: (page: PauseTarget) => void;
  /** GPS to the nearest airport and book a flight. */
  onPlanFlight?: () => void;
  /** Lets the gamepad drive this screen while it is open. */
  registerNav?: (handler: ((a: 'up' | 'down' | 'confirm' | 'back') => void) | null) => void;
}

/** Paused: menu on a solid plate at the left, the frozen world and your current job at the right. */
export const PauseScreen: React.FC<PauseScreenProps> = ({ hud, onResume, onOpenMap, onRespawn, onRetryMission, onOpenPage, onPlanFlight, registerNav }) => {
  const profile = CHARACTER_PROFILES[hud.characterId];
  const [leaving, setLeaving] = useState(false);
  const items: Array<{ id: string; label: string; run: () => void }> = [
    { id: 'resume', label: 'Resume', run: onResume },
    { id: 'map', label: 'Map', run: onOpenMap },
    ...(onPlanFlight && hud.realm === 'earth' ? [{ id: 'fly', label: 'Book a flight', run: onPlanFlight }] : []),
    { id: 'missions', label: 'Missions', run: () => onOpenPage('missions') },
    { id: 'character', label: 'Character and gear', run: () => onOpenPage('loadout') },
    { id: 'world', label: 'Cities', run: () => onOpenPage('cities') },
    { id: 'settings', label: 'Settings', run: () => onOpenPage('settings') },
    ...(hud.story.canRetry ? [{ id: 'retry', label: 'Try this part again', run: onRetryMission }] : []),
    {
      id: 'respawn',
      label: hud.story.canRetry ? 'Leave the mission' : hud.realm === 'iss' ? 'Go to the docking hub' : 'Go to the nearest city',
      run: hud.story.canRetry ? () => setLeaving(true) : onRespawn,
    },
  ];
  const [idx, setIdx] = useState(0);

  // Keyboard: arrows or W/S to move, Enter to choose, Esc/P handled by the game to resume
  useEffect(() => {
    if (leaving) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowDown' || k === 's' || k === 'S') setIdx((i) => (i + 1) % items.length);
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') setIdx((i) => (i - 1 + items.length) % items.length);
      else if (k === 'Enter' || k === ' ') items[idx].run();
      else if (k === 'm' || k === 'M') onOpenMap();
      else return;
      uiSound(k === 'Enter' || k === ' ' ? 'tap' : 'move');
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => {
    if (!registerNav) return;
    registerNav((a) => {
      uiSound(a === 'confirm' ? 'tap' : a === 'back' ? 'back' : 'move');
      if (leaving) {
        if (a === 'confirm') onRespawn();
        if (a === 'back' || a === 'confirm') setLeaving(false);
        return;
      }
      if (a === 'down') setIdx((i) => (i + 1) % items.length);
      else if (a === 'up') setIdx((i) => (i - 1 + items.length) % items.length);
      else if (a === 'confirm') items[idx].run();
      else if (a === 'back') onResume();
    });
    return () => registerNav(null);
  });

  const s = hud.story;
  const total = Math.max(1, s.objectiveTotal);
  const place = hud.realm === 'iss' ? 'International Space Station' : hud.realm === 'moon' ? 'The Moon' : placeName(hud.district);
  const weather = hud.weather === 'storm' ? 'thunderstorm' : hud.weather === 'rain' ? 'rain' : 'clear';

  return (
    <div
      data-testid="pause-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
      className="absolute inset-0 z-30 pointer-events-auto select-none overflow-hidden text-white flex"
    >
      <nav
        aria-label="Pause menu"
        className="relative h-full w-[380px] short:w-[270px] shrink-0 bg-night flex flex-col justify-center gap-0.5 overflow-y-auto thin-scroll pl-[max(20px,env(safe-area-inset-left))] pr-5 py-6 short:py-2 animate-[pauseIn_0.18s_ease-out]"
      >
        <h1 className="font-display text-6xl short:text-[30px] leading-none px-4 short:px-3 mb-5 short:mb-1">Paused</h1>
        {items.map((it, i) => (
          <button
            key={it.id}
            type="button"
            data-testid={`pause-${it.id}`}
            data-active={i === idx}
            data-ui={it.id === 'resume' ? 'go' : undefined}
            onMouseEnter={() => setIdx(i)}
            onFocus={() => setIdx(i)}
            onClick={it.run}
            className="menu-row px-4 short:px-3 pt-1 h-12 short:h-[33px] text-[32px] short:text-[23px]"
          >
            {it.label}
          </button>
        ))}
      </nav>

      <div className="flex-1 min-w-0 h-full bg-night/45 flex flex-col justify-between gap-3 p-10 short:p-3 pr-[max(12px,env(safe-area-inset-right))]">
        <div className="flex items-start justify-between gap-4 hud-shadow">
          <div className="min-w-0">
            <div className="font-display text-4xl short:text-2xl leading-none truncate">{place}</div>
            <div className="mt-1 text-base short:text-sm">
              {hud.realm === 'earth' ? `${hud.country}, ` : ''}
              {hud.timeString}, {weather}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="num font-display text-5xl short:text-3xl leading-none text-mint">{money(hud.cash)}</div>
            {hud.wantedLevel > 0 && (
              <div className="mt-1 flex justify-end">
                <WantedStars level={hud.wantedLevel} className="w-6 h-6 short:w-5 short:h-5" />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 short:gap-2.5 max-w-[620px] w-full self-end">
          <section className={`sign ${hud.realm === 'earth' ? '' : 'sign-space'} p-5 short:p-3`}>
            <div className="flex items-center gap-4 short:gap-3">
              <span className="shield text-3xl short:text-xl">{s.levelNumber}</span>
              <div className="flex-1 min-w-0">
                <div className="font-display text-4xl short:text-2xl leading-none truncate">
                  {s.completed ? 'Story complete' : s.missionTitle ?? s.chapterTitle}
                </div>
                <div className="mt-1 text-lg short:text-sm leading-tight font-semibold line-clamp-2">{s.objective}</div>
              </div>
              {s.distanceMeters > 0 && (
                <div className="shrink-0 flex items-center gap-2">
                  <SignArrow deg={s.bearingDeg} className="w-8 h-8 short:w-6 short:h-6" />
                  <span className="num font-display text-3xl short:text-xl leading-none pt-1">{metres(s.distanceMeters)}</span>
                </div>
              )}
            </div>
            <div className="mt-3 short:mt-2 flex gap-1" role="img" aria-label={`Step ${Math.min(s.objectiveProgress + 1, total)} of ${total}`}>
              {Array.from({ length: Math.min(total, 12) }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-[2px] ${i < s.objectiveProgress ? 'bg-white' : 'bg-white/30'}`} />
              ))}
            </div>
          </section>

          <section className="rounded-[10px] bg-night/95 p-5 short:p-3 mx-[3px]">
            <div className="flex items-baseline justify-between gap-3 mb-3 short:mb-2">
              <div className="font-display text-3xl short:text-xl leading-none truncate">{profile.name}</div>
              <div className="text-sm short:text-xs text-mist shrink-0">
                {s.rankTitle}, {hud.kills} takedowns
              </div>
            </div>
            <div className="grid grid-cols-3 gap-5 short:gap-3">
              <Meter label="Health" value={hud.health} max={hud.maxHealth} color="#86e6ae" />
              <Meter label="Armour" value={hud.armor} color="#7cc8f2" />
              <Meter label="Stamina" value={hud.stamina} color="#ffc928" />
            </div>
          </section>
        </div>
      </div>
      {leaving && (
        <Confirm
          title="Leave the mission?"
          note="You go to the nearest city and this mission starts again from the beginning next time."
          yes="Leave"
          no="Keep playing"
          onNo={() => setLeaving(false)}
          onYes={() => {
            setLeaving(false);
            onRespawn();
          }}
        />
      )}
    </div>
  );
};
