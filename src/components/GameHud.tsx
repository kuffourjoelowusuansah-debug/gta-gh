import React, { useEffect, useRef } from 'react';
import { AirTripHud, LocationToast, SpaceFlightHud } from './SpaceFlightHud';
import { Camera, GraduationCap, Map as MapIcon, Pause, Radio, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { metres, money, placeName, plainCaps, SignArrow, WantedStars, WeaponIcon } from './ui';
import type { HudSnapshot, WeaponId, WorldRealm } from '../game/types';
import { MOON_ROADS, roadsWithin, WEAPON_ORDER, WEAPON_SPECS } from '../game/worldLogic';
import { EARTH_LANDMASSES, HOME_REGION_BOX } from '../game/earthGeo';

export type TouchModePref = 'auto' | 'on' | 'off';

interface GameHudProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  tutorialActive: boolean;
  onSelectWeapon: (id: WeaponId) => void;
  onToggleMap: () => void;
  onInteriorAction: (
    action: 'heal' | 'armor' | 'ammo' | 'weapons' | 'rob' | 'crack' | 'eat' | 'relax' | 'clearheat' | 'exit',
  ) => void;
  onTogglePause: () => void;
  onToggleTutorial: () => void;
  onCycleCamera: () => void;
  onToggleRadio: () => void;
  onCycleRadioStation: () => void;
  onToggleMute: () => void;
  onToggleSiren: () => void;
  onToggleHeadlights: () => void;
  onToggleAutoHold: () => void;
  onTriggerLanding: () => void;
  onHorn: () => void;
  onEnterExitVehicle: () => void;
  onUnlockTarget: () => void;
  onRespawn: () => void;
  onRetryMission?: () => void;
  onSkipCine?: () => void;
  onAirTripView?: () => void;
  onAirWarp?: (on: boolean) => void;
  onTravelSpace: (dest: WorldRealm, cityId?: string) => void;
  onLaunchRocket: (dest: WorldRealm) => void;
}

