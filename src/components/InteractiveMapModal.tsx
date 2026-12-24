import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Globe, MapPin, Minus, Orbit, Plus, Rocket, Search, X } from 'lucide-react';
import { GameEmblem } from './GameLogo';
import type { HudSnapshot, WorldRealm } from '../game/types';
import { MOON_BOUNDS, MOON_CITIES, MOON_ROADS, ROAD_SEGMENTS, WORLD_BOUNDS, WORLD_CITIES } from '../game/worldLogic';
import { EARTH_LANDMASSES, HOME_REGION_BOX, relocateCorePoint } from '../game/earthGeo';
import { countryOutlinesWorld } from '../game/borders';

const COUNTRY_OUTLINES = countryOutlinesWorld();

interface InteractiveMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (cityId: string) => void;
  onTravelSpace: (dest: WorldRealm, cityId?: string) => void;
  onSetWaypoint: (x: number, z: number) => void;
}

type MapFilterTab = 'all' | 'countries' | 'spaceports' | 'airports' | 'marinas' | 'shops';

const MAP_WIDTH = 920;
const MAP_HEIGHT = 520;
const MIN_ZOOM_EARTH = 0.00105; // Fits the whole true-scale Earth (~720 km across) on screen
const MIN_ZOOM_MOON = 0.16;   // Fits full 2,800m Moon colony expanse
const MAX_ZOOM = 1.45;  // City block runway & pier zoom

const at = <T extends { x: number; z: number }>(o: T): T => ({ ...o, ...relocateCorePoint(o.x, o.z) });
const AIRPORT_RUNWAYS = [
  { id: 'kotoka-airport', label: 'KOTOKA INT. (ACCRA)', x: 480, z: -30, length: 300, width: 30 },
  { id: 'kumasi-airport', label: 'KUMASI AIRPORT', x: -560, z: 140, length: 240, width: 26 },
  { id: 'tamale-airport', label: 'TAMALE AIRPORT', x: -260, z: -560, length: 240, width: 26 },
].map(at);

const MARINA_DOCKS = [
  { id: 'volta-marina', label: 'VOLTA BOAT MARINA', x: 215, z: -30 },
  { id: 'tema', label: 'TEMA HARBOR', x: 430, z: 330 },
  { id: 'takoradi', label: 'TAKORADI PORT', x: -340, z: 420 },
].map(at);

const HARBOR_CITY_IDS = new Set(['volta-marina', 'tema', 'takoradi', 'cape-coast', 'elmina', 'winneba', 'keta', 'ada-foah']);

