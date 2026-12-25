import React, { useEffect, useRef, useState } from 'react';
import { placeName, plainCaps, SignArrow } from './ui';
import type { SpaceFlightHud as SpaceFlightHudData } from '../game/types';

const PLACE: Record<SpaceFlightHudData['from'], string> = {
  earth: 'Earth',
  iss: 'Space Station',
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

/** The trip as a line on a map: from, to, and how far along you are. */
const TripPanel: React.FC<{
  testId: string;
  touch: boolean;
  plate: 'sign-space' | 'sign-air';
  from: string;
  to: string;
  left: string;
  status: string;
  progress: number;
  facts: Array<[string, string]>;
}> = ({ testId, touch, plate, from, to, left, status, progress, facts }) => {
  const pct = `${Math.round(Math.min(1, progress) * 1000) / 10}%`;
  return (
    <div data-testid={testId} className={`sign ${plate} ${touch ? 'px-4 py-2' : 'px-6 py-4'}`}>
      <div className={`flex items-center gap-3 font-display leading-none ${touch ? 'text-2xl' : 'text-4xl'}`}>
        <span className="pt-1 whitespace-nowrap">{from}</span>
        <span className="relative flex-1 h-5" aria-hidden="true">
          <span className="absolute inset-x-0 top-[9px] h-[3px] bg-current opacity-35" />
          <span className="absolute left-0 top-[9px] h-[3px] bg-current" style={{ width: pct }} />
          <span className="absolute top-0 -translate-x-1/2" style={{ left: pct }}>
            <SignArrow deg={90} className="w-5 h-5" />
          </span>
        </span>
        <span className="pt-1 whitespace-nowrap">{to}</span>
      </div>
      <div className={`num flex items-baseline justify-between gap-4 font-bold leading-none ${touch ? 'text-[13px] mt-1.5' : 'text-base mt-3'}`}>
        <span className="truncate">{status}</span>
        {facts.map(([k, v]) => (
          <span key={k} className="whitespace-nowrap" title={k}>
            {v}
          </span>
        ))}
        <span className="whitespace-nowrap">{left} left</span>
      </div>
    </div>
  );
};

/** Shown for the whole rocket trip, plus the cloud / hatch fade. */
export const SpaceFlightHud: React.FC<{ flight: SpaceFlightHudData; touch: boolean }> = ({ flight, touch }) => (
  <>
    {flight.fade > 0.01 && (
      <div className="absolute inset-0 pointer-events-none" style={{ background: flight.fadeColor, opacity: Math.min(1, flight.fade) }} />
    )}
    <div className={`absolute pointer-events-none ${
        touch
          ? 'top-[max(8px,env(safe-area-inset-top))] left-[max(8px,env(safe-area-inset-left))] right-[calc(max(8px,env(safe-area-inset-right))+150px)]'
          : 'top-5 left-1/2 -translate-x-1/2 w-[min(660px,50%)]'
      }`}>
      <TripPanel
        testId="space-flight-hud"
        touch={touch}
        plate="sign-space"
        from={PLACE[flight.from]}
        to={PLACE[flight.to]}
        left={fmtTime(flight.remainingSec)}
        status={plainCaps(placeName(flight.label))}
        progress={flight.progress}
        facts={[
          ['Height', `${fmtAlt(flight.altitudeKm)} up`],
          ['Speed', flight.speedKms < 1 ? `${Math.round(flight.speedKms * 1000)} m/s` : `${flight.speedKms.toFixed(2)} km/s`],
        ]}
      />
      <div className={`mt-2 text-center hud-shadow font-semibold ${touch ? 'text-[13px]' : 'text-base'}`}>
        {flight.warp > 1 ? `Going ${flight.warp} times faster. ` : flight.canWarp ? `Hold ${touch ? 'Gas' : 'Space'} to speed up. ` : ''}
        Drag to look around{touch ? '.' : ', C for a wider view.'}
      </div>
    </div>
  </>
);

/** Entering a new place: its town sign drops in for a few seconds. */
export const LocationToast: React.FC<{ district: string; country: string; touch: boolean; space?: boolean }> = ({ district, country, touch, space = false }) => {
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
      className={`absolute pointer-events-none hud-location sign ${space ? 'sign-space' : ''} text-center ${
        touch ? 'left-1/2 -ml-[110px] w-[220px] bottom-[84px] px-3 py-1.5' : 'right-6 bottom-[230px] px-6 py-3 max-w-[420px]'
      }`}
    >
      <div className={`font-display leading-[0.95] pt-0.5 ${touch ? 'text-2xl' : 'text-5xl'}`}>{placeName(shown.district)}</div>
      {!space && <div className={`font-bold leading-tight ${touch ? 'text-xs' : 'text-lg'}`}>{shown.country}</div>}
    </div>
  );
};

type AirTripData = NonNullable<import('../game/types').HudSnapshot['airTrip']>;

const STAGE_NAMES: Record<string, string> = {
  boarding: 'Boarding',
  takeoff: 'Takeoff',
  climb: 'Climb',
  cruise: 'Cruise',
  descent: 'Descent',
  landing: 'Landing',
  arrived: 'Arrived',
};

/** In-flight panel while flying as a passenger on an airliner. */
export const AirTripHud: React.FC<{
  trip: AirTripData;
  touch: boolean;
  onToggleView: () => void;
  onWarp: (on: boolean) => void;
}> = ({ trip, touch, onToggleView, onWarp }) => (
  <>
    {trip.fade > 0.01 && (
      <div className="absolute inset-0 pointer-events-none" style={{ background: '#eef2f7', opacity: Math.min(1, trip.fade) }} />
    )}
    <div className={`absolute pointer-events-none ${
        touch
          ? 'top-[max(8px,env(safe-area-inset-top))] left-[max(8px,env(safe-area-inset-left))] right-[calc(max(8px,env(safe-area-inset-right))+150px)]'
          : 'top-5 left-1/2 -translate-x-1/2 w-[min(660px,50%)]'
      }`}>
      <TripPanel
        testId="air-trip-hud"
        touch={touch}
        plate="sign-air"
        from={trip.fromCity}
        to={trip.toCity}
        left={fmtTime(trip.remainingSec)}
        status={`${trip.flightNo}, ${(STAGE_NAMES[trip.stage] ?? trip.stage).toLowerCase()}`}
        progress={trip.progress}
        facts={[
          ['Height', `${trip.altitudeFt.toLocaleString()} ft`],
          ['Speed', `${trip.speedKmh} km/h`],
        ]}
      />
      <div className="mt-3 flex items-center justify-center gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onToggleView();
          }}
          className="pointer-events-auto btn"
        >
          {trip.view === 'cabin' ? 'See the plane from outside' : 'Back to my seat'}
          {touch ? '' : ' (C)'}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onWarp(true);
          }}
          onPointerUp={() => onWarp(false)}
          onPointerLeave={() => onWarp(false)}
          className="pointer-events-auto btn btn-white"
        >
          Hold to speed up{touch ? '' : ' (Space)'}
        </button>
      </div>
    </div>
  </>
);
