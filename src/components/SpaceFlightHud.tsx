import React, { useEffect, useRef, useState } from 'react';
import type { SpaceFlightHud as SpaceFlightHudData } from '../game/types';

const PLACE: Record<SpaceFlightHudData['from'], string> = {
  earth: 'Earth',
  iss: 'ISS',
  moon: 'Moon',
};

function fmtAlt(km: number): string {
  if (km < 1) return `${Math.max(0, Math.round(km * 1000))} m`;
  if (km < 1000) return `${km.toFixed(km < 100 ? 1 : 0)} km`;
  return `${Math.round(km).toLocaleString()} km`;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Mission-control telemetry shown for the whole rocket trip, plus the cloud / hatch fade. */
export const SpaceFlightHud: React.FC<{ flight: SpaceFlightHudData; touch: boolean }> = ({ flight, touch }) => {
  return (
    <>
      {flight.fade > 0.01 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: flight.fadeColor, opacity: Math.min(1, flight.fade) }}
        />
      )}
      <div
        data-testid="space-flight-hud"
        className={`absolute left-1/2 -translate-x-1/2 ${touch ? 'top-2 w-[92vw]' : 'top-5 w-[min(560px,90vw)]'} pointer-events-none`}
      >
        <div className="hud-glass rounded-xl border border-white/10 px-4 py-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between text-[10px] tracking-[0.25em] text-white/60 font-semibold">
            <span>
              {PLACE[flight.from]} <span className="text-white/35">→</span> {PLACE[flight.to]}
            </span>
            <span className="font-mono-tabular tracking-normal">T- {fmtTime(flight.remainingSec)}</span>
          </div>
          <div className="mt-1 font-display text-xl md:text-2xl tracking-[0.12em] text-amber-300 hud-shadow truncate">
            {flight.label}
          </div>
          <div className="mt-1.5 grid grid-cols-3 gap-2 text-white">
            <div>
              <div className="text-[9px] tracking-[0.2em] text-white/50">ALTITUDE · {flight.nearBody.toUpperCase()}</div>
              <div className="font-mono-tabular text-sm md:text-base font-bold">{fmtAlt(flight.altitudeKm)}</div>
            </div>
            <div>
              <div className="text-[9px] tracking-[0.2em] text-white/50">VELOCITY</div>
              <div className="font-mono-tabular text-sm md:text-base font-bold">
                {flight.speedKms < 1 ? `${Math.round(flight.speedKms * 1000)} m/s` : `${flight.speedKms.toFixed(2)} km/s`}
              </div>
            </div>
            <div>
              <div className="text-[9px] tracking-[0.2em] text-white/50">TIME WARP</div>
              <div className={`font-mono-tabular text-sm md:text-base font-bold ${flight.warp > 1 ? 'text-sky-300' : ''}`}>
                {flight.warp > 1 ? `${flight.warp}×` : '1×'}
              </div>
            </div>
          </div>
          <div className="mt-2 relative h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-sky-400"
              style={{ width: `${Math.round(flight.progress * 1000) / 10}%` }}
            />
          </div>
        </div>
        <div className="mt-2 text-center text-[11px] text-white/75 hud-shadow">
          {flight.canWarp ? (
            <span className="hud-blink">
              Hold <b className="text-amber-300">{touch ? 'GAS' : 'SPACE'}</b> to time-warp ·{' '}
            </span>
          ) : null}
          Drag to look around · <b className="text-amber-300">C</b> wide camera
        </div>
      </div>
    </>
  );
};

/** Big fading area name when entering a new district / city / country (open-world style). */
export const LocationToast: React.FC<{ district: string; country: string; touch: boolean }> = ({ district, country, touch }) => {
  const [shown, setShown] = useState<{ key: number; district: string; country: string } | null>(null);
  const last = useRef('');
  const counter = useRef(0);
  const lastShownAt = useRef(0);
  useEffect(() => {
    const key = `${district}|${country}`;
    if (!district || key === last.current) return;
    const first = last.current === '';
    last.current = key;
    if (first) return;
    const now = performance.now();
    if (now - lastShownAt.current < 8000) return;
    lastShownAt.current = now;
    counter.current += 1;
    setShown({ key: counter.current, district, country });
    const id = window.setTimeout(() => setShown(null), 4600);
    return () => window.clearTimeout(id);
  }, [district, country]);
  if (!shown) return null;
  return (
    <div
      key={shown.key}
      data-testid="location-toast"
      className={`absolute pointer-events-none text-right hud-location ${
        touch ? 'right-3 top-[120px]' : 'right-6 md:right-8 bottom-[210px]'
      }`}
    >
      <div className="font-display text-3xl md:text-5xl text-white hud-shadow leading-none">{shown.district}</div>
      <div className="mt-1 text-xs md:text-sm tracking-[0.35em] uppercase text-amber-300 hud-shadow">{shown.country}</div>
    </div>
  );
};
