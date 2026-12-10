import React, { useEffect, useRef } from 'react';
import { MapPin, Navigation, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { GHANA_CITIES, ROAD_SEGMENTS } from '../game/worldLogic';

interface InteractiveMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (cityId: string) => void;
  onSetWaypoint: (x: number, z: number) => void;
}

const MAP_SIZE = 640;
const MAP_SCALE = 0.5; // Covers 1280m x 1280m across 640px cleanly
const CENTER_X = -10;
const CENTER_Z = -10;

export const InteractiveMapModal: React.FC<InteractiveMapModalProps> = ({
  hud,
  onClose,
  onFastTravel,
  onSetWaypoint,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = MAP_SIZE;
    const half = size / 2;
    const toMapX = (wx: number) => half + (wx - CENTER_X) * MAP_SCALE;
    const toMapY = (wz: number) => half + (wz - CENTER_Z) * MAP_SCALE;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#1b262c';
    ctx.fillRect(0, 0, size, size);

    // Tamale Northern Savanna (North)
    ctx.fillStyle = '#6f3e22';
    ctx.fillRect(toMapX(-620), toMapY(-620), 860 * MAP_SCALE, 390 * MAP_SCALE);

    // Aburi Highlands (North-East)
    ctx.fillStyle = '#23532c';
    ctx.fillRect(toMapX(265), toMapY(-620), 355 * MAP_SCALE, 720 * MAP_SCALE);

    // Tema Industrial City (South-East)
    ctx.fillStyle = '#334155';
    ctx.fillRect(toMapX(265), toMapY(100), 355 * MAP_SCALE, 520 * MAP_SCALE);

    // Kumasi Mega-City (West)
    ctx.fillStyle = '#243042';
    ctx.fillRect(toMapX(-600), toMapY(-210), 380 * MAP_SCALE, 420 * MAP_SCALE);

    // Takoradi Western Metro (South-West)
    ctx.fillStyle = '#2b394d';
    ctx.fillRect(toMapX(-600), toMapY(230), 380 * MAP_SCALE, 360 * MAP_SCALE);

    // Accra Central (Center)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(toMapX(-195), toMapY(-200), 390 * MAP_SCALE, 400 * MAP_SCALE);

    // Winding Volta River
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 48 * MAP_SCALE;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let wz = -620; wz <= 600; wz += 25) {
      const wx = 245 + Math.sin(wz * 0.012) * 16;
      if (wz === -620) ctx.moveTo(toMapX(wx), toMapY(wz));
      else ctx.lineTo(toMapX(wx), toMapY(wz));
    }
    ctx.stroke();

    // Road Network
    ctx.strokeStyle = '#64748b';
    ctx.lineCap = 'round';
    for (const r of ROAD_SEGMENTS) {
      ctx.lineWidth = Math.max(2, r.width * MAP_SCALE * 0.85);
      ctx.beginPath();
      ctx.moveTo(toMapX(r.x1), toMapY(r.z1));
      ctx.lineTo(toMapX(r.x2), toMapY(r.z2));
      ctx.stroke();
    }

    // Enterable Buildings & Garages
    for (const e of hud.minimap.enterables) {
      const ex = toMapX(e.x);
      const ey = toMapY(e.z);
      ctx.fillStyle =
        e.shopType === 'armory'
          ? '#ef4444'
          : e.shopType === 'bank'
            ? '#facc15'
            : e.shopType === 'garage'
              ? '#22c55e'
              : e.shopType === 'club'
                ? '#ec4899'
                : '#38bdf8';
      ctx.fillRect(ex - 3.5, ey - 3.5, 7, 7);
    }

    // Collectibles
    ctx.fillStyle = '#10b981';
    for (const c of hud.minimap.collectibles) {
      const cx = toMapX(c.x);
      const cy = toMapY(c.z);
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // City Labels
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.font = 'bold 12px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ACCRA', toMapX(-10), toMapY(-20));
    ctx.fillText('KUMASI', toMapX(-380), toMapY(-10));
    ctx.fillText('TAMALE', toMapX(0), toMapY(-430));
    ctx.fillText('TAKORADI', toMapX(-360), toMapY(350));
    ctx.fillText('TEMA', toMapX(425), toMapY(285));
    ctx.fillText('ABURI', toMapX(425), toMapY(-260));
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 10px Plus Jakarta Sans, sans-serif';
    ctx.fillText('ADOMI BRIDGE', toMapX(245), toMapY(-95));

    // Vehicles
    for (const v of hud.minimap.vehicles) {
      if (v.destroyed) continue;
      const vx = toMapX(v.x);
      const vy = toMapY(v.z);
      ctx.fillStyle = v.isPolice ? '#38bdf8' : '#e2e8f0';
      ctx.fillRect(vx - 2, vy - 2, 4, 4);
    }

    // Active Waypoint
    if (hud.minimap.waypoint) {
      const wx = toMapX(hud.minimap.waypoint.x);
      const wy = toMapY(hud.minimap.waypoint.z);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 8);
      ctx.lineTo(wx + 8, wy);
      ctx.lineTo(wx, wy + 8);
      ctx.lineTo(wx - 8, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Player Arrow
    ctx.save();
    ctx.translate(toMapX(hud.minimap.playerX), toMapY(hud.minimap.playerZ));
    const screenAngle = Math.atan2(Math.sin(hud.minimap.heading), Math.cos(hud.minimap.heading));
    ctx.rotate(-screenAngle + Math.PI);
    ctx.fillStyle = '#fb7185';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 9);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * MAP_SIZE;
    const py = ((e.clientY - rect.top) / rect.height) * MAP_SIZE;
    const wx = CENTER_X + (px - MAP_SIZE / 2) / MAP_SCALE;
    const wz = CENTER_Z + (py - MAP_SIZE / 2) / MAP_SCALE;
    onSetWaypoint(wx, wz);
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#060a14]/88 pointer-events-auto p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ghana National Map"
    >
      <div className="w-full max-w-2xl p-4 sm:p-5 rounded-2xl bg-[#0e1628] border border-white/15 shadow-2xl flex flex-col gap-3 max-h-[92dvh] overflow-y-auto touch-pan-y overscroll-contain">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl md:text-3xl tracking-wider text-white">
              GHANA OPEN-WORLD SATELLITE MAP
            </h2>
            <p className="text-xs text-slate-300">
              Location: <span className="text-amber-300 font-semibold">{hud.district}</span> · Cash: ₵{hud.cash.toLocaleString()} · Click map to set GPS pin
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Map"
            className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1-Click Fast Travel across all 6 Ghanaian Cities */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
            <Navigation className="w-3 h-3 text-amber-300" /> Fast Travel:
          </span>
          {GHANA_CITIES.map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => onFastTravel(city.id)}
              className="px-2.5 py-1 rounded bg-white/8 hover:bg-amber-400 hover:text-slate-950 border border-white/12 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
            >
              {city.name}
            </button>
          ))}
        </div>

        <div className="relative w-full aspect-square max-h-[440px] rounded-xl overflow-hidden border-2 border-white/20 bg-[#080d19] shadow-inner flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={MAP_SIZE}
            height={MAP_SIZE}
            onClick={handleMapClick}
            className="w-full h-full object-contain cursor-crosshair"
          />
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded bg-[#0b1220]/90 border border-white/15 text-[10px] text-slate-200 flex flex-wrap items-center gap-2.5 pointer-events-none">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> You</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-300 inline-block" /> GPS</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-red-500 inline-block" /> Armory</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-yellow-400 inline-block" /> Bank</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-green-500 inline-block" /> Respray</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-sky-400 inline-block" /> Chop/Safe</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-300" />
            <span>Press <strong className="text-amber-300">M</strong> or <strong className="text-amber-300">Esc</strong> to resume</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer"
          >
            Resume Game
          </button>
        </div>
      </div>
    </div>
  );
};
