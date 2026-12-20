import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, Crosshair, Globe, MapPin, Minus, Navigation, Orbit, Plane, Plus, Rocket, Search, X } from 'lucide-react';
import openWorldLogo from '../assets/images/open_world_logo_1796998019595.jpg';
import type { HudSnapshot, WorldRealm } from '../game/types';
import { MOON_BOUNDS, MOON_CITIES, MOON_ROADS, ROAD_SEGMENTS, WORLD_BOUNDS, WORLD_CITIES } from '../game/worldLogic';
import { EARTH_LANDMASSES, HOME_REGION_BOX } from '../game/earthGeo';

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
const MIN_ZOOM_EARTH = 0.0021; // Fits the whole real-geography Earth (~380 km across) on screen
const MIN_ZOOM_MOON = 0.16;   // Fits full 2,800m Moon colony expanse
const MAX_ZOOM = 1.45;  // City block runway & pier zoom

const AIRPORT_RUNWAYS = [
  { id: 'kotoka-airport', label: 'KOTOKA INT. (ACCRA)', x: 480, z: -30, length: 300, width: 30 },
  { id: 'kumasi-airport', label: 'KUMASI AIRPORT', x: -560, z: 140, length: 240, width: 26 },
  { id: 'tamale-airport', label: 'TAMALE AIRPORT', x: -260, z: -560, length: 240, width: 26 },
];

