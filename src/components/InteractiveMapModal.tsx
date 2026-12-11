import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, MapPin, Minus, Navigation, Plus, Search, X } from 'lucide-react';
import openWorldLogo from '../assets/images/open_world_logo_1796998019595.jpg';
import type { HudSnapshot } from '../game/types';
import { GHANA_CITIES, ROAD_SEGMENTS, WORLD_BOUNDS } from '../game/worldLogic';

interface InteractiveMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (cityId: string) => void;
  onSetWaypoint: (x: number, z: number) => void;
}

const MAP_WIDTH = 860;
const MAP_HEIGHT = 480;
const MIN_ZOOM = 0.036; // Fits entire 13,000m x 13,000m world cleanly
const MAX_ZOOM = 1.25;  // Zoomed-in city block detail

export const InteractiveMapModal: React.FC<InteractiveMapModalProps> = ({
  hud,
  onClose,
  onFastTravel,
  onSetWaypoint,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startViewX: number;
    startViewZ: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startViewX: 0,
    startViewZ: 0,
    moved: false,
  });

  const [viewCenter, setViewCenter] = useState<{ x: number; z: number }>(() => ({
    x: hud.minimap.playerX,
    z: hud.minimap.playerZ,
  }));
  const [zoom, setZoom] = useState<number>(0.16);
  const [cityQuery, setCityQuery] = useState<string>('');

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return GHANA_CITIES;
    return GHANA_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.biome.toLowerCase().includes(q),
    );
  }, [cityQuery]);

  const clampView = (x: number, z: number) => ({
    x: Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, x)),
    z: Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, z)),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = MAP_WIDTH;
    const height = MAP_HEIGHT;
    const halfX = width / 2;
    const halfY = height / 2;
    const toMapX = (wx: number) => halfX + (wx - viewCenter.x) * zoom;
    const toMapY = (wz: number) => halfY + (wz - viewCenter.z) * zoom;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#09111e';
    ctx.fillRect(0, 0, width, height);

    // Outer Ocean / Territory Wash
    ctx.fillStyle = '#0c233b';
    ctx.fillRect(
      toMapX(WORLD_BOUNDS.minX),
      toMapY(3800),
      (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * zoom,
      (WORLD_BOUNDS.maxZ - 3800) * zoom,
    );

    // Northern Savanna (North)
    ctx.fillStyle = '#5c331c';
    ctx.fillRect(
      toMapX(WORLD_BOUNDS.minX),
      toMapY(WORLD_BOUNDS.minZ),
      (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * zoom,
      (-1800 - WORLD_BOUNDS.minZ) * zoom,
    );

    // Forest Belt (West/Central)
    ctx.fillStyle = '#1d4429';
    ctx.fillRect(
      toMapX(WORLD_BOUNDS.minX),
      toMapY(-1800),
      (265 - WORLD_BOUNDS.minX) * zoom,
      (3800 + 1800) * zoom,
    );

    // Eastern / Volta Highlands (East)
    ctx.fillStyle = '#215431';
    ctx.fillRect(
      toMapX(265),
      toMapY(-1800),
      (WORLD_BOUNDS.maxX - 265) * zoom,
      (3000 + 1800) * zoom,
    );

    // Southern Coastal Belt
    ctx.fillStyle = '#253345';
    ctx.fillRect(
      toMapX(WORLD_BOUNDS.minX),
      toMapY(1400),
      (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * zoom,
      (3900 - 1400) * zoom,
    );

    // Winding Volta River (Full 13,000m Span)
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = Math.max(3, 48 * zoom);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let wz = WORLD_BOUNDS.minZ; wz <= WORLD_BOUNDS.maxZ; wz += 140) {
      const wx = 245 + Math.sin(wz * 0.008) * 32;
      if (wz === WORLD_BOUNDS.minZ) ctx.moveTo(toMapX(wx), toMapY(wz));
      else ctx.lineTo(toMapX(wx), toMapY(wz));
    }
    ctx.stroke();

    // City Radial Zones for all 56 Cities
    for (const city of GHANA_CITIES) {
      const cx = toMapX(city.x);
      const cy = toMapY(city.z);
      if (cx < -60 || cx > width + 60 || cy < -60 || cy > height + 60) continue;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(3.5, 160 * zoom), 0, Math.PI * 2);
      ctx.fill();
    }

    // Highway & City Street Network
    ctx.strokeStyle = '#64748b';
    ctx.lineCap = 'round';
    for (const r of ROAD_SEGMENTS) {
      const x1 = toMapX(r.x1);
      const y1 = toMapY(r.z1);
      const x2 = toMapX(r.x2);
      const y2 = toMapY(r.z2);
      if (
        (x1 < -50 && x2 < -50) ||
        (x1 > width + 50 && x2 > width + 50) ||
        (y1 < -50 && y2 < -50) ||
        (y1 > height + 50 && y2 > height + 50)
      ) {
        continue;
      }
      ctx.lineWidth = Math.max(1.1, r.width * zoom * 0.85);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Active GPS Street Route Polyline
    const routeWaypoints = hud.minimap.routeWaypoints ?? [];
    if (routeWaypoints.length > 1) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      routeWaypoints.forEach((pt, idx) => {
        const px = toMapX(pt.x);
        const py = toMapY(pt.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Enterable Buildings (Churches, Armories, Banks, Restaurants, Garages, Safehouses)
    for (const e of hud.minimap.enterables) {
      const ex = toMapX(e.x);
      const ey = toMapY(e.z);
      if (ex < -10 || ex > width + 10 || ey < -10 || ey > height + 10) continue;
      ctx.fillStyle =
        e.shopType === 'armory'
          ? '#ef4444'
          : e.shopType === 'bank'
            ? '#facc15'
            : e.shopType === 'garage'
              ? '#22c55e'
              : e.shopType === 'church'
                ? '#a855f7'
                : e.shopType === 'club'
                  ? '#ec4899'
                  : '#38bdf8';
      const dotSize = zoom > 0.25 ? 6 : 4;
      ctx.fillRect(ex - dotSize / 2, ey - dotSize / 2, dotSize, dotSize);
    }

    // Collectibles
    ctx.fillStyle = '#10b981';
    for (const c of hud.minimap.collectibles) {
      const cx = toMapX(c.x);
      const cy = toMapY(c.z);
      if (cx < -10 || cx > width + 10 || cy < -10 || cy > height + 10) continue;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.5, 4 * Math.min(1.2, zoom * 3)), 0, Math.PI * 2);
      ctx.fill();
    }

    // Vehicles
    for (const v of hud.minimap.vehicles) {
      if (v.destroyed) continue;
      const vx = toMapX(v.x);
      const vy = toMapY(v.z);
      if (vx < -10 || vx > width + 10 || vy < -10 || vy > height + 10) continue;
      ctx.fillStyle = v.isPolice ? '#38bdf8' : '#e2e8f0';
      ctx.fillRect(vx - 2, vy - 2, 4, 4);
    }

    // Red Mission / Hostile Targets
    for (const enemy of hud.minimap.enemies) {
      const ex = toMapX(enemy.x);
      const ey = toMapY(enemy.z);
      if (ex < -14 || ex > width + 14 || ey < -14 || ey > height + 14) continue;
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = enemy.isBoss ? '#fde047' : '#ffffff';
      ctx.lineWidth = enemy.isBoss ? 2 : 1.4;
      ctx.beginPath();
      ctx.arc(ex, ey, enemy.isBoss ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 56 City Markers & Labels
    ctx.textAlign = 'center';
    for (let i = 0; i < GHANA_CITIES.length; i++) {
      const city = GHANA_CITIES[i];
      const cx = toMapX(city.x);
      const cy = toMapY(city.z);
      if (cx < -40 || cx > width + 40 || cy < -40 || cy > height + 40) continue;
      const isCore = i < 6;
      ctx.fillStyle = city.color;
      ctx.beginPath();
      ctx.arc(cx, cy, isCore ? 4.2 : 3.0, 0, Math.PI * 2);
      ctx.fill();

      const showLabel =
        i === 0 ||
        (isCore && zoom >= 0.28) ||
        (!isCore && zoom >= 0.055);
      if (showLabel) {
        ctx.fillStyle = isCore ? 'rgba(255, 255, 255, 0.96)' : 'rgba(226, 232, 240, 0.88)';
        ctx.font = isCore
          ? 'bold 11px Plus Jakarta Sans, sans-serif'
          : '600 10px Plus Jakarta Sans, sans-serif';
        ctx.fillText(city.name.toUpperCase(), cx, cy - 7);
      }
    }

    // Active GPS Waypoint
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

    // Player Chevron
    ctx.save();
    ctx.translate(toMapX(hud.minimap.playerX), toMapY(hud.minimap.playerZ));
    const screenAngle = Math.atan2(Math.sin(hud.minimap.heading), Math.cos(hud.minimap.heading));
    ctx.rotate(-screenAngle + Math.PI);
    ctx.fillStyle = '#38bdf8';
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
  }, [hud, viewCenter, zoom]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startViewX: viewCenter.x,
      startViewZ: viewCenter.z,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId || !canvas) return;
    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;
    if (Math.hypot(dxPx, dyPx) > 5) {
      drag.moved = true;
    }
    const rect = canvas.getBoundingClientRect();
    const scaleX = MAP_WIDTH / Math.max(1, rect.width);
    const scaleY = MAP_HEIGHT / Math.max(1, rect.height);
    const nextX = drag.startViewX - (dxPx * scaleX) / zoom;
    const nextZ = drag.startViewZ - (dyPx * scaleY) / zoom;
    setViewCenter(clampView(nextX, nextZ));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    try {
      canvas?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release failures on synthetic events
    }

    if (!drag.moved && canvas) {
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * MAP_WIDTH;
      const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * MAP_HEIGHT;
      const wx = Math.max(
        WORLD_BOUNDS.minX,
        Math.min(WORLD_BOUNDS.maxX, viewCenter.x + (px - MAP_WIDTH / 2) / zoom),
      );
      const wz = Math.max(
        WORLD_BOUNDS.minZ,
        Math.min(WORLD_BOUNDS.maxZ, viewCenter.z + (py - MAP_HEIGHT / 2) / zoom),
      );
      onSetWaypoint(wx, wz);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z * factor)));
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#090a0e]/94 pointer-events-auto p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Open World Interactive Map"
    >
      <div className="w-full max-w-3xl p-4 sm:p-5 rounded-2xl bg-[#12141b] border border-amber-400/25 shadow-2xl flex flex-col gap-3 max-h-[94dvh] overflow-y-auto touch-pan-y overscroll-contain">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={openWorldLogo}
              alt="Open World crest"
              className="w-10 h-10 rounded-lg object-cover border border-amber-400/50 shrink-0 hidden sm:block"
            />
            <div className="min-w-0">
              <h2 className="font-display text-2xl md:text-3xl tracking-wider text-white truncate">
                OPEN WORLD · INTERACTIVE SATELLITE MAP
              </h2>
              <p className="text-xs text-stone-300 truncate">
                <span className="text-amber-400 font-semibold">{hud.district}</span> · {GHANA_CITIES.length} Cities · Drag to pan, scroll/buttons to zoom, tap to pin GPS
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Map"
            className="w-10 h-10 rounded-lg bg-[#1a1d27] hover:bg-white/15 border border-white/15 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Searchable Fast Travel Strip across all Cities */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder={`Fast Travel — Search all ${GHANA_CITIES.length} cities (e.g. Manhyia, Cape Coast, Wa)...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0d0f15] border border-white/15 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-400"
              />
            </div>
            <span className="text-[11px] font-mono-tabular text-stone-400 shrink-0">
              {filteredCities.length}/{GHANA_CITIES.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
              <Navigation className="w-3 h-3 text-amber-400" />
            </span>
            {filteredCities.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => onFastTravel(city.id)}
                className="px-2.5 py-1 rounded bg-[#181b24] hover:bg-amber-400 hover:text-zinc-950 border border-white/12 text-xs font-semibold text-stone-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {city.name}
              </button>
            ))}
          </div>
        </div>

        {/* Movable Interactive Canvas */}
        <div className="relative w-full aspect-[16/9] max-h-[430px] rounded-xl overflow-hidden border-2 border-amber-400/25 bg-[#0d0f15] shadow-inner flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="w-full h-full object-fill cursor-grab active:cursor-grabbing touch-none"
          />

          {/* Floating Pan & Zoom Map Controls */}
          <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Zoom in map"
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z * 1.45))}
              className="w-8 h-8 rounded-lg bg-[#101218]/92 hover:bg-[#1e222e] border border-white/20 text-white flex items-center justify-center cursor-pointer shadow"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Zoom out map"
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z / 1.45))}
              className="w-8 h-8 rounded-lg bg-[#101218]/92 hover:bg-[#1e222e] border border-white/20 text-white flex items-center justify-center cursor-pointer shadow"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Center map on player"
              title="Center on Me"
              onClick={() => {
                setViewCenter({ x: hud.minimap.playerX, z: hud.minimap.playerZ });
                setZoom(0.24);
              }}
              className="w-8 h-8 rounded-lg bg-[#101218]/92 hover:bg-amber-400 hover:text-zinc-950 border border-white/20 text-amber-300 flex items-center justify-center cursor-pointer shadow"
            >
              <Crosshair className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Fit entire open world"
              title={`View All ${GHANA_CITIES.length} Cities`}
              onClick={() => {
                setViewCenter({ x: 0, z: -200 });
                setZoom(MIN_ZOOM);
              }}
              className="px-1.5 py-1 rounded-lg bg-[#101218]/92 hover:bg-amber-400 hover:text-zinc-950 border border-white/20 text-amber-300 text-[10px] font-bold cursor-pointer shadow"
            >
              ALL
            </button>
          </div>

          <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:right-auto px-2.5 py-1 rounded bg-[#101218]/92 border border-white/15 text-[10px] text-stone-200 flex flex-wrap items-center gap-2.5 pointer-events-none">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400 inline-block" /> You</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Enemy</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-300 inline-block" /> GPS</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-purple-500 inline-block" /> Church</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-yellow-400 inline-block" /> Bank</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-red-500 inline-block" /> Armory</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-green-500 inline-block" /> Respray</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-stone-300">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>Press <strong className="text-amber-300">M</strong> or <strong className="text-amber-300">Esc</strong> to resume</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold cursor-pointer"
          >
            Resume Game
          </button>
        </div>
      </div>
    </div>
  );
};
