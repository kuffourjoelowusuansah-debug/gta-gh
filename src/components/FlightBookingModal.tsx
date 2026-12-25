import React, { useMemo, useState } from 'react';
import { Plane, Search, X } from 'lucide-react';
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
    return `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-[min(640px,94vw)] max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-[#0d1524]/95 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 bg-gradient-to-r from-sky-900/60 to-indigo-900/40">
          <div>
            <div className="text-[10px] tracking-[0.3em] text-sky-300 font-semibold">DEPARTURES</div>
            <div className="font-display text-xl text-white tracking-wide">{from.name}</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-2 rounded-full hover:bg-white/10 text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 pt-3 pb-2 flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2">
            <Search className="w-4 h-4 text-white/50" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Where to? City or country"
              className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/40"
            />
          </div>
          <div className="text-right">
            <div className="text-[10px] tracking-[0.2em] text-white/50">WALLET</div>
            <div className="font-mono-tabular text-emerald-300 font-bold">₵{cash.toLocaleString()}</div>
          </div>
        </div>
        {picked && !needle && (
          <div className="mx-5 mb-2 rounded-xl border border-sky-400/50 bg-sky-500/15 px-4 py-3 flex items-center gap-3">
            <Plane className="w-5 h-5 text-sky-300 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] tracking-[0.25em] text-sky-300 font-semibold">YOUR TRIP</div>
              <div className="text-white font-semibold truncate">
                {picked.a.city} <span className="text-white/50 font-normal">· {picked.a.country}</span>
              </div>
              <div className="text-[11px] text-white/60">
                {picked.km.toLocaleString()} km · {hours(picked.km)} · ₵{picked.price.toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              data-testid="book-picked-flight"
              disabled={cash < picked.price}
              onClick={() => setError(onBook(picked.a.id))}
              className="px-4 py-2 rounded-full bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-[#06121f] font-bold text-sm cursor-pointer shrink-0"
            >
              Book seat
            </button>
          </div>
        )}
        {error && <div className="mx-5 mb-2 rounded-lg bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-sm text-rose-200">{error}</div>}
        <div className="flex-1 overflow-y-auto px-3 pb-3">
          {shown.map(({ a, km, price }) => {
            const afford = cash >= price;
            return (
              <button
                key={a.id}
                type="button"
                disabled={!afford}
                onClick={() => setError(onBook(a.id))}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                  afford ? 'hover:bg-sky-500/15' : 'opacity-45 cursor-not-allowed'
                }`}
              >
                <Plane className="w-4 h-4 text-sky-300 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-white font-semibold truncate">
                    {a.city} <span className="text-white/45 font-normal">· {a.country}</span>
                  </div>
                  <div className="text-[11px] text-white/50">
                    {km.toLocaleString()} km · {hours(km)} · Economy
                  </div>
                </div>
                <div className={`font-mono-tabular font-bold ${afford ? 'text-amber-300' : 'text-white/50'}`}>₵{price.toLocaleString()}</div>
              </button>
            );
          })}
          {shown.length === 0 && <div className="text-center text-white/50 text-sm py-6">No flights to “{q}”</div>}
        </div>
      </div>
    </div>
  );
};