const MARINA_DOCKS = [
  { id: 'volta-marina', label: 'VOLTA BOAT MARINA', x: 215, z: -30 },
  { id: 'tema', label: 'TEMA HARBOR', x: 430, z: 330 },
  { id: 'takoradi', label: 'TAKORADI PORT', x: -340, z: 420 },
  { id: 'cape-coast', label: 'CAPE COAST LANDING', x: -3400, z: 3200 },
];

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

    const width = MAP_WIDTH;
    const height = MAP_HEIGHT;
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

      // 2. Ghana home region biome belts (clipped to the home region)
      const hb = HOME_REGION_BOX;
      ctx.save();
      ctx.beginPath();
      ctx.rect(toMapX(hb.minX - 700), toMapY(hb.minZ - 700), (hb.maxX - hb.minX + 1400) * zoom, (hb.maxZ - hb.minZ + 1400) * zoom);
      ctx.clip();
      ctx.fillStyle = '#53301c'; // Northern Savanna
      ctx.fillRect(toMapX(hb.minX - 700), toMapY(hb.minZ - 700), (hb.maxX - hb.minX + 1400) * zoom, (-1800 - hb.minZ + 700) * zoom);
      ctx.fillStyle = '#1b432a'; // Central Forest Belt
      ctx.fillRect(toMapX(hb.minX - 700), toMapY(-1800), (265 - hb.minX + 700) * zoom, (hb.maxZ + 700 + 1800) * zoom);
      ctx.fillStyle = '#205032'; // Eastern / Aburi Highlands
      ctx.fillRect(toMapX(265), toMapY(-1800), (hb.maxX + 700 - 265) * zoom, (hb.maxZ + 700 + 1800) * zoom);
      ctx.fillStyle = '#213042'; // Southern Coastal Belt
      ctx.fillRect(toMapX(hb.minX - 700), toMapY(1400), (hb.maxX - hb.minX + 1400) * zoom, (hb.maxZ + 700 - 1400) * zoom);
      ctx.restore();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(toMapX(hb.minX), toMapY(hb.minZ), (hb.maxX - hb.minX) * zoom, (hb.maxZ - hb.minZ) * zoom);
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
    const gridStep = zoom > 0.35 ? 250 : zoom > 0.12 ? 500 : zoom > 0.03 ? 1500 : zoom > 0.008 ? 10000 : 30000;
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
      for (let wz = -6500; wz <= 6500; wz += 140) {
        const wx = 245 + Math.sin(wz * 0.008) * 32;
        if (wz === -6500) ctx.moveTo(toMapX(wx), toMapY(wz));
        else ctx.lineTo(toMapX(wx), toMapY(wz));
      }
      ctx.stroke();

      ctx.strokeStyle = '#0891b2';
      ctx.lineWidth = Math.max(2.2, 34 * zoom);
      ctx.beginPath();
      for (let wz = -6500; wz <= 6500; wz += 140) {
        const wx = 245 + Math.sin(wz * 0.008) * 32;
        if (wz === -6500) ctx.moveTo(toMapX(wx), toMapY(wz));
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
        (isIntl && (zoom >= 0.0065 || (zoom >= 0.0035 && (city as { tier?: number }).tier === 3))) ||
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

    const scaleMeters = zoom > 0.45 ? 100 : zoom > 0.14 ? 500 : zoom > 0.03 ? 2000 : zoom > 0.008 ? 10000 : 50000;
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
  }, [hud, viewCenter, zoom, filterTab, atlasRealm, cityCatalog]);

  const canvasToWorld = (clientX: number, clientY: number, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / Math.max(1, rect.width)) * MAP_WIDTH;
    const py = ((clientY - rect.top) / Math.max(1, rect.height)) * MAP_HEIGHT;
    return {
      x: Math.max(activeBounds.minX, Math.min(activeBounds.maxX, viewCenter.x + (px - MAP_WIDTH / 2) / zoom)),
      z: Math.max(activeBounds.minZ, Math.min(activeBounds.maxZ, viewCenter.z + (py - MAP_HEIGHT / 2) / zoom)),
    };
  };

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
    const canvas = canvasRef.current;
    if (!canvas) return;
    setHoverWorld(canvasToWorld(e.clientX, e.clientY, canvas));

    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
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
      const worldPt = canvasToWorld(e.clientX, e.clientY, canvas);
      onSetWaypoint(worldPt.x, worldPt.z);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => Math.max(activeMinZoom, Math.min(MAX_ZOOM, z * factor)));
  };

  const hoverDistanceMeters = hoverWorld
    ? Math.round(Math.hypot(hoverWorld.x - hud.minimap.playerX, hoverWorld.z - hud.minimap.playerZ))
    : null;

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#090a0e]/94 pointer-events-auto p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Open World Interactive Map"
    >
      <div className="w-full max-w-4xl p-4 sm:p-5 rounded-2xl bg-[#12141b] border border-amber-400/25 shadow-2xl flex flex-col gap-3 max-h-[94dvh] overflow-y-auto touch-pan-y overscroll-contain">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={openWorldLogo}
              alt="Open World crest"
              className="w-10 h-10 rounded-lg object-cover border border-amber-400/50 shrink-0 hidden sm:block"
            />
            <div className="min-w-0">
              <h2 className="font-display text-2xl md:text-3xl tracking-wider text-white truncate">
                GALACTIC &amp; GLOBAL ATLAS
              </h2>
              <p className="text-xs text-stone-300 truncate">
                <span className="text-amber-400 font-semibold">{hud.district} · {hud.country}</span> · {WORLD_CITIES.length} Earth Cities · ISS Orbit · {MOON_CITIES.length} Moon Colonies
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

        {/* Direct Space & Planetary Transit Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-[#0d1018] border border-violet-400/30">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300 px-1.5 flex items-center gap-1">
              <Rocket className="w-3.5 h-3.5" />
              <span>Space Transit:</span>
            </span>
            <button
              type="button"
              onClick={() => onTravelSpace('iss')}
              className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-400 hover:text-slate-950 border border-sky-400/45 text-sky-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Orbit className="w-3.5 h-3.5" />
              <span>ISS Space Station</span>
            </button>
            <button
              type="button"
              onClick={() => onTravelSpace('moon', 'moon-tranquility')}
              className="px-2.5 py-1 rounded bg-violet-500/20 hover:bg-violet-400 hover:text-slate-950 border border-violet-400/45 text-violet-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>Moon Colony</span>
            </button>
            <button
              type="button"
              onClick={() => onTravelSpace('moon', 'moon-xenon')}
              className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-400 hover:text-slate-950 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Xenon Alien Citadel</span>
            </button>
            {hud.realm !== 'earth' && (
              <button
                type="button"
                onClick={() => onTravelSpace('earth')}
                className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Return to Earth</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setAtlasRealm('earth');
                setFilterTab('all');
                setViewCenter({ x: 0, z: 0 });
                setZoom(0.032);
              }}
              className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                atlasRealm === 'earth'
                  ? 'bg-amber-400 border-amber-200 text-slate-950'
                  : 'bg-[#181b24] border-white/15 text-stone-300'
              }`}
            >
              Earth Map
            </button>
            <button
              type="button"
              onClick={() => {
                setAtlasRealm('moon');
                setFilterTab('all');
                setViewCenter({ x: 0, z: 0 });
                setZoom(0.24);
              }}
              className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                atlasRealm === 'moon'
                  ? 'bg-violet-400 border-violet-200 text-slate-950'
                  : 'bg-[#181b24] border-white/15 text-stone-300'
              }`}
            >
              Moon Map
            </button>
          </div>
        </div>

        {/* Category Filter Tabs + Search */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Map categories">
              {(
                atlasRealm === 'earth'
                  ? ([
                      { id: 'all', label: 'All Earth' },
                      { id: 'countries', label: 'World Countries' },
                      { id: 'spaceports', label: 'Spaceports' },
                      { id: 'airports', label: 'Airports' },
                      { id: 'marinas', label: 'Marinas' },
                      { id: 'shops', label: 'Shops' },
                    ] as const)
                  : ([{ id: 'all', label: 'All Moon Colonies' }] as const)
              ).map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setFilterTab(tab.id);
                      if (tab.id === 'airports') focusLocation(480, -30, 0.34);
                      else if (tab.id === 'marinas') focusLocation(225, -30, 0.36);
                      else if (tab.id === 'countries') focusLocation(0, 0, MIN_ZOOM_EARTH);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-amber-400 border-amber-200 text-slate-950'
                        : 'bg-[#181b24] border-white/12 text-stone-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {atlasRealm === 'earth' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => focusLocation(560, -245, 0.45)}
                  className="px-2 py-1 rounded bg-violet-500/15 hover:bg-violet-500/30 border border-violet-400/45 text-violet-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Rocket className="w-3 h-3" />
                  <span>Spaceport</span>
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(480, -30, 0.48)}
                  className="px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/30 border border-sky-400/45 text-sky-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plane className="w-3 h-3" />
                  <span>Kotoka</span>
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(225, -30, 0.48)}
                  className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Anchor className="w-3 h-3" />
                  <span>Marina</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder={
                  atlasRealm === 'moon'
                    ? 'Search Moon colonies, Bio-Domes & Xenon Alien Citadel...'
                    : `Fast Travel — Search countries (USA, UK, Japan, Nigeria, France...), spaceports, or ${WORLD_CITIES.length} cities...`
                }
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0d0f15] border border-white/15 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-400"
              />
            </div>
            <span className="text-[11px] font-mono-tabular text-stone-400 shrink-0">
              {filteredCities.length}/{cityCatalog.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
              <Navigation className="w-3 h-3 text-amber-400" />
            </span>
            {filteredCities.map((city) => {
              const isAirport = city.id.includes('airport');
              const isSpaceport = Boolean(city.isSpaceport);
              const isMarina = city.id === 'volta-marina';
              const showCountry = atlasRealm === 'earth' && (city.country ?? 'Ghana') !== 'Ghana';
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => onFastTravel(city.id)}
                  className={`px-2.5 py-1 rounded border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1 ${
                    isSpaceport
                      ? 'bg-violet-500/20 hover:bg-violet-400 hover:text-slate-950 border-violet-400/55 text-violet-200'
                      : isAirport
                        ? 'bg-sky-500/15 hover:bg-sky-400 hover:text-slate-950 border-sky-400/45 text-sky-200'
                        : isMarina
                          ? 'bg-cyan-500/15 hover:bg-cyan-400 hover:text-slate-950 border-cyan-400/45 text-cyan-200'
                          : 'bg-[#181b24] hover:bg-amber-400 hover:text-zinc-950 border-white/12 text-stone-100'
                  }`}
                >
                  {isSpaceport && <Rocket className="w-3 h-3 shrink-0" />}
                  {!isSpaceport && isAirport && <Plane className="w-3 h-3 shrink-0" />}
                  {isMarina && <Anchor className="w-3 h-3 shrink-0" />}
                  <span>
                    {city.name}
                    {showCountry ? ` · ${city.country}` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Movable Interactive Canvas */}
        <div className="relative w-full aspect-[16/9] max-h-[420px] rounded-xl overflow-hidden border-2 border-amber-400/25 bg-[#0d0f15] shadow-inner flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => setHoverWorld(null)}
            onWheel={handleWheel}
            className="w-full h-full object-fill cursor-grab active:cursor-grabbing touch-none"
          />

          {/* GPS Cursor Coordinate & Distance Readout */}
          {hoverWorld && hoverDistanceMeters !== null && (
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded bg-[#101218]/90 border border-white/15 text-[10px] font-mono-tabular text-stone-200 pointer-events-none hidden sm:flex items-center gap-2">
              <span>X {Math.round(hoverWorld.x)} · Z {Math.round(hoverWorld.z)}</span>
              <span className="text-amber-300">
                {hoverDistanceMeters >= 1000
                  ? `${(hoverDistanceMeters / 1000).toFixed(1)} km away`
                  : `${hoverDistanceMeters} m away`}
              </span>
            </div>
          )}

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
              onClick={() => setZoom((z) => Math.max(activeMinZoom, z / 1.45))}
              className="w-8 h-8 rounded-lg bg-[#101218]/92 hover:bg-[#1e222e] border border-white/20 text-white flex items-center justify-center cursor-pointer shadow"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Center map on player"
              title="Center on Me"
              onClick={() => focusLocation(hud.minimap.playerX, hud.minimap.playerZ, 0.28)}
              className="w-8 h-8 rounded-lg bg-[#101218]/92 hover:bg-amber-400 hover:text-zinc-950 border border-white/20 text-amber-300 flex items-center justify-center cursor-pointer shadow"
            >
              <Crosshair className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Fit entire open world"
              title="Fit Entire Map"
              onClick={() => focusLocation(0, 0, activeMinZoom)}
              className="px-1.5 py-1 rounded-lg bg-[#101218]/92 hover:bg-amber-400 hover:text-zinc-950 border border-white/20 text-amber-300 text-[10px] font-bold cursor-pointer shadow"
            >
              ALL
            </button>
          </div>

          <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:right-auto px-2.5 py-1 rounded bg-[#101218]/92 border border-white/15 text-[10px] text-stone-200 flex flex-wrap items-center gap-2.5 pointer-events-none">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400 inline-block" /> You</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-400 inline-block" /> Spaceports</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-200 inline-block" /> Planes</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-cyan-300 inline-block" /> Boats</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Enemy</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-300 inline-block" /> GPS</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-stone-300">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>Click any country, spaceport, airport, or Moon settlement to travel · Click Space Transit to launch</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold cursor-pointer shrink-0"
          >
            Resume Game
          </button>
        </div>
      </div>
    </div>
  );
};