export const InteractiveMapModal: React.FC<InteractiveMapModalProps> = ({
  hud,
  onClose,
  onFastTravel,
  onTravelSpace,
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

  const [atlasRealm, setAtlasRealm] = useState<'earth' | 'moon'>(() =>
    hud.realm === 'moon' ? 'moon' : 'earth',
  );
  const activeBounds = atlasRealm === 'moon' ? MOON_BOUNDS : WORLD_BOUNDS;
  const activeMinZoom = atlasRealm === 'moon' ? MIN_ZOOM_MOON : MIN_ZOOM_EARTH;

  const [viewCenter, setViewCenter] = useState<{ x: number; z: number }>(() => ({
    x: hud.realm === 'iss' ? 0 : hud.minimap.playerX,
    z: hud.realm === 'iss' ? 0 : hud.minimap.playerZ,
  }));
  const [zoom, setZoom] = useState<number>(() => (hud.realm === 'moon' ? 0.25 : 0.14));
  const [cityQuery, setCityQuery] = useState<string>('');
  const [filterTab, setFilterTab] = useState<MapFilterTab>('all');
  const [hoverWorld, setHoverWorld] = useState<{ x: number; z: number } | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: MAP_WIDTH, h: MAP_HEIGHT });
  const [panelOpen, setPanelOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  // Live copies for gesture math (state updates are async)
  const viewRef = useRef({ x: 0, z: 0, zoom: 0.14 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; zoom: number; midX: number; midY: number; worldX: number; worldZ: number } | null>(null);
  const lastTapRef = useRef(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setSize({ w: Math.max(200, el.clientWidth), h: Math.max(150, el.clientHeight) });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cityCatalog = atlasRealm === 'moon' ? MOON_CITIES : WORLD_CITIES;

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    return cityCatalog.filter((c) => {
      if (atlasRealm === 'earth') {
        if (filterTab === 'airports' && !c.id.includes('airport')) return false;
        if (filterTab === 'marinas' && !HARBOR_CITY_IDS.has(c.id)) return false;
        if (filterTab === 'spaceports' && !c.isSpaceport) return false;
        if (filterTab === 'countries' && (c.country ?? 'Ghana') === 'Ghana') return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.country ?? '').toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.biome.toLowerCase().includes(q)
      );
    });
  }, [cityCatalog, atlasRealm, cityQuery, filterTab]);

  const clampView = (x: number, z: number, bounds = activeBounds) => ({
    x: Math.max(bounds.minX, Math.min(bounds.maxX, x)),
    z: Math.max(bounds.minZ, Math.min(bounds.maxZ, z)),
  });

  const focusLocation = (x: number, z: number, targetZoom: number) => {
    setViewCenter(clampView(x, z));
    setZoom(targetZoom);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = size.w;
    const height = size.h;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const halfX = width / 2;
    const halfY = height / 2;
    const toMapX = (wx: number) => halfX + (wx - viewCenter.x) * zoom;
    const toMapY = (wz: number) => halfY + (wz - viewCenter.z) * zoom;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = atlasRealm === 'moon' ? '#090b12' : '#07101c';
    ctx.fillRect(0, 0, width, height);

    if (atlasRealm === 'earth') {
      // 1. Real continents over a deep-ocean background
      ctx.fillStyle = '#0a2540';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#1f3a2a';
      ctx.strokeStyle = 'rgba(148, 197, 160, 0.45)';
      ctx.lineWidth = 1;
      for (const land of EARTH_LANDMASSES) {
        ctx.beginPath();
        land.ring.forEach(([lx, lz], k) => {
          if (k === 0) ctx.moveTo(toMapX(lx), toMapY(lz));
          else ctx.lineTo(toMapX(lx), toMapY(lz));
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Country borders
      ctx.strokeStyle = zoom > 0.002 ? 'rgba(251, 191, 36, 0.55)' : 'rgba(251, 191, 36, 0.3)';
      ctx.lineWidth = zoom > 0.002 ? 1.4 : 0.8;
      ctx.setLineDash(zoom > 0.002 ? [6, 4] : []);
      for (const c of COUNTRY_OUTLINES) {
        for (const ring of c.rings) {
          ctx.beginPath();
          ring.forEach(([lx, lz], k) => {
            if (k === 0) ctx.moveTo(toMapX(lx), toMapY(lz));
            else ctx.lineTo(toMapX(lx), toMapY(lz));
          });
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);

    } else {
      // Lunar Regolith Plains & Major Craters
      ctx.fillStyle = '#1c2130';
      ctx.fillRect(
        toMapX(MOON_BOUNDS.minX),
        toMapY(MOON_BOUNDS.minZ),
        (MOON_BOUNDS.maxX - MOON_BOUNDS.minX) * zoom,
        (MOON_BOUNDS.maxZ - MOON_BOUNDS.minZ) * zoom,
      );
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 2;
      for (const [cx, cz, cr] of [
        [-220, -180, 90],
        [240, 140, 110],
        [-320, 260, 130],
        [300, -260, 85],
        [40, -340, 70],
        [-520, -400, 140],
        [520, 420, 130],
      ]) {
        ctx.beginPath();
        ctx.arc(toMapX(cx), toMapY(cz), cr * zoom, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2. Tactical Sector Grid (GPS Coordinates A-F / 1-6)
    const gridStep = zoom > 0.35 ? 250 : zoom > 0.12 ? 500 : zoom > 0.03 ? 1500 : zoom > 0.008 ? 10000 : zoom > 0.003 ? 30000 : 60000;
    const minVisibleX = Math.floor((viewCenter.x - halfX / zoom) / gridStep) * gridStep;
    const maxVisibleX = Math.ceil((viewCenter.x + halfX / zoom) / gridStep) * gridStep;
    const minVisibleZ = Math.floor((viewCenter.z - halfY / zoom) / gridStep) * gridStep;
    const maxVisibleZ = Math.ceil((viewCenter.z + halfY / zoom) / gridStep) * gridStep;

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = minVisibleX; gx <= maxVisibleX; gx += gridStep) {
      const sx = toMapX(gx);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let gz = minVisibleZ; gz <= maxVisibleZ; gz += gridStep) {
      const sy = toMapY(gz);
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    // 3. Winding Volta River (Earth only)
    if (atlasRealm === 'earth') {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#155e75';
      ctx.lineWidth = Math.max(4.5, 58 * zoom);
      ctx.beginPath();
      for (let wz = HOME_REGION_BOX.minZ; wz <= HOME_REGION_BOX.maxZ; wz += 20) {
        const wx = 245 + Math.sin(wz * 0.012) * 16;
        if (wz === HOME_REGION_BOX.minZ) ctx.moveTo(toMapX(wx), toMapY(wz));
        else ctx.lineTo(toMapX(wx), toMapY(wz));
      }
      ctx.stroke();

      ctx.strokeStyle = '#0891b2';
      ctx.lineWidth = Math.max(2.2, 34 * zoom);
      ctx.beginPath();
      for (let wz = HOME_REGION_BOX.minZ; wz <= HOME_REGION_BOX.maxZ; wz += 20) {
        const wx = 245 + Math.sin(wz * 0.012) * 16;
        if (wz === HOME_REGION_BOX.minZ) ctx.moveTo(toMapX(wx), toMapY(wz));
        else ctx.lineTo(toMapX(wx), toMapY(wz));
      }
      ctx.stroke();
    }

    // 4. City Territory Footprints
    for (const city of cityCatalog) {
      const cx = toMapX(city.x);
      const cy = toMapY(city.z);
      if (cx < -80 || cx > width + 80 || cy < -80 || cy > height + 80) continue;
      ctx.fillStyle = city.isSpaceport
        ? 'rgba(192, 132, 252, 0.22)'
        : city.id.includes('airport')
          ? 'rgba(56, 189, 248, 0.14)'
          : city.id === 'volta-marina'
            ? 'rgba(34, 211, 238, 0.15)'
            : 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(5, 150 * zoom), 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Dual-Pass Highway & Street Network
    const roadList = atlasRealm === 'moon' ? MOON_ROADS : ROAD_SEGMENTS;
    ctx.lineCap = 'round';
    for (const pass of ['casing', 'core'] as const) {
      ctx.strokeStyle =
        atlasRealm === 'moon'
          ? pass === 'casing'
            ? '#312e81'
            : '#a5b4fc'
          : pass === 'casing'
            ? '#334155'
            : '#94a3b8';
      for (const r of roadList) {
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
        const baseW = Math.max(1.2, r.width * zoom * 0.85);
        ctx.lineWidth = pass === 'casing' ? baseW + 1.4 : Math.max(0.8, baseW * 0.56);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    // 6. Airport Runways (Earth only)
    for (const ap of atlasRealm === 'earth' ? AIRPORT_RUNWAYS : []) {
      const rx = toMapX(ap.x);
      const rz = toMapY(ap.z);
      if (rx < -120 || rx > width + 120 || rz < -120 || rz > height + 120) continue;

      const rwPx = Math.max(8, ap.width * zoom);
      const rlPx = Math.max(28, ap.length * zoom);
      const highlighted = filterTab === 'airports';

      // Apron & Runway Tarmac
      ctx.save();
      ctx.fillStyle = highlighted ? '#0ea5e9' : '#1e293b';
      ctx.strokeStyle = highlighted ? '#e0f2fe' : '#38bdf8';
      ctx.lineWidth = highlighted ? 2 : 1.3;
      ctx.fillRect(rx - rwPx / 2, rz - rlPx / 2, rwPx, rlPx);
      ctx.strokeRect(rx - rwPx / 2, rz - rlPx / 2, rwPx, rlPx);

      // White dashed runway centerline
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(1, rwPx * 0.1);
      ctx.setLineDash([Math.max(3, rlPx * 0.08), Math.max(3, rlPx * 0.08)]);
      ctx.beginPath();
      ctx.moveTo(rx, rz - rlPx * 0.44);
      ctx.lineTo(rx, rz + rlPx * 0.44);
      ctx.stroke();
      ctx.setLineDash([]);

      // Plane Emblem Badge
      ctx.fillStyle = '#0c4a6e';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rx, rz, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(rx, rz - 6);
      ctx.lineTo(rx + 5, rz + 2);
      ctx.lineTo(rx + 1.5, rz + 1.5);
      ctx.lineTo(rx + 2, rz + 5);
      ctx.lineTo(rx, rz + 3.5);
      ctx.lineTo(rx - 2, rz + 5);
      ctx.lineTo(rx - 1.5, rz + 1.5);
      ctx.lineTo(rx - 5, rz + 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 7. Volta Marina & Harbor Dock Badges (Earth only)
    for (const dock of atlasRealm === 'earth' ? MARINA_DOCKS : []) {
      const dx = toMapX(dock.x);
      const dy = toMapY(dock.z);
      if (dx < -40 || dx > width + 40 || dy < -40 || dy > height + 40) continue;

      const highlighted = filterTab === 'marinas';
      ctx.save();
      ctx.fillStyle = highlighted ? '#06b6d4' : '#083344';
      ctx.strokeStyle = highlighted ? '#cffafe' : '#22d3ee';
      ctx.lineWidth = highlighted ? 2 : 1.4;
      ctx.beginPath();
      ctx.arc(dx, dy, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Anchor / Pier glyph
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 4.2);
      ctx.lineTo(dx, dy + 4.2);
      ctx.moveTo(dx - 3.5, dy - 1.2);
      ctx.lineTo(dx + 3.5, dy - 1.2);
      ctx.arc(dx, dy + 1.2, 3.6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Active GPS Street Route Polyline
    const routeWaypoints = hud.minimap.routeWaypoints ?? [];
    if (routeWaypoints.length > 1) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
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

    // 9. Enterable Buildings (Show when inspecting the active realm)
    const showOverlayEntities =
      (atlasRealm === 'earth' && hud.realm === 'earth') ||
      (atlasRealm === 'moon' && hud.realm === 'moon');
    for (const e of showOverlayEntities ? hud.minimap.enterables : []) {
      const ex = toMapX(e.x);
      const ey = toMapY(e.z);
      if (ex < -12 || ex > width + 12 || ey < -12 || ey > height + 12) continue;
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
      const dotSize = filterTab === 'shops' ? 7 : zoom > 0.25 ? 6 : 4;
      ctx.fillRect(ex - dotSize / 2, ey - dotSize / 2, dotSize, dotSize);
      if (filterTab === 'shops' && zoom > 0.12) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(ex - dotSize / 2, ey - dotSize / 2, dotSize, dotSize);
      }
    }

    // 10. Collectibles
    ctx.fillStyle = '#10b981';
    for (const c of showOverlayEntities ? hud.minimap.collectibles : []) {
      const cx = toMapX(c.x);
      const cy = toMapY(c.z);
      if (cx < -10 || cx > width + 10 || cy < -10 || cy > height + 10) continue;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.5, 4 * Math.min(1.2, zoom * 3)), 0, Math.PI * 2);
      ctx.fill();
    }

    // 11. Live Aircraft, Spacecraft, Watercraft & Road Vehicles
    for (const v of showOverlayEntities ? hud.minimap.vehicles : []) {
      if (v.destroyed) continue;
      const vx = toMapX(v.x);
      const vy = toMapY(v.z);
      if (vx < -14 || vx > width + 14 || vy < -14 || vy > height + 14) continue;

      if (v.isAircraft) {
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(vx, vy - 5.5);
        ctx.lineTo(vx + 5, vy + 4);
        ctx.lineTo(vx, vy + 1.8);
        ctx.lineTo(vx - 5, vy + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (v.isWatercraft) {
        ctx.fillStyle = '#67e8f9';
        ctx.strokeStyle = '#0e7490';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(vx, vy - 5);
        ctx.lineTo(vx + 4, vy);
        ctx.lineTo(vx, vy + 5);
        ctx.lineTo(vx - 4, vy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = v.isPolice ? '#38bdf8' : '#e2e8f0';
        ctx.fillRect(vx - 2, vy - 2, 4, 4);
      }
    }

    // 12. Red Mission / Hostile Targets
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

    // 13. City & Landmark Labels (with Spaceport/Airport/Marina highlights)
    ctx.textAlign = 'center';
    for (let i = 0; i < cityCatalog.length; i++) {
      const city = cityCatalog[i];
      const cx = toMapX(city.x);
      const cy = toMapY(city.z);
      if (cx < -60 || cx > width + 60 || cy < -60 || cy > height + 60) continue;
      const isAirport = city.id.includes('airport');
      const isSpaceport = Boolean(city.isSpaceport);
      const isMarina = city.id === 'volta-marina';
      const isIntl = atlasRealm === 'earth' && (city.country ?? 'Ghana') !== 'Ghana';
      const isCore = atlasRealm === 'moon' || i < 9 || isAirport || isMarina || isSpaceport || isIntl;

      if (!isAirport && !isMarina) {
        ctx.fillStyle = isSpaceport ? '#c084fc' : city.color;
        ctx.beginPath();
        ctx.arc(cx, cy, isSpaceport ? 5.2 : isCore ? 4.2 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }

      const showLabel =
        atlasRealm === 'moon' ||
        i === 0 ||
        isAirport ||
        isSpaceport ||
        isMarina ||
        (isIntl && (zoom >= 0.0045 || (zoom >= 0.0018 && (city as { tier?: number }).tier === 3))) ||
        (isCore && !isIntl && zoom >= 0.14) ||
        (!isCore && zoom >= 0.065);
      if (showLabel) {
        const text = isIntl && city.country
          ? `${city.name.toUpperCase()} (${city.country.toUpperCase()})`
          : city.name.toUpperCase();
        const labelY = cy - (isAirport || isMarina || isSpaceport ? 15 : 8);
        ctx.font = isCore
          ? 'bold 10.5px Plus Jakarta Sans, sans-serif'
          : '600 9.5px Plus Jakarta Sans, sans-serif';
        if (isAirport || isMarina || isSpaceport) {
          const tw = ctx.measureText(text).width + 10;
          ctx.fillStyle = 'rgba(7, 16, 28, 0.9)';
          ctx.fillRect(cx - tw / 2, labelY - 10, tw, 13);
          ctx.strokeStyle = isSpaceport
            ? 'rgba(192, 132, 252, 0.7)'
            : isAirport
              ? 'rgba(56, 189, 248, 0.55)'
              : 'rgba(34, 211, 238, 0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx - tw / 2, labelY - 10, tw, 13);
        }
        ctx.fillStyle = isSpaceport
          ? '#e9d5ff'
          : isAirport
            ? '#bae6fd'
            : isMarina
              ? '#a5f3fc'
              : isCore
                ? 'rgba(255, 255, 255, 0.96)'
                : 'rgba(226, 232, 240, 0.85)';
        ctx.fillText(text, cx, labelY);
      }
    }

    // 14. Active GPS Waypoint
    if (showOverlayEntities && hud.minimap.waypoint) {
      const wx = toMapX(hud.minimap.waypoint.x);
      const wy = toMapY(hud.minimap.waypoint.z);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 9);
      ctx.lineTo(wx + 9, wy);
      ctx.lineTo(wx, wy + 9);
      ctx.lineTo(wx - 9, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 15. Player Arrow Marker
    if (showOverlayEntities) {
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
    }

    // 16. Tactile Compass Rose (top-left) & Scale Bar (top-left under compass)
    ctx.save();
    ctx.fillStyle = 'rgba(16, 18, 24, 0.86)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(30, 30, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(30, 18);
    ctx.lineTo(34, 29);
    ctx.lineTo(30, 26);
    ctx.lineTo(26, 29);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 30, 41);

    const scaleMeters = zoom > 0.45 ? 100 : zoom > 0.14 ? 500 : zoom > 0.03 ? 2000 : zoom > 0.008 ? 10000 : zoom > 0.003 ? 50000 : 100000;
    const scalePx = scaleMeters * zoom;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(56, 36);
    ctx.lineTo(56, 40);
    ctx.lineTo(56 + scalePx, 40);
    ctx.lineTo(56 + scalePx, 36);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(scaleMeters >= 1000 ? `${scaleMeters / 1000} km` : `${scaleMeters} m`, 56, 31);
    ctx.restore();
  }, [hud, viewCenter, zoom, filterTab, atlasRealm, cityCatalog, size]);

  viewRef.current = { x: viewCenter.x, z: viewCenter.z, zoom };

  const clampZoom = (z: number) => Math.max(activeMinZoom, Math.min(MAX_ZOOM, z));

  /** Screen point (CSS px) -> world, for a given view. */
  const screenToWorld = (clientX: number, clientY: number, view = viewRef.current) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const px = clientX - (rect?.left ?? 0);
    const py = clientY - (rect?.top ?? 0);
    return { x: view.x + (px - size.w / 2) / view.zoom, z: view.z + (py - size.h / 2) / view.zoom };
  };

  /** Zoom so the world point under (clientX, clientY) stays under the finger / cursor. */
  const zoomAround = (clientX: number, clientY: number, nextZoom: number, anchor?: { x: number; z: number }) => {
    const z = clampZoom(nextZoom);
    const w = anchor ?? screenToWorld(clientX, clientY);
    const rect = canvasRef.current?.getBoundingClientRect();
    const px = clientX - (rect?.left ?? 0);
    const py = clientY - (rect?.top ?? 0);
    const next = clampView(w.x - (px - size.w / 2) / z, w.z - (py - size.h / 2) / z);
    viewRef.current = { ...next, zoom: z };
    setZoom(z);
    setViewCenter(next);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()];
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const w = screenToWorld(midX, midY);
      pinchRef.current = { dist: Math.hypot(p1.x - p2.x, p1.y - p2.y), zoom: viewRef.current.zoom, midX, midY, worldX: w.x, worldZ: w.z };
      dragStateRef.current.active = false;
      dragStateRef.current.moved = true;
      return;
    }
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startViewX: viewRef.current.x,
      startViewZ: viewRef.current.z,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse') setHoverWorld(screenToWorld(e.clientX, e.clientY));
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pinch = pinchRef.current;
    if (pinch && pointers.current.size >= 2) {
      const [p1, p2] = [...pointers.current.values()];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      zoomAround(midX, midY, pinch.zoom * (dist / Math.max(1, pinch.dist)), { x: pinch.worldX, z: pinch.worldZ });
      return;
    }

    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;
    if (Math.hypot(dxPx, dyPx) > 6) drag.moved = true;
    const next = clampView(drag.startViewX - dxPx / viewRef.current.zoom, drag.startViewZ - dyPx / viewRef.current.zoom);
    viewRef.current = { ...viewRef.current, ...next };
    setViewCenter(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    pointers.current.delete(e.pointerId);
    try {
      canvas?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (pointers.current.size < 2) pinchRef.current = null;
    const drag = dragStateRef.current;
    if (pointers.current.size === 1) {
      // one finger left after a pinch: continue as a pan from here
      const [id, p] = [...pointers.current.entries()][0];
      dragStateRef.current = { active: true, pointerId: id, startX: p.x, startY: p.y, startViewX: viewRef.current.x, startViewZ: viewRef.current.z, moved: true };
      return;
    }
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    if (!drag.moved) {
      const now = performance.now();
      if (now - lastTapRef.current < 300) {
        // double tap: zoom in where you tapped
        lastTapRef.current = 0;
        zoomAround(e.clientX, e.clientY, viewRef.current.zoom * 2.2);
        return;
      }
      lastTapRef.current = now;
      const worldPt = screenToWorld(e.clientX, e.clientY);
      onSetWaypoint(
        Math.max(activeBounds.minX, Math.min(activeBounds.maxX, worldPt.x)),
        Math.max(activeBounds.minZ, Math.min(activeBounds.maxZ, worldPt.z)),
      );
    }
  };

  // Mouse wheel / trackpad pinch: zoom toward the cursor (non-passive so the page doesn't zoom)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022));
      zoomAround(e.clientX, e.clientY, viewRef.current.zoom * factor);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, atlasRealm]);

  const hoverDistanceMeters = hoverWorld
    ? Math.round(Math.hypot(hoverWorld.x - hud.minimap.playerX, hoverWorld.z - hud.minimap.playerZ))
    : null;

  const fmtKm = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${m} m`);
  const chip = 'px-3 py-2 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors';
  const roundBtn =
    'w-11 h-11 rounded-full bg-[#101218]/90 hover:bg-[#1e222e] border border-white/20 text-white flex items-center justify-center cursor-pointer shadow-lg backdrop-blur-sm';

  return (
    <div
      className="absolute inset-0 z-40 bg-[#07101c] pointer-events-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Open World Interactive Map"
    >
      {/* Full-screen map */}
      <div ref={wrapRef} className="absolute inset-0">
        <canvas
          ref={canvasRef}
          data-testid="world-map-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => setHoverWorld(null)}
          style={{ width: size.w, height: size.h }}
          className="block cursor-grab active:cursor-grabbing touch-none"
        />
      </div>

      {/* Top bar: title + search + close */}
      <div className="absolute top-0 inset-x-0 p-2 sm:p-3 pt-[max(8px,env(safe-area-inset-top))] flex items-start gap-2 pointer-events-none">
        <div className="pointer-events-auto hidden md:flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#101218]/88 border border-white/12 backdrop-blur-sm shadow-lg">
          <GameEmblem className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-lg tracking-wider text-white leading-none">WORLD MAP</div>
            <div className="text-[11px] text-amber-300 truncate max-w-[220px]">{hud.district} · {hud.country}</div>
          </div>
        </div>

        <div className="pointer-events-auto relative flex-1 max-w-xl">
          <div className="flex items-center gap-2 px-3 h-11 rounded-full bg-[#101218]/92 border border-white/15 backdrop-blur-sm shadow-lg">
            <Search className="w-4 h-4 text-stone-400 shrink-0" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              onFocus={() => setPanelOpen(true)}
              placeholder={atlasRealm === 'moon' ? 'Search the Moon' : 'Search cities & countries'}
              className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-stone-400 focus:outline-none"
            />
            {cityQuery && (
              <button type="button" aria-label="Clear search" onClick={() => setCityQuery('')} className="text-stone-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {panelOpen && (cityQuery.trim() || filterTab !== 'all') && (
            <div className="absolute left-0 right-0 mt-1.5 max-h-[52dvh] overflow-y-auto rounded-2xl bg-[#101218]/96 border border-white/12 shadow-2xl backdrop-blur-sm p-1">
              {filteredCities.slice(0, 40).map((city) => {
                const d = Math.round(Math.hypot(city.x - hud.minimap.playerX, city.z - hud.minimap.playerZ));
                return (
                  <div key={city.id} className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white/5">
                    <button
                      type="button"
                      onClick={() => {
                        focusLocation(city.x, city.z, Math.max(zoom, 0.12));
                        setPanelOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-white truncate">
                        {city.isSpaceport && <Rocket className="w-3.5 h-3.5 inline mr-1 text-violet-300" />}
                        {city.name}
                      </div>
                      <div className="text-[11px] text-stone-400 truncate">
                        {(city.country ?? 'Ghana')} · {fmtKm(d)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetWaypoint(city.x, city.z)}
                      className="px-2.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/50 text-amber-300 text-[11px] font-bold cursor-pointer"
                    >
                      GPS
                    </button>
                    <button
                      type="button"
                      onClick={() => onFastTravel(city.id)}
                      className="px-2.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Go
                    </button>
                  </div>
                );
              })}
              {filteredCities.length === 0 && <div className="px-3 py-3 text-sm text-stone-400">No places match.</div>}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Map"
          className="pointer-events-auto ml-auto w-11 h-11 rounded-full bg-amber-400 hover:bg-amber-300 text-zinc-950 flex items-center justify-center cursor-pointer shadow-lg shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Right rail: zoom, locate, fit, Earth / Moon */}
      <div className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2 pointer-events-auto">
        <button type="button" aria-label="Zoom in map" onClick={() => zoomAround(size.w / 2 + (canvasRef.current?.getBoundingClientRect().left ?? 0), size.h / 2 + (canvasRef.current?.getBoundingClientRect().top ?? 0), zoom * 1.6)} className={roundBtn}>
          <Plus className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Zoom out map" onClick={() => zoomAround(size.w / 2 + (canvasRef.current?.getBoundingClientRect().left ?? 0), size.h / 2 + (canvasRef.current?.getBoundingClientRect().top ?? 0), zoom / 1.6)} className={roundBtn}>
          <Minus className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Center map on player"
          onClick={() => focusLocation(hud.minimap.playerX, hud.minimap.playerZ, Math.max(zoom, 0.2))}
          className={`${roundBtn} text-sky-300`}
        >
          <Crosshair className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Fit entire open world" onClick={() => focusLocation(0, 0, activeMinZoom)} className={`${roundBtn} text-amber-300`}>
          <Globe className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label={atlasRealm === 'earth' ? 'Show Moon map' : 'Show Earth map'}
          onClick={() => {
            const next = atlasRealm === 'earth' ? 'moon' : 'earth';
            setAtlasRealm(next);
            setFilterTab('all');
            setViewCenter({ x: 0, z: 0 });
            setZoom(next === 'moon' ? 0.24 : 0.032);
          }}
          className={`${roundBtn} text-[10px] font-black ${atlasRealm === 'moon' ? 'text-violet-300' : 'text-stone-200'}`}
        >
          {atlasRealm === 'earth' ? 'MOON' : 'EARTH'}
        </button>
      </div>

      {/* Bottom: categories + space travel + legend */}
      <div className="absolute bottom-0 inset-x-0 p-2 sm:p-3 pb-[max(8px,env(safe-area-inset-bottom))] flex flex-col gap-2 pointer-events-none">
        {hoverWorld && hoverDistanceMeters !== null && (
          <div className="self-center px-3 py-1 rounded-full bg-[#101218]/90 border border-white/15 text-[11px] font-mono-tabular text-stone-200 hidden sm:block">
            {fmtKm(hoverDistanceMeters)} away · click to set GPS
          </div>
        )}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-14">
          {atlasRealm === 'earth' &&
            ([
              { id: 'all', label: 'All' },
              { id: 'countries', label: 'Countries' },
              { id: 'spaceports', label: 'Spaceports' },
              { id: 'airports', label: 'Airports' },
              { id: 'marinas', label: 'Marinas' },
              { id: 'shops', label: 'Shops' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filterTab === tab.id}
                onClick={() => {
                  setFilterTab(tab.id);
                  setPanelOpen(tab.id !== 'all');
                  if (tab.id === 'airports') focusLocation(480, -30, 0.34);
                  else if (tab.id === 'marinas') focusLocation(225, -30, 0.36);
                  else if (tab.id === 'countries') focusLocation(0, 0, MIN_ZOOM_EARTH);
                }}
                className={`${chip} ${
                  filterTab === tab.id ? 'bg-amber-400 border-amber-200 text-slate-950' : 'bg-[#101218]/90 border-white/15 text-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          <span className="w-px h-6 bg-white/15 shrink-0 mx-1" />
          <button type="button" onClick={() => onTravelSpace('iss')} className={`${chip} bg-sky-500/20 border-sky-400/50 text-sky-200 flex items-center gap-1`}>
            <Orbit className="w-3.5 h-3.5" /> ISS
          </button>
          <button
            type="button"
            onClick={() => onTravelSpace('moon', 'moon-tranquility')}
            className={`${chip} bg-violet-500/20 border-violet-400/50 text-violet-200 flex items-center gap-1`}
          >
            <Rocket className="w-3.5 h-3.5" /> Fly to the Moon
          </button>
          {hud.realm !== 'earth' && (
            <button type="button" onClick={() => onTravelSpace('earth')} className={`${chip} bg-amber-400 border-amber-200 text-slate-950 flex items-center gap-1`}>
              <Globe className="w-3.5 h-3.5" /> Return to Earth
            </button>
          )}
          <span className="w-px h-6 bg-white/15 shrink-0 mx-1" />
          <span className="flex items-center gap-3 px-3 py-2 rounded-full bg-[#101218]/80 border border-white/10 text-[11px] text-stone-300 shrink-0">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400" /> You</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-300" /> GPS</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Enemy</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-400" /> Spaceport</span>
            <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-amber-400" /> Tap to set GPS · pinch to zoom</span>
          </span>
        </div>
      </div>
    </div>
  );
};
