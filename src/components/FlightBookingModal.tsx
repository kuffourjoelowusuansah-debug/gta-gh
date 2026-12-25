import React, { useMemo, useState } from 'react';
import { Plane, Search, X } from 'lucide-react';
import { money } from './ui';
import { SearchInput } from './SearchInput';
import { airportById, allAirports, flightKm, flightPrice } from '../game/airline';

/** Departures desk: pick a city anywhere in the world and buy an economy ticket. */
export const FlightBookingModal: React.FC<{
  airportId: string;
  /** A destination chosen earlier on the map, shown first. */
  destId?: string | null;
  cash: number;
  onBook: (destId: string) => string | null;
  onClose: () => void;
}> = ({ airportId, destId, cash, onBook, onClose }) => {
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const from = airportById(airportId);
  const list = useMemo(() => {
    if (!from) return [];
    return allAirports()
      .filter((a) => a.id !== from.id)
      .map((a) => ({ a, km: Math.round(flightKm(from, a)), price: flightPrice(from, a) }))
      .sort((x, y) => x.km - y.km);
  }, [from]);
  if (!from) return null;
  const picked = destId ? list.find((r) => r.a.id === destId) ?? null : null;
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? list.filter(({ a }) => a.city.toLowerCase().includes(needle) || a.country.toLowerCase().includes(needle))
    : list;
  const hours = (km: number) => {
    const h = km / 820 + 0.5;
    return `${Math.floor(h)} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-night/70 p-4 short:p-2 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Departures"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div data-kb-pad className="w-[min(860px,100%)] h-[min(640px,100%)] flex flex-col rounded-[10px] bg-ink text-white overflow-hidden">
        {/* The yellow sign hanging over every departures hall */}
        <div className="shrink-0 flex items-center gap-4 short:gap-3 bg-road text-ink pl-5 pr-3 h-[76px] short:h-[54px]">
          <Plane className="w-10 h-10 short:w-7 short:h-7 fill-current -rotate-45" />
          <div className="flex-1 min-w-0">
            <div className="font-display text-5xl short:text-[28px] leading-[0.9] pt-1">Departures</div>
            <div className="font-bold text-sm short:text-xs leading-none truncate">{from.name}</div>
          </div>
          <div className="num font-display text-4xl short:text-2xl leading-none pt-1">{money(cash)}</div>
          <button type="button" aria-label="Leave the desk" onClick={onClose} className="w-11 h-11 rounded-[7px] bg-ink text-white flex items-center justify-center">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="shrink-0 px-3 pt-3 short:pt-2">
          <label className="field">
            <Search className="w-5 h-5" />
            <SearchInput value={q} onChange={setQ} placeholder="Where to? City or country" />
          </label>
        </div>
        {picked && !needle && (
          <div className="shrink-0 mx-3 mt-3 short:mt-2 rounded-[8px] bg-raised pl-4 pr-2 py-2 flex items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="font-display text-3xl short:text-2xl leading-none truncate pt-1">
                {picked.a.city}, {picked.a.country}
              </div>
              <div className="num text-sm text-mist">
                Your trip: {picked.km.toLocaleString()} km, {hours(picked.km)}
              </div>
            </div>
            <button
              type="button"
              data-testid="book-picked-flight"
              disabled={cash < picked.price}
              onClick={() => setError(onBook(picked.a.id))}
              className="btn btn-main"
            >
              <span className="pt-0.5">Book for {money(picked.price)}</span>
            </button>
          </div>
        )}
        {error && (
          <div role="alert" className="shrink-0 mx-3 mt-2 rounded-[7px] bg-coral text-ink font-bold px-4 py-2">
            {error}
          </div>
        )}
        {/* The board */}
        <div className="flex-1 min-h-0 overflow-y-auto thin-scroll touch-pan-y mt-2 px-3 pb-3">
          {shown.map(({ a, km, price }) => (
            <button
              key={a.id}
              type="button"
              disabled={cash < price}
              onClick={() => setError(onBook(a.id))}
              className="w-full grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_90px_80px_100px] items-center gap-3 px-3 h-[50px] short:h-11 text-left odd:bg-white/[0.055] text-road enabled:hover:bg-road enabled:hover:text-ink disabled:text-mist/60 disabled:cursor-not-allowed"
            >
              <span className="font-display text-[27px] short:text-[22px] leading-none truncate pt-1">{a.city}</span>
              <span className="text-[15px] font-semibold truncate">{a.country}</span>
              <span className="num text-sm text-right">{km.toLocaleString()} km</span>
              <span className="num text-sm text-right">{hours(km)}</span>
              <span className="num font-display text-[25px] short:text-xl leading-none text-right pt-1">{money(price)}</span>
            </button>
          ))}
          {shown.length === 0 && <p className="py-8 text-center text-mist">No flights to “{q}”. Try the country name instead.</p>}
        </div>
      </div>
    </div>
  );
};
