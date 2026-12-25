import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Globe, MapPin, Minus, Orbit, Plane, Plus, Rocket, Search, X } from 'lucide-react';
import { CITY_PLANS, HIGHWAY_EDGES } from '../game/roadNet';
import type { BuildingCollider, RoadSegment } from '../game/types';
import { allAirports } from '../game/airline';
import { GameEmblem } from './GameLogo';
import type { HudSnapshot, WorldRealm } from '../game/types';
import { MOON_BOUNDS, MOON_CITIES, MOON_ROADS, createWorldBuildings, roadsWithin, WORLD_BOUNDS, WORLD_CITIES } from '../game/worldLogic';
import { EARTH_LANDMASSES, RIVER_COURSES, HOME_REGION_BOX, relocateCorePoint } from '../game/earthGeo';
import { countryOutlinesWorld } from '../game/borders';
import { LAKES, PEAKS, biomeAt } from '../game/biomes';

const COUNTRY_OUTLINES = countryOutlinesWorld();
/** One name per country, in the middle of its largest piece. */
const COUNTRY_LABELS = COUNTRY_OUTLINES.map((c) => {
  let best = { name: c.name, x: 0, z: 0, w: 0 };
  for (const ring of c.rings) {
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    if (x1 - x0 > best.w) best = { name: c.name, x: (x0 + x1) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, w: x1 - x0 };
  }
  return best;
}).sort((p, q) => q.w - p.w);

interface InteractiveMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (cityId: string) => void;
  onTravelSpace: (dest: WorldRealm, cityId?: string) => void;
  onSetWaypoint: (x: number, z: number) => void;
  /** Route to the nearest airport and book a flight to this city. */
  onPlanFlight?: (cityId: string) => void;
}

type MapFilterTab = 'all' | 'countries' | 'spaceports' | 'airports' | 'marinas' | 'shops';

const MAP_WIDTH = 920;
const MAP_HEIGHT = 520;
const MIN_ZOOM_EARTH = 0.00105; // Fits the whole true-scale Earth (~720 km across) on screen
const MIN_ZOOM_MOON = 0.16;   // Fits full 2,800m Moon colony expanse
const MAX_ZOOM = 1.45;  // City block runway & pier zoom