const MinimapRadar: React.FC<{
  minimap: HudSnapshot['minimap'];
  realm: WorldRealm;
  compact?: boolean;
}> = ({ minimap, realm, compact = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // A sat-nav shaped map, wider than tall
  const W = compact ? 104 : 232;
  const H = compact ? 72 : 150;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    const size = W;
    const half = W / 2;
    const halfH = H / 2;
    /** Keep a marker on the map's edge when its target is further away. */
    const clampTo = (x: number, y: number, pad: number) => {
      const k = Math.max(Math.abs(x) / (half - pad), Math.abs(y) / (halfH - pad), 1);
      return [x / k, y / k] as const;
    };
    const scale = realm === 'iss' ? (compact ? 1.6 : 2.6) : compact ? 0.21 : 0.34;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = realm === 'iss' ? '#081820' : realm === 'moon' ? '#3a444b' : '#16303b';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(half, halfH);

    const toMapX = (wx: number) => (wx - minimap.playerX) * scale;
    const toMapY = (wz: number) => (wz - minimap.playerZ) * scale;

    if (realm === 'earth') {
      // Ocean background, then real continents, then Ghana's biome belts inside the home region
      ctx.fillStyle = '#1d5f86';
      ctx.fillRect(-size, -size, size * 2, size * 2);
      ctx.fillStyle = '#47604a';
      for (const land of EARTH_LANDMASSES) {
        ctx.beginPath();
        land.ring.forEach(([lx, lz], k) => {
          if (k === 0) ctx.moveTo(toMapX(lx), toMapY(lz));
          else ctx.lineTo(toMapX(lx), toMapY(lz));
        });
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#1d5f86';
      ctx.lineWidth = Math.max(4, 48 * scale);
      ctx.beginPath();
      for (let wz = HOME_REGION_BOX.minZ; wz <= HOME_REGION_BOX.maxZ; wz += 20) {
        const wx = 245 + Math.sin(wz * 0.012) * 16;
        if (wz === HOME_REGION_BOX.minZ) ctx.moveTo(toMapX(wx), toMapY(wz));
        else ctx.lineTo(toMapX(wx), toMapY(wz));
      }
      ctx.stroke();
    } else if (realm === 'moon') {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.2;
      for (const [cx, cz, cr] of [
        [-220, -180, 90],
        [240, 140, 110],
        [-320, 260, 130],
        [300, -260, 85],
        [40, -340, 70],
      ]) {
        ctx.beginPath();
        ctx.arc(toMapX(cx), toMapY(cz), cr * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#334155';
      ctx.fillRect(toMapX(-4), toMapY(-10), 8 * scale, 20 * scale);
      ctx.fillRect(toMapX(-22), toMapY(-2), 44 * scale, 4 * scale);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(toMapX(-24), toMapY(-9), 6 * scale, 18 * scale);
      ctx.fillRect(toMapX(18), toMapY(-9), 6 * scale, 18 * scale);
    }

    const roads = realm === 'moon' ? MOON_ROADS : realm === 'earth' ? roadsWithin(minimap.playerX, minimap.playerZ, 420) : [];
    ctx.strokeStyle = realm === 'moon' ? '#c4ced2' : '#dfe6e3';
    ctx.lineCap = 'round';
    for (const r of roads) {
      const x1 = toMapX(r.x1);
      const y1 = toMapY(r.z1);
      const x2 = toMapX(r.x2);
      const y2 = toMapY(r.z2);
      if (
        (x1 < -half - 20 && x2 < -half - 20) ||
        (x1 > half + 20 && x2 > half + 20) ||
        (y1 < -half - 20 && y2 < -half - 20) ||
        (y1 > half + 20 && y2 > half + 20)
      ) {
        continue;
      }
      ctx.lineWidth = Math.max(1.8, r.width * scale * 0.72);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    const routeWaypoints = minimap.routeWaypoints ?? [];
    if (routeWaypoints.length > 1) {
      ctx.strokeStyle = '#ffc928';
      ctx.lineWidth = compact ? 2.6 : 4;
      ctx.beginPath();
      routeWaypoints.forEach((pt, idx) => {
        const px = toMapX(pt.x);
        const py = toMapY(pt.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    for (const e of minimap.enterables) {
      const ex = toMapX(e.x);
      const ey = toMapY(e.z);
      if (Math.abs(ex) <= half && Math.abs(ey) <= halfH) {
        ctx.fillStyle =
          e.shopType === 'garage'
            ? '#22c55e'
            : e.shopType === 'armory'
              ? '#ff3b24'
              : e.shopType === 'church'
                ? '#a855f7'
                : e.shopType === 'bank'
                  ? '#facc15'
                  : '#38bdf8';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      }
    }

    ctx.fillStyle = '#ffc928';
    for (const c of minimap.collectibles) {
      const cx = toMapX(c.x);
      const cy = toMapY(c.z);
      if (Math.abs(cx) <= half && Math.abs(cy) <= halfH) {
        ctx.beginPath();
        ctx.arc(cx, cy, compact ? 2.1 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (minimap.waypoint) {
      const rawX = toMapX(minimap.waypoint.x);
      const rawY = toMapY(minimap.waypoint.z);
      const pad = 7;
      const [wx, wy] = clampTo(rawX, rawY, pad);

      ctx.fillStyle = '#ffc928';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const s = compact ? 4.2 : 5.5;
      ctx.moveTo(wx, wy - s);
      ctx.lineTo(wx + s, wy);
      ctx.lineTo(wx, wy + s);
      ctx.lineTo(wx - s, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    for (const v of minimap.vehicles) {
      if (v.isDriven || v.destroyed) continue;
      const vx = toMapX(v.x);
      const vy = toMapY(v.z);
      if (Math.abs(vx) <= half && Math.abs(vy) <= halfH) {
        if (v.isSpacecraft) {
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.moveTo(vx, vy - 4);
          ctx.lineTo(vx + 3.4, vy + 3);
          ctx.lineTo(vx - 3.4, vy + 3);
          ctx.closePath();
          ctx.fill();
        } else if (v.isAircraft) {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(vx, vy - 3);
          ctx.lineTo(vx + 3, vy + 2.5);
          ctx.lineTo(vx - 3, vy + 2.5);
          ctx.closePath();
          ctx.fill();
        } else if (v.isWatercraft) {
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(vx, vy - 2.6);
          ctx.lineTo(vx + 2.6, vy);
          ctx.lineTo(vx, vy + 2.6);
          ctx.lineTo(vx - 2.6, vy);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = v.isPolice ? '#38bdf8' : '#e2e8f0';
          ctx.fillRect(vx - 1.5, vy - 1.5, 3, 3);
        }
      }
    }

    // Red Enemy & Target Indicators (clamp to edge so player sees which way to go)
    for (const enemy of minimap.enemies) {
      const rawX = toMapX(enemy.x);
      const rawY = toMapY(enemy.z);
      const pad = 5;
      const [ex, ey] = clampTo(rawX, rawY, pad);
      ctx.fillStyle = '#ff3b24';
      ctx.strokeStyle = enemy.isBoss ? '#ffc928' : '#ffffff';
      ctx.lineWidth = enemy.isBoss ? 1.6 : 1.1;
      ctx.beginPath();
      ctx.arc(ex, ey, enemy.isBoss ? (compact ? 3.5 : 4.8) : compact ? 2.6 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.save();
    const screenAngle = Math.atan2(Math.sin(minimap.heading), Math.cos(minimap.heading));
    ctx.rotate(-screenAngle + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0b171d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, compact ? -7 : -10);
    ctx.lineTo(compact ? 5 : 7, compact ? 5.5 : 8);
    ctx.lineTo(0, compact ? 2.5 : 4);
    ctx.lineTo(compact ? -5 : -7, compact ? 5.5 : 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [minimap, realm, W, H, compact]);

  return (
    <div className="relative rounded-t-[8px] overflow-hidden bg-panel" style={{ width: W, height: H }}>
      <canvas ref={canvasRef} className="block w-full h-full" aria-label="Map around you" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 px-1 pt-0.5 rounded-b-[4px] bg-ink/85 text-[10px] leading-none font-extrabold text-white pb-px">N</div>
    </div>
  );
};

const HudButton: React.FC<{ label: string; on?: boolean; onClick: () => void; testId?: string; children: React.ReactNode }> = ({
  label,
  on = false,
  onClick,
  testId,
  children,
}) => (
  <button
    type="button"
    tabIndex={-1}
    title={label}
    aria-label={label}
    data-testid={testId}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    className={`w-10 h-10 rounded-[8px] flex items-center justify-center ${on ? 'bg-road text-ink' : 'bg-night/75 text-white hover:bg-night'}`}
  >
    {children}
  </button>
);

/** "[F] Drive the Phantom V8" */
const Prompt: React.FC<{ k: string; children: React.ReactNode }> = ({ k, children }) => (
  <div className="hud-plate pl-2 pr-4 h-11 flex items-center gap-3 text-base font-semibold">
    <span className="key text-base">{k}</span>
    <span className="pt-0.5">{children}</span>
  </div>
);

type InteriorAct = Parameters<GameHudProps['onInteriorAction']>[0];

/** What you can do in each kind of building. */
function interiorActions(i: NonNullable<HudSnapshot['interior']>): Array<{ act: InteriorAct; label: string; crime?: boolean; off?: boolean }> {
  const rob = (label: string) => ({ act: 'rob' as const, label: i.robbed ? 'Already robbed' : label, crime: true, off: i.robbed });
  switch (i.shopType) {
    case 'home':
    case 'apartment':
      return [{ act: 'eat', label: 'Eat' }, { act: 'relax', label: 'Rest' }, rob('Steal valuables')];
    case 'office':
      return [{ act: 'eat', label: 'Have coffee' }, { act: 'relax', label: 'Rest' }, rob('Steal valuables')];
    case 'store':
      return [{ act: 'eat', label: 'Buy a snack, ₵30' }, rob('Rob the till')];
    case 'depot':
      return [rob('Raid the crates')];
    case 'prayer':
      return [{ act: 'relax', label: 'Quiet moment' }];
    case 'armory':
      return [{ act: 'ammo', label: 'Ammo, ₵250' }, { act: 'armor', label: 'Armour, ₵400' }, { act: 'weapons', label: 'All guns, ₵900' }];
    case 'chopbar':
      return [{ act: 'eat', label: 'Eat a meal, ₵120' }, { act: 'relax', label: 'Sit down' }];
    case 'safehouse':
      return [{ act: 'relax', label: 'Rest and heal' }, { act: 'ammo', label: 'Take ammo' }];
    case 'club':
      return [{ act: 'heal', label: 'Drinks, ₵150' }, { act: 'relax', label: 'Sit down' }, { act: 'clearheat', label: 'Lose the stars, ₵500' }];
    case 'bank':
      return [
        {
          act: 'crack',
          label: i.robbed ? 'Vault emptied' : i.vaultOpen ? `Vault open, ${i.vaultLootRemaining} gold left` : i.activeActivity === 'cracking' ? 'Drilling' : 'Crack the vault',
          crime: true,
          off: i.vaultOpen || i.activeActivity === 'cracking',
        },
        { act: 'clearheat', label: 'Lose the stars, ₵1,200' },
      ];
    case 'church':
      return [{ act: 'heal', label: 'Pray and heal' }, { act: 'relax', label: 'Rest' }, { act: 'clearheat', label: 'Lose the stars' }];
    default:
      return [];
  }
}

/** A car's speed dial, 0 to 260 km/h over 240 degrees. */
const SpeedDial: React.FC<{ kmh: number; gear: string }> = ({ kmh, gear }) => {
  const max = 260;
  const ang = (v: number) => (-210 + (Math.min(max, v) / max) * 240) * (Math.PI / 180);
  const at = (v: number, r: number) => `${70 + Math.cos(ang(v)) * r},${70 + Math.sin(ang(v)) * r}`;
  return (
    <svg viewBox="0 0 140 122" className="w-[176px] h-[153px]" role="img" aria-label={`${kmh} kilometres an hour`}>
      <circle cx="70" cy="70" r="68" fill="rgba(12,28,36,0.88)" />
      {Array.from({ length: 14 }, (_, i) => i * 20).map((v) => (
        <g key={v}>
          <polyline points={`${at(v, 64)} ${at(v, v % 40 === 0 ? 54 : 58)}`} stroke={v >= 200 ? '#ff5f42' : '#fff'} strokeWidth={v % 40 === 0 ? 2.6 : 1.4} />
          {v % 40 === 0 && (
            <text x={at(v, 45).split(',')[0]} y={Number(at(v, 45).split(',')[1]) + 3.4} fontSize="9.5" fontWeight="700" textAnchor="middle" fill="#fff">
              {v}
            </text>
          )}
        </g>
      ))}
      <polyline points={`${at(kmh, -9)} ${at(kmh, 56)}`} stroke="#ff5f42" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="70" cy="70" r="6" fill="#fff" />
      <text x="70" y="104" fontSize="27" fontWeight="900" textAnchor="middle" fill="#fff" className="font-display num">
        {kmh}
      </text>
      <text x="70" y="115" fontSize="8.500" fontWeight="700" textAnchor="middle" fill="#a9c0c8">
        km/h, gear {gear}
      </text>
    </svg>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  onAirTripView,
  onAirWarp,
  hud,
  showTouchControls,
  tutorialActive,
  onSelectWeapon,
  onToggleMap,
  onInteriorAction,
  onTogglePause,
  onToggleTutorial,
  onCycleCamera,
  onToggleRadio,
  onCycleRadioStation,
  onToggleMute,
  onToggleSiren,
  onToggleHeadlights,
  onToggleAutoHold,
  onTriggerLanding,
  onHorn,
  onEnterExitVehicle,
  onUnlockTarget,
  onRespawn,
  onRetryMission,
  onSkipCine,
  onTravelSpace,
  onLaunchRocket,
}) => {
  const isGameOver = hud.phase === 'gameover';
  const playing = hud.phase === 'playing';
  const story = hud.story;
  const hasObjective = (!story.completed && story.chaptersTotal > 0) || Boolean(hud.minimap.waypoint);
  const steps = Math.max(1, story.objectiveTotal);
  const kmh = Math.round(hud.speedMph * 1.609);
  const lifePct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const pad = hud.gamepad.connected;
  const flying = Boolean(hud.spaceFlight || hud.airTrip);
  if (story.cine && hud.phase === 'playing' && !flying) return <MissionOpening cine={story.cine} touch={showTouchControls} onSkip={onSkipCine} />;
  const touch = showTouchControls;
  const missionCard = hud.stuntBanner && /^MISSION (PASSED|FAILED)/.test(hud.stuntBanner) ? hud.stuntBanner : null;
  const useKey = pad ? 'X' : 'E';
  const carKey = pad ? 'Y' : 'F';
  const vehicleState = hud.vehicleIsAircraft
    ? `${hud.vehicleAltitudeMeters} m up${hud.vehicleLandingMode ? ', landing' : hud.vehicleAutoHold ? ', holding height' : ''}`
    : hud.vehicleDrifting
      ? 'Drifting'
      : '';

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none text-white">
      {/* Hurt: red closes in from the edges */}
      {hud.damageFlash > 0.04 && (
        <div
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(circle, transparent 52%, rgba(214, 40, 20, 0.75) 100%)',
            opacity: Math.min(0.88, hud.damageFlash * 0.88),
          }}
        />
      )}

      {/* Aiming mark */}
      {playing && hud.mode === 'onfoot' && hud.weaponId !== 'fists' && !hud.airTrip && (
        <svg
          viewBox="-16 -16 32 32"
          className="absolute left-1/2 top-1/2 w-8 h-8 -translate-x-1/2 -translate-y-1/2"
          aria-hidden="true"
          stroke={hud.hostilesNearby > 0 ? '#ff5f42' : '#fff'}
          strokeWidth="2.2"
          strokeLinecap="round"
          style={{ filter: 'drop-shadow(0 0 1px #0b171d) drop-shadow(0 1px 1px #0b171d)' }}
        >
          <path d="M-11 0h5M6 0h5M0-11v5M0 6v5" />
          <circle r="0.700" />
        </svg>
      )}

      {hud.spaceFlight && playing && <SpaceFlightHud flight={hud.spaceFlight} touch={touch} />}
      {hud.airTrip && playing && (
        <AirTripHud trip={hud.airTrip} touch={touch} onToggleView={() => onAirTripView?.()} onWarp={(on) => onAirWarp?.(on)} />
      )}
      {!flying && !hud.interior && playing && <LocationToast district={hud.district} country={hud.country} touch={touch} space={hud.realm !== 'earth'} />}

      {/* Sat-nav with health, armour and stamina along its bottom edge */}
      {!flying && (
        <div
          className={`absolute ${
            touch
              ? 'top-[max(8px,env(safe-area-inset-top))] left-[max(8px,env(safe-area-inset-left))]'
              : 'bottom-5 left-6'
          }`}
        >
          <div className="rounded-[9px] bg-ink p-[3px] shadow-[0_4px_16px_rgba(4,14,19,0.4)]">
            <MinimapRadar minimap={hud.minimap} realm={hud.realm} compact={touch} />
            <div data-testid="player-life-panel" className="grid grid-cols-[2fr_1fr] gap-[3px] pt-[3px]">
              <div
                className={`relative bg-[#24505c] overflow-hidden rounded-bl-[5px] ${touch ? 'h-[13px]' : 'h-[18px]'}`}
                role="img"
                aria-label={`Health ${Math.round(hud.health)} of ${hud.maxHealth}`}
              >
                <div
                  className={`h-full transition-[width] duration-150 ${lifePct > 30 ? 'bg-[#4fb878]' : 'bg-coral'}`}
                  style={{ width: `${lifePct}%` }}
                />
                <span className={`num absolute left-1.5 top-0 font-extrabold text-white hud-shadow ${touch ? 'text-[10px] leading-[15px]' : 'text-[13px] leading-[20px]'}`}>
                  {Math.round(hud.health)}
                </span>
              </div>
              <div className="relative bg-[#24505c] overflow-hidden rounded-br-[5px]" role="img" aria-label={`Armour ${Math.round(hud.armor)}`}>
                <div className="h-full bg-[#4a9fd4] transition-[width] duration-150" style={{ width: `${hud.armor}%` }} />
              </div>
              <div className="col-span-2 h-[4px] bg-[#24505c] overflow-hidden rounded-[2px]" role="img" aria-label={`Stamina ${Math.round(hud.stamina)}`}>
                <div className="h-full bg-road transition-[width] duration-150" style={{ width: `${hud.stamina}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* The way to go: a direction sign whose arrow turns with you.
          On phones the lesson card uses this spot, so only one shows. */}
      {!flying && (!touch || !tutorialActive) && (
        <div
          data-testid="story-tracker"
          className={`absolute sign ${hud.realm === 'earth' ? '' : 'sign-space'} flex items-center ${
            touch
              ? 'top-[max(8px,env(safe-area-inset-top))] left-[calc(max(8px,env(safe-area-inset-left))+118px)] max-w-[250px] gap-2 px-2.5 py-1'
              : 'top-5 left-5 max-w-[430px] gap-4 px-4 py-2.5'
          }`}
        >
          {hasObjective && <SignArrow deg={story.bearingDeg} className={`shrink-0 ${touch ? 'w-6 h-6' : 'w-11 h-11'}`} />}
          <div className="min-w-0">
            <div className={`font-display leading-[0.95] pt-0.5 ${touch ? 'text-[19px] line-clamp-1' : 'text-[31px] line-clamp-2'}`}>{story.objective}</div>
            <div className={`num font-bold leading-tight truncate ${touch ? 'text-[11.500px]' : 'text-base mt-0.5'}`}>
              {hasObjective ? metres(story.distanceMeters) : story.missionTitle ?? ''}
              {steps > 1 && (
                <span className="font-semibold opacity-85">
                  {hasObjective ? ', ' : ' '}step {Math.min(story.objectiveProgress + 1, steps)} of {steps}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mission read-outs: time left, place in the race, wave, the boss's health */}
      {!flying && playing && !missionCard && (story.stepTimeLeft !== undefined || story.counter || story.bar) && (
        <div
          data-testid="mission-status"
          className={`absolute left-1/2 -translate-x-1/2 top-[max(8px,env(safe-area-inset-top))] flex flex-col items-center ${touch ? 'gap-1 !left-[56%]' : 'gap-1.5'}`}
        >
          <div className="flex items-stretch gap-1.5">
            {story.stepTimeLeft !== undefined && (
              <div
                data-testid="mission-timer"
                className={`rounded-[8px] px-3 pt-1.5 pb-0.5 num font-display leading-none ${touch ? 'text-[26px]' : 'text-5xl'} ${
                  story.stepTimeLeft <= 10 ? 'bg-coral text-ink' : 'bg-night/85 text-white'
                }`}
              >
                {Math.floor(story.stepTimeLeft / 60)}:{String(story.stepTimeLeft % 60).padStart(2, '0')}
              </div>
            )}
            {story.counter && (
              <div
                data-testid="mission-counter"
                className={`rounded-[8px] bg-paper text-ink num font-display leading-none flex items-center whitespace-nowrap ${touch ? 'text-[20px] px-2.5 pt-1' : 'text-[30px] px-4 pt-1.5 pb-0.5'}`}
              >
                {story.counter}
              </div>
            )}
          </div>
          {story.bar && (
            <div data-testid="mission-bar" className={touch ? 'w-[190px]' : 'w-[380px]'}>
              <div className={`font-bold hud-shadow leading-tight text-center ${touch ? 'text-[13px]' : 'text-lg'}`}>{story.bar.label}</div>
              <div className={`rounded-[4px] bg-ink/90 border-2 border-white overflow-hidden ${touch ? 'h-2.5' : 'h-4'}`} role="img" aria-label={`${story.bar.label} ${story.bar.pct}%`}>
                <div className={`h-full transition-[width] duration-150 ${story.bar.good ? 'bg-mint' : 'bg-coral'}`} style={{ width: `${story.bar.pct}%` }} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Someone talking to you: plain subtitles */}
      {playing && story.dialogue && !flying && !hud.bookingAirportId && (
        <div
          data-testid="mission-dialogue"
          className={`absolute left-1/2 -translate-x-1/2 text-center hud-shadow font-semibold ${
            touch
              ? '!left-[calc(max(8px,env(safe-area-inset-left))+122px)] !translate-x-0 !text-left top-[calc(max(8px,env(safe-area-inset-top))+58px)] w-[min(38%,300px)] text-[14px] leading-snug'
              : `!left-[44%] ${hud.interior ? 'bottom-[150px]' : 'bottom-24'} w-[min(40%,560px)] text-xl leading-snug`
          }`}
        >
          <span className="text-road font-extrabold">{story.dialogue.speaker.split(' · ')[0]}: </span>
          {story.dialogue.text}
        </div>
      )}

      {/* Top right: buttons, money, stars */}
      <div
        className={`absolute flex flex-col items-end ${
          touch ? 'top-[max(8px,env(safe-area-inset-top))] right-[max(8px,env(safe-area-inset-right))] gap-0.5' : 'top-5 right-6 gap-1.5'
        }`}
      >
        <div className="flex items-center gap-3">
          {touch && !flying && <div className="num font-display text-[27px] leading-none text-mint hud-shadow pt-1">{money(hud.cash)}</div>}
          <div className="flex gap-1.5 pointer-events-auto">
            {!touch && (
              <>
                <HudButton label={tutorialActive ? 'End lesson' : 'Start a lesson'} on={tutorialActive} onClick={onToggleTutorial}>
                  <GraduationCap className="w-5 h-5" />
                </HudButton>
                <HudButton label={hud.radioOn ? 'Radio off (R)' : 'Radio on (R)'} on={hud.radioOn} onClick={onToggleRadio}>
                  <Radio className="w-5 h-5" />
                </HudButton>
                {hud.radioOn && (
                  <HudButton label="Next station (N)" onClick={onCycleRadioStation}>
                    <SkipForward className="w-5 h-5" />
                  </HudButton>
                )}
                <HudButton label={hud.muted ? 'Sound on' : 'Sound off'} onClick={onToggleMute}>
                  {hud.muted ? <VolumeX className="w-5 h-5 text-coral" /> : <Volume2 className="w-5 h-5" />}
                </HudButton>
              </>
            )}
            {touch && hud.radioOn && hud.mode === 'driving' && (
              <HudButton label={`Next station (now ${hud.radioStation})`} onClick={onCycleRadioStation}>
                <Radio className="w-5 h-5" />
              </HudButton>
            )}
            <HudButton label="Change camera (C)" onClick={onCycleCamera}>
              <Camera className="w-5 h-5" />
            </HudButton>
            <HudButton label="Open the map (M)" onClick={onToggleMap}>
              <MapIcon className="w-5 h-5" />
            </HudButton>
            <HudButton label="Pause (Esc)" onClick={onTogglePause}>
              <Pause className="w-5 h-5 fill-current" />
            </HudButton>
          </div>
        </div>
        {!flying && (
          <div className="text-right hud-shadow">
            {!touch && <div className="num font-display text-[46px] leading-none text-mint pt-1.5">{money(hud.cash)}</div>}
            {hud.wantedLevel > 0 && (
              <div className="flex justify-end py-0.5">
                <WantedStars level={hud.wantedLevel} className={touch ? 'w-[22px] h-[22px]' : 'w-8 h-8'} />
              </div>
            )}
            {!touch && (
              <div className="text-[15px] font-semibold">
                {placeName(hud.district)}
                {hud.realm === 'earth' && `, ${hud.timeString}`}
              </div>
            )}
            {hud.isSwimming && playing && (
              <div data-testid="swimming-badge" className="text-ice font-bold text-sm">
                Swimming
              </div>
            )}
          </div>
        )}
        {!flying && hud.realm === 'iss' && playing && (
          <div data-testid="iss-transit-bar" className="pointer-events-auto flex gap-1.5 mt-1">
            <button type="button" onClick={() => onTravelSpace('moon', 'moon-tranquility')} className="btn btn-small">
              Fly to the Moon
            </button>
            <button type="button" onClick={() => onTravelSpace('earth')} className="btn btn-small btn-white">
              Return to Earth
            </button>
          </div>
        )}
      </div>

      {/* Who you are aiming at */}
      {!flying && hud.targetHud && playing && (
        <div
          data-testid="target-health-card"
          className={`absolute pointer-events-auto hud-plate px-3 pt-2 pb-2.5 ${
            touch ? 'left-1/2 -translate-x-1/2 bottom-4 w-[200px]' : 'right-6 top-[176px] w-[270px]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-bold text-sm leading-none mb-1.5">
            <span className="truncate pt-0.5">
              {hud.targetHud.name}
              {hud.targetHud.isBoss && <span className="text-road">, boss</span>}
            </span>
            <span className="flex items-center gap-2 shrink-0 num">
              {hud.targetHud.distance} m
              {hud.targetHud.isLocked && (
                <button type="button" aria-label="Stop locking on" onClick={onUnlockTarget} className="w-6 h-6 rounded-[5px] bg-white/20 flex items-center justify-center">
                  <X className="w-4 h-4" />
                </button>
              )}
            </span>
          </div>
          <div className="h-2 rounded-[3px] bg-ink overflow-hidden" role="img" aria-label={`Health ${hud.targetHud.health}%`}>
            <div className="h-full bg-coral transition-[width] duration-100" style={{ width: `${hud.targetHud.health}%` }} />
          </div>
        </div>
      )}

      {/* Mission passed / failed */}
      {missionCard && !flying && !isGameOver && (
        <div data-testid="mission-title-card" className="absolute inset-x-0 short:right-[14%] top-[22%] short:top-[36%] flex justify-center animate-[cardIn_0.35s_ease-out]">
          <div className={`sign ${missionCard.startsWith('MISSION PASSED') ? '' : 'sign-lost'} text-center ${touch ? 'px-7 py-2.5' : 'px-14 py-5'}`}>
            <div className={`font-display leading-[0.88] pt-1.5 ${touch ? 'text-[40px]' : 'text-[96px]'}`} style={{ fontWeight: 1000 }}>
              {missionCard.startsWith('MISSION PASSED') ? 'Mission passed' : 'Mission failed'}
            </div>
            <div className={`font-bold ${touch ? 'text-sm' : 'text-xl'}`}>{plainCaps(placeName(missionCard.replace(/^MISSION (PASSED|FAILED)( · )?/, '')))}</div>
          </div>
        </div>
      )}
      {hud.stuntBanner && !missionCard && !flying && (
        <div
          data-testid="combat-alert-banner"
          className={`absolute left-1/2 -translate-x-1/2 text-center font-display text-road hud-shadow leading-none ${
            touch ? `!left-[43%] max-w-[40%] text-2xl ${story.dialogue ? 'top-[128px]' : 'top-[78px]'}` : 'top-[19%] max-w-[820px] text-5xl'
          }`}
        >
          {plainCaps(placeName(hud.stuntBanner))}
        </div>
      )}

      {/* Inside a building */}
      {hud.interior && playing && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-auto hud-plate flex flex-col items-center gap-2 ${
            touch ? 'bottom-3 max-w-[300px] !left-[43%] px-3 py-2' : '!left-[44%] max-w-[46%] bottom-5 px-5 py-3.5'
          }`}
        >
          <div className={`font-display leading-none pt-0.5 text-center ${touch ? 'text-xl' : 'text-3xl'}`}>{placeName(hud.interior.label)}</div>
          {hud.interior.shopType === 'bank' && !hud.interior.vaultOpen && (
            <div className="text-sm text-mist">
              {hud.interior.guardAlive ? 'Stop the guard, then crack the vault' : `Stand in the red ring and press ${useKey}`}
            </div>
          )}
          {hud.interior.activeActivity !== 'none' && (
            <div className="w-full min-w-[200px] h-2.5 rounded-[3px] bg-ink overflow-hidden" role="progressbar" aria-valuenow={Math.round(hud.interior.activityProgress * 100)}>
              <div className="h-full bg-road" style={{ width: `${Math.round(hud.interior.activityProgress * 100)}%` }} />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {interiorActions(hud.interior).map((a) => (
              <button
                key={a.act}
                type="button"
                disabled={a.off}
                onClick={() => onInteriorAction(a.act)}
                className={`btn btn-small ${a.crime ? 'btn-main' : 'btn-white'}`}
              >
                <span className="pt-0.5">{a.label}</span>
              </button>
            ))}
            <button type="button" onClick={() => onInteriorAction('exit')} className="btn btn-small">
              <span className="pt-0.5">Go outside</span>
            </button>
          </div>
        </div>
      )}

      {/* Phone dashboard, between the wheel and the pedals */}
      {touch && hud.mode === 'driving' && playing && !flying && (
        <div data-testid="mobile-car-dash" className="absolute bottom-3 left-[23.5%] hud-plate px-3 pt-1.5 pb-1.5 text-center">
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="num font-display text-[40px] leading-[0.85] pt-1">{kmh}</span>
            <span className="text-xs font-bold text-mist">km/h</span>
          </div>
          <div className="mt-1 h-1.5 w-24 mx-auto rounded-[2px] bg-ink overflow-hidden" role="img" aria-label={`Vehicle condition ${hud.vehicleHealth}%`}>
            <div className={`h-full ${hud.vehicleHealth > 45 ? 'bg-[#4fb878]' : 'bg-coral'}`} style={{ width: `${hud.vehicleHealth}%` }} />
          </div>
          {vehicleState && <div className="text-[11px] font-bold text-road mt-0.5">{vehicleState}</div>}
        </div>
      )}

      {/* Bottom right on computers: what you can do here, then weapon or dashboard */}
      {!touch && !flying && (
        <div className="absolute bottom-5 right-6 flex flex-col items-end gap-2">
          {hud.nearbySpaceDestPrompt && (
            <Prompt k={useKey}>{/Quest|Spacewalk/.test(hud.district) ? 'Use the airlock' : 'Board the return capsule'}</Prompt>
          )}
          {hud.enterableBuildingName && <Prompt k={useKey}>Enter {hud.enterableBuildingName}</Prompt>}
          {hud.nearbyTraderName && <Prompt k={useKey}>Talk to {hud.nearbyTraderName}</Prompt>}
          {hud.mode === 'onfoot' && hud.nearbyAirportName && <Prompt k={useKey}>Book a flight at {hud.nearbyAirportName}</Prompt>}
          {hud.mode === 'onfoot' && hud.nearbyPetName && !hud.nearbyTraderName && !hud.enterableBuildingName && (
            <Prompt k={useKey}>
              Adopt the {hud.nearbyPetName}
              {hud.petName ? ` (your ${hud.petName} goes home)` : ''}
            </Prompt>
          )}
          {hud.mode === 'onfoot' && (hud.nearbyMountName || hud.ridingName) && (
            <Prompt k={carKey}>{hud.ridingName ? `Get off the ${hud.ridingName}. Hold run to gallop` : `Ride the ${hud.nearbyMountName}`}</Prompt>
          )}
          {hud.mode === 'onfoot' && hud.nearbyVehicleName && !hud.nearbyMountName && !hud.ridingName && (
            <Prompt k={carKey}>
              {hud.nearbyVehicleIsRocket
                ? 'Board the '
                : hud.nearbyVehicleIsSpacecraft || hud.nearbyVehicleIsAircraft
                  ? 'Fly the '
                  : hud.nearbyVehicleIsWatercraft
                    ? 'Sail the '
                    : hud.nearbyVehicleNeedsKill
                      ? 'Pull the driver out of the '
                      : 'Drive the '}
              {hud.nearbyVehicleName}
            </Prompt>
          )}

          {hud.mode === 'onfoot' ? (
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              <div className="flex items-end gap-3 hud-shadow">
                <span className="text-lg font-bold leading-none pb-1">{hud.weaponName}</span>
                {hud.weaponId !== 'fists' && <span className="num font-display text-5xl leading-[0.8]">{hud.ammo}</span>}
              </div>
              <div className="flex gap-1">
                {WEAPON_ORDER.map((w, i) => (
                  <button
                    key={w}
                    type="button"
                    tabIndex={-1}
                    aria-label={`${WEAPON_SPECS[w].name}, key ${i + 1}`}
                    title={`${WEAPON_SPECS[w].name} (${i + 1})`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeapon(w);
                    }}
                    className={`relative w-[60px] h-[46px] rounded-[7px] flex items-center justify-center ${
                      hud.weaponId === w ? 'bg-paper text-ink' : 'bg-night/75 text-white hover:bg-night'
                    }`}
                  >
                    <span className="absolute left-1.5 top-1 text-[11px] font-bold leading-none opacity-75">{i + 1}</span>
                    <WeaponIcon id={w} className="w-10 h-[22px] mt-2" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div data-testid="desktop-car-dash" className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex flex-col items-end gap-2">
                <div className="text-right hud-shadow">
                  <div className="font-display text-3xl leading-none">{hud.vehicleName}</div>
                  {vehicleState && <div className="font-bold text-road mt-1">{vehicleState}</div>}
                  <div
                    className="mt-2 ml-auto h-2.5 w-36 rounded-[3px] bg-ink/80 overflow-hidden"
                    role="img"
                    aria-label={`Vehicle condition ${hud.vehicleHealth}%`}
                    title={`Condition ${hud.vehicleHealth}%`}
                  >
                    <div className={`h-full ${hud.vehicleHealth > 45 ? 'bg-[#4fb878]' : 'bg-coral'}`} style={{ width: `${hud.vehicleHealth}%` }} />
                  </div>
                </div>
                <SpeedDial kmh={kmh} gear={String(hud.gear)} />
              </div>

              {hud.vehicleSpacecraftRole === 'rocket' && (
                <div data-testid="rocket-launch-console" className="flex gap-1.5">
                  {hud.rocketLaunching ? (
                    <span className="hud-plate px-4 py-2.5 font-bold text-road">Engines starting</span>
                  ) : (
                    (
                      [
                        ['iss', 'Launch to the Space Station'],
                        ['moon', 'Launch to the Moon'],
                        ['earth', 'Return to Earth'],
                      ] as const
                    )
                      .filter(([r]) => r !== hud.realm)
                      .map(([r, label]) => (
                        <button
                          key={r}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onLaunchRocket(r);
                          }}
                          className="btn btn-main"
                        >
                          {label}
                        </button>
                      ))
                  )}
                </div>
              )}

              <div className="flex gap-1.5">
                {(hud.vehicleIsAircraft || hud.vehicleSpacecraftRole === 'ufo') && hud.vehicleSpacecraftRole !== 'rocket' && (
                  <>
                    <DashButton testId="btn-auto-hold" on={hud.vehicleAutoHold} onClick={onToggleAutoHold} label="Hold height" k="L" />
                    <DashButton testId="btn-land-plane" on={hud.vehicleLandingMode} onClick={onTriggerLanding} label="Land" k="V" />
                  </>
                )}
                {hud.vehicleIsPolice && <DashButton on={hud.vehicleSirenOn} onClick={onToggleSiren} label="Siren" k="X" />}
                <DashButton on={hud.vehicleHeadlightsOn} onClick={onToggleHeadlights} label="Lights" />
                <DashButton onClick={onHorn} label="Horn" k="H" />
                <DashButton onClick={onEnterExitVehicle} label="Get out" k="F" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Knocked out */}
      {isGameOver && (
        <div
          className="absolute inset-0 z-30 flex flex-col items-center justify-center pointer-events-auto p-4 animate-[wastedIn_1.2s_ease-out]"
          style={{ background: 'rgba(15,32,41,0.6)', backdropFilter: 'grayscale(1) contrast(1.15)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Wasted"
        >
          <div className={`sign sign-lost text-center ${touch ? 'px-10 py-3' : 'px-20 py-6'}`}>
            <h2 className={`font-display leading-[0.85] pt-2 ${touch ? 'text-[76px]' : 'text-[150px]'}`} style={{ fontWeight: 1000 }}>
              Wasted
            </h2>
            <p className={`font-bold ${touch ? 'text-sm' : 'text-lg'}`}>{story.canRetry ? `Try this part again for free, or leave and pay the hospital ${money(Math.min(hud.cash, 500))}` : `The hospital charges ${money(Math.min(hud.cash, 500))}`}</p>
          </div>
          <div className="flex gap-3 mt-7 short:mt-4">
            {story.canRetry && (
              <button type="button" data-testid="retry-mission" onClick={onRetryMission} className="btn btn-main px-8">
                <span className="pt-0.5">Try again</span>
              </button>
            )}
            <button type="button" onClick={onRespawn} className="btn btn-white px-8">
              <span className="pt-0.5">{story.canRetry ? 'Leave the mission' : 'Get back up'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/** The opening shot of a mission: widescreen bars, its name, and a way to skip. */
const MissionOpening: React.FC<{ cine: { title: string; place: string; act: string }; touch: boolean; onSkip?: () => void }> = ({ cine, touch, onSkip }) => (
  <button
    type="button"
    data-testid="mission-opening"
    aria-label="Skip the opening"
    onPointerDown={(e) => {
      e.stopPropagation();
      onSkip?.();
    }}
    className="absolute inset-0 z-30 w-full h-full text-left text-white cursor-default pointer-events-auto"
  >
    <span className="absolute inset-x-0 bottom-0 h-[62%]" style={{ background: 'linear-gradient(to top, rgba(8,18,24,.82), rgba(8,18,24,0))' }} />
    <span className="absolute inset-x-0 top-0 h-[11%] bg-black animate-[barDown_0.5s_ease-out]" />
    <span className="absolute inset-x-0 bottom-0 h-[11%] bg-black animate-[barUp_0.5s_ease-out]" />
    <span className={`absolute left-[max(5%,env(safe-area-inset-left))] bottom-[16%] max-w-[86%] flex flex-col hud-shadow animate-[titleIn_0.7s_ease-out]`}>
      {cine.act && <span className={`font-bold ${touch ? 'text-base' : 'text-2xl'}`}>{cine.act}</span>}
      <span className={`font-display leading-[0.86] pt-1 ${cine.act ? (touch ? 'text-[60px]' : 'text-[132px]') : touch ? 'text-[36px]' : 'text-[72px]'}`} style={{ fontWeight: 1000 }}>
        {cine.title}
      </span>
      {cine.place && <span className={`font-bold ${touch ? 'text-lg' : 'text-3xl'}`}>{placeName(cine.place)}</span>}
    </span>
    <span className={`absolute right-[max(5%,env(safe-area-inset-right))] bottom-[2.5%] font-bold ${touch ? 'text-sm' : 'text-lg'}`}>{touch ? 'Tap to skip' : 'Press any key to skip'}</span>
  </button>
);

const DashButton: React.FC<{ label: string; k?: string; on?: boolean; onClick: () => void; testId?: string }> = ({ label, k, on = false, onClick, testId }) => (
  <button
    type="button"
    tabIndex={-1}
    data-testid={testId}
    aria-pressed={on}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    className={`h-9 px-3 rounded-[7px] text-sm font-bold flex items-center gap-2 ${on ? 'bg-road text-ink' : 'bg-night/80 text-white hover:bg-night'}`}
  >
    <span className="pt-0.5">{label}</span>
    {k && <span className="text-xs opacity-65 pt-0.5">{k}</span>}
  </button>
);