const at = <T extends { x: number; z: number }>(o: T): T => ({ ...o, ...relocateCorePoint(o.x, o.z) });
// Every airport in the world: runway centre, direction and the departures desk
let MAP_BUILDINGS: BuildingCollider[] | null = null;
/** Footprints for the close-up map, made once when first needed. */
const GROUND: Record<string, [number, number, number]> = {
  ice: [196, 208, 214],
  tundra: [104, 112, 100],
  boreal: [42, 74, 58],
  temperate: [62, 92, 56],
  mediterranean: [104, 108, 62],
  steppe: [126, 116, 72],
  desert: [158, 132, 86],
  redDesert: [150, 104, 68],
  savanna: [116, 112, 58],
  rainforest: [32, 74, 42],
};
let groundCanvas: HTMLCanvasElement | null = null;
/** The world's climate painted once, half a degree to the pixel, to lay under the map. */
function mapGround(): HTMLCanvasElement {
  if (groundCanvas) return groundCanvas;
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 320;
  const g = c.getContext('2d')!;
  const img = g.createImageData(720, 320);
  for (let y = 0; y < 320; y++) {
    for (let x = 0; x < 720; x++) {
      // wobble the climate zones so that they do not end in straight lines
      const lat = 85 - y / 2 + Math.sin(x * 0.11 + y * 0.05) * 1.1 + Math.sin(x * 0.31) * 0.6;
      const lon = -180 + x / 2 + Math.sin(y * 0.13 + x * 0.04) * 1.2;
      const col = GROUND[biomeAt(lat, lon)] ?? GROUND.temperate;
      const n = 0.9 + 0.16 * Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 0.5 + Math.sin(x * 0.7 + y * 0.9) * 0.5);
      const i = (y * 720 + x) * 4;
      for (let k = 0; k < 3; k++) img.data[i + k] = col[k] * n * 0.82;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return (groundCanvas = c);
}

const mapBuildings = () => (MAP_BUILDINGS ??= createWorldBuildings());

const AIRPORT_RUNWAYS = allAirports().map((ap) => ({
  id: ap.id,
  cityName: ap.city,
  label: ap.name.toUpperCase(),
  x: ap.x + Math.sin(ap.heading) * ap.length * 0.5,
  z: ap.z + Math.cos(ap.heading) * ap.length * 0.5,
  heading: ap.heading,
  length: ap.length,
  width: 45,
  deskX: ap.deskX,
  deskZ: ap.deskZ,
}));
const AIRPORT_CITY_NAMES = new Set(AIRPORT_RUNWAYS.map((a) => a.cityName));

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
  onPlanFlight,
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
        if (filterTab === 'airports' && !AIRPORT_CITY_NAMES.has(c.name)) return false;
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
      ctx.strokeStyle = 'rgba(214, 226, 200, 0.5)';
      ctx.lineWidth = 1;
      const relief = mapGround();
      const coast = new Path2D();
      for (const land of EARTH_LANDMASSES) {
        land.ring.forEach(([lx, lz], k) => {
          if (k === 0) coast.moveTo(toMapX(lx), toMapY(lz));
          else coast.lineTo(toMapX(lx), toMapY(lz));
        });
        coast.closePath();
      }
      // Land in its natural colours: forest, savanna, desert, tundra, ice
      ctx.save();
      ctx.clip(coast);
      ctx.fillStyle = '#2f4a33';
      ctx.fillRect(0, 0, width, height);
      const gx = toMapX((-180 + 0.197) * 2000);
      const gy = toMapY((5.556 - 85) * 2000);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(relief, gx, gy, 360 * 2000 * zoom, 160 * 2000 * zoom);
      ctx.restore();
      ctx.stroke(coast);
      // Lakes, rivers and summits
      ctx.fillStyle = '#123a5c';
      for (const k of LAKES) {
        ctx.beginPath();
        ctx.ellipse(toMapX((k.lon + 0.197) * 2000), toMapY(-(k.lat - 5.556) * 2000), k.rLon * 2000 * zoom, k.rLat * 2000 * zoom, k.rot, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#2f78ad';
      ctx.lineJoin = 'round';
      for (const r of RIVER_COURSES) {
        ctx.lineWidth = Math.max(zoom > 0.0012 ? 1.2 : 0.7, r.half * 2 * zoom);
        ctx.beginPath();
        r.pts.forEach(([x, z], k) => (k ? ctx.lineTo(toMapX(x), toMapY(z)) : ctx.moveTo(toMapX(x), toMapY(z))));
        ctx.stroke();
      }
      if (zoom > 0.004) {
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        for (const k of PEAKS) {
          const px = toMapX((k.lon + 0.197) * 2000);
          const py = toMapY(-(k.lat - 5.556) * 2000);
          if (px < -60 || py < -20 || px > width + 60 || py > height + 20) continue;
          ctx.fillStyle = k.volcano ? '#e2703a' : '#e8ecef';
          ctx.beginPath();
          ctx.moveTo(px, py - 7);
          ctx.lineTo(px + 6, py + 4);
          ctx.lineTo(px - 6, py + 4);
          ctx.fill();
          ctx.fillStyle = 'rgba(240,244,248,0.9)';
          ctx.fillText(k.name, px, py + 17);
        }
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

    // 4. Built-up areas
    for (const city of cityCatalog) {
      const cx = toMapX(city.x);
      const cy = toMapY(city.z);
      const reach = 300 * zoom + 20;
      if (cx < -reach || cx > width + reach || cy < -reach || cy > height + reach) continue;
      const plan = atlasRealm === 'earth' ? CITY_PLANS.get(city.id) : undefined;
      if (plan && zoom > 0.012) {
        // the town spreads a little beyond its streets
        ctx.fillStyle = city.isTown ? 'rgba(203, 213, 225, 0.13)' : 'rgba(203, 213, 225, 0.18)';
        const grow = city.isTown ? 1.45 : 1.95;
        ctx.beginPath();
        plan.loop.forEach(([lx, lz], k) => {
          const px = toMapX(city.x + (lx - city.x) * grow);
          const py = toMapY(city.z + (lz - city.z) * grow);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        continue;
      }
      if (city.isTown) continue;
      ctx.fillStyle = city.isSpaceport ? 'rgba(192, 132, 252, 0.22)' : 'rgba(255, 255, 255, 0.07)';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, 150 * zoom), 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Roads: highways from afar, then main streets, then every lane and building up close
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (atlasRealm === 'earth' && zoom < 0.05) {
      if (zoom > 0.0022) {
        const w = Math.max(0.7, Math.min(3.2, zoom * 110));
        const skip = zoom < 0.006 ? 6 : zoom < 0.015 ? 3 : 1;
        for (const pass of ['casing', 'core'] as const) {
          if (pass === 'casing' && zoom < 0.008) continue;
          ctx.strokeStyle = pass === 'casing' ? '#7c4a12' : zoom < 0.008 ? 'rgba(245, 185, 90, 0.6)' : '#f5b95a';
          ctx.lineWidth = pass === 'casing' ? w + 1.6 : w;
          ctx.beginPath();
          for (const e of HIGHWAY_EDGES) {
            const p0 = e.pts[0];
            const p1 = e.pts[e.pts.length - 1];
            const slack = e.len * 0.5 * zoom;
            const mx = toMapX((p0[0] + p1[0]) / 2);
            const my = toMapY((p0[1] + p1[1]) / 2);
            if (mx < -slack || mx > width + slack || my < -slack || my > height + slack) continue;
            ctx.moveTo(toMapX(p0[0]), toMapY(p0[1]));
            for (let k = skip; k < e.pts.length - 1; k += skip) ctx.lineTo(toMapX(e.pts[k][0]), toMapY(e.pts[k][1]));
            ctx.lineTo(toMapX(p1[0]), toMapY(p1[1]));
          }
          ctx.stroke();
        }
      }
    }
    if (atlasRealm === 'moon' || zoom >= 0.02) {
      const visible = atlasRealm === 'moon' ? MOON_ROADS : roadsWithin(viewCenter.x, viewCenter.z, Math.max(halfX, halfY) / zoom);
      const classes: Array<{ test: (r: RoadSegment) => boolean; casing: string; core: string; min: number }> =
        atlasRealm === 'moon'
          ? [{ test: () => true, casing: '#312e81', core: '#a5b4fc', min: 1.4 }]
          : [
              { test: (r) => r.width < 11, casing: '#28323f', core: '#8d9aab', min: 0.6 },
              { test: (r) => r.width >= 11 && !r.name.endsWith('Highway'), casing: '#28323f', core: '#e2e8f0', min: 1.1 },
              { test: (r) => zoom >= 0.05 && r.name.endsWith('Highway'), casing: '#7c4a12', core: '#f5b95a', min: 2 },
            ];
      if (zoom > 0.16 && atlasRealm === 'earth') {
        // Building footprints
        ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
        ctx.lineWidth = 0.6;
        const wx0 = viewCenter.x - halfX / zoom;
        const wx1 = viewCenter.x + halfX / zoom;
        const wz0 = viewCenter.z - halfY / zoom;
        const wz1 = viewCenter.z + halfY / zoom;
        ctx.beginPath();
        for (const b of mapBuildings()) {
          if (b.maxX < wx0 || b.minX > wx1 || b.maxZ < wz0 || b.minZ > wz1) continue;
          ctx.rect(toMapX(b.minX), toMapY(b.minZ), (b.maxX - b.minX) * zoom, (b.maxZ - b.minZ) * zoom);
        }
        ctx.fill();
        ctx.stroke();
      }
      for (const pass of ['casing', 'core'] as const) {
        for (const c of classes) {
          ctx.strokeStyle = pass === 'casing' ? c.casing : c.core;
          const byWidth = new Map<number, RoadSegment[]>();
          for (const r of visible) {
            if (!c.test(r)) continue;
            const list = byWidth.get(r.width);
            if (list) list.push(r);
            else byWidth.set(r.width, [r]);
          }
          for (const [w, list] of byWidth) {
            const px = Math.max(c.min, w * zoom * 0.8);
            ctx.lineWidth = pass === 'casing' ? px + 1.6 : px;
            ctx.beginPath();
            for (const r of list) {
              ctx.moveTo(toMapX(r.x1), toMapY(r.z1));
              ctx.lineTo(toMapX(r.x2), toMapY(r.z2));
            }
            ctx.stroke();
          }
        }
      }
    }

    // 6. Airports (Earth only): runway when close, a plane badge at the departures desk
    for (const ap of atlasRealm === 'earth' ? AIRPORT_RUNWAYS : []) {
      const highlighted = filterTab === 'airports';
      if (zoom < 0.006 && !highlighted) continue;
      const bx = toMapX(ap.deskX);
      const by = toMapY(ap.deskZ);
      if (bx < -160 || bx > width + 160 || by < -160 || by > height + 160) continue;
      ctx.save();
      if (zoom > 0.02) {
        const rx = toMapX(ap.x);
        const rz = toMapY(ap.z);
        ctx.translate(rx, rz);
        ctx.rotate(-ap.heading);
        const rwPx = Math.max(4, ap.width * zoom);
        const rlPx = Math.max(16, ap.length * zoom);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.fillRect(-rwPx / 2, -rlPx / 2, rwPx, rlPx);
        ctx.strokeRect(-rwPx / 2, -rlPx / 2, rwPx, rlPx);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = Math.max(0.8, rwPx * 0.08);
        ctx.setLineDash([Math.max(3, rlPx * 0.05), Math.max(3, rlPx * 0.05)]);
        ctx.beginPath();
        ctx.moveTo(0, -rlPx * 0.45);
        ctx.lineTo(0, rlPx * 0.45);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const r = highlighted || zoom > 0.02 ? 10 : 7;
      ctx.fillStyle = highlighted ? '#0284c7' : '#0c4a6e';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const k = r / 10;
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.moveTo(bx, by - 6 * k);
      ctx.lineTo(bx + 5 * k, by + 2 * k);
      ctx.lineTo(bx + 1.5 * k, by + 1.5 * k);
      ctx.lineTo(bx + 2 * k, by + 5 * k);
      ctx.lineTo(bx, by + 3.5 * k);
      ctx.lineTo(bx - 2 * k, by + 5 * k);
      ctx.lineTo(bx - 1.5 * k, by + 1.5 * k);
      ctx.lineTo(bx - 5 * k, by + 2 * k);
      ctx.closePath();
      ctx.fill();
      if (zoom > 0.05) {
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(2,6,23,0.85)';
        ctx.strokeText(ap.label, bx, by + r + 12);
        ctx.fillStyle = '#bae6fd';
        ctx.fillText(ap.label, bx, by + r + 12);
      }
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
    // Most important places first; a label is dropped when it would cover another
    const taken: Array<[number, number, number, number]> = [];
    const place = (x0: number, y0: number, x1: number, y1: number) => {
      if (taken.some((t) => x0 < t[2] && x1 > t[0] && y0 < t[3] && y1 > t[1])) return false;
      taken.push([x0, y0, x1, y1]);
      return true;
    };
    if (atlasRealm === 'earth' && zoom > 0.0016 && zoom < 0.02) {
      ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
      ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
      for (const c of COUNTRY_LABELS) {
        if (c.w * zoom < c.name.length * 7) continue;
        const x = toMapX(c.x);
        const y = toMapY(c.z);
        if (x < 0 || x > width || y < 0 || y > height) continue;
        const tw = ctx.measureText(c.name.toUpperCase()).width / 2 + 4;
        if (place(x - tw, y - 10, x + tw, y + 4)) ctx.fillText(c.name.toUpperCase(), x, y);
      }
    }
    const rank = (i: number) => {
      const c = cityCatalog[i];
      if (i === 0 || c.isSpaceport) return 0;
      if (c.isTown) return 4;
      if ((c.country ?? 'Ghana') === 'Ghana' && i >= 9) return 4;
      return 4 - (c.tier ?? 2);
    };
    const order = cityCatalog.map((_, i) => i).sort((p, q) => rank(p) - rank(q));
    for (const i of order) {
      const city = cityCatalog[i];
      const cx = toMapX(city.x);
      const cy = toMapY(city.z);
      if (cx < -60 || cx > width + 60 || cy < -60 || cy > height + 60) continue;
      const tag = city.id.includes('airport') || city.id === 'volta-marina' || Boolean(city.isSpaceport);
      const level = atlasRealm === 'moon' ? 0 : rank(i);
      // small towns appear as you zoom in
      if (level >= 4 && zoom < 0.007) continue;
      if (tag && !city.isSpaceport && zoom < 0.03) continue;
      if (!city.id.includes('airport') && city.id !== 'volta-marina') {
        ctx.fillStyle = city.isSpaceport ? '#c084fc' : level >= 4 ? 'rgba(226, 232, 240, 0.85)' : city.color;
        ctx.strokeStyle = 'rgba(7, 16, 28, 0.9)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, city.isSpaceport ? 5 : level >= 4 ? 2.4 : level === 1 ? 4.4 : 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      const show = level === 0 || (level === 1 && zoom >= 0.0018) || (level === 2 && zoom >= 0.003) || (level === 3 && zoom >= 0.005) || zoom >= 0.014;
      if (!show) continue;
      const text = tag ? city.name.toUpperCase() : city.name;
      ctx.font = level >= 4 ? '600 10px Plus Jakarta Sans, sans-serif' : `700 ${level <= 1 ? 13 : 11.5}px Plus Jakarta Sans, sans-serif`;
      const tw = ctx.measureText(text).width / 2 + 5;
      const ly = cy - (tag ? 15 : 8);
      if (!place(cx - tw, ly - 11, cx + tw, ly + 3)) continue;
      if (tag) {
        ctx.fillStyle = 'rgba(7, 16, 28, 0.9)';
        ctx.fillRect(cx - tw, ly - 10, tw * 2, 13);
      } else {
        ctx.strokeStyle = 'rgba(7, 16, 28, 0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(text, cx, ly);
      }
      ctx.fillStyle = city.isSpaceport ? '#e9d5ff' : tag ? '#bae6fd' : level >= 4 ? 'rgba(226, 232, 240, 0.88)' : '#ffffff';
      ctx.fillText(text, cx, ly);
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

  // Streets are true scale; between cities the map is shrunk (2 km of game per real degree),
  // so long distances are shown as the real-world figure.
  const fmtKm = (m: number) =>
    m >= 4000
      ? `${Math.round((m / 2000) * 111).toLocaleString()} km`
      : m >= 1000
        ? `${(m / 1000).toFixed(1)} km`
        : `${m} m`;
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
                    {onPlanFlight && atlasRealm === 'earth' && (
                      <button
                        type="button"
                        data-testid={`map-fly-${city.id}`}
                        onClick={() => onPlanFlight(city.id)}
                        title="Fly there: GPS to the nearest airport, then book a seat"
                        className="px-2.5 py-1.5 rounded-full bg-sky-400/15 border border-sky-400/60 text-sky-200 text-[11px] font-bold cursor-pointer flex items-center gap-1"
                      >
                        <Plane className="w-3 h-3" /> Fly
                      </button>
                    )}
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
                  if (tab.id === 'airports') focusLocation(hud.minimap.playerX, hud.minimap.playerZ, 0.012);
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
