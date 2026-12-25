import React, { useEffect, useRef } from 'react';
import { AirTripHud, LocationToast, SpaceFlightHud } from './SpaceFlightHud';
import {
  Anchor,
  Camera,
  Compass,
  Crosshair,
  DoorOpen,
  Gamepad2,
  GraduationCap,
  Heart,
  Lightbulb,
  Navigation,
  Orbit,
  Pause,
  Plane,
  Play,
  Radio,
  Rocket,
  RotateCcw,
  Shield,
  Siren,
  SkipForward,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import type { HudSnapshot, TimeOfDay, WeaponId, WorldRealm } from '../game/types';
import { MOON_ROADS, roadsWithin, WEAPON_ORDER, WEAPON_SPECS } from '../game/worldLogic';
import { EARTH_LANDMASSES, HOME_REGION_BOX } from '../game/earthGeo';

export type TouchModePref = 'auto' | 'gamepad' | 'on' | 'off';

interface GameHudProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  showDesktopGamepad: boolean;
  tutorialActive: boolean;
  onSelectWeapon: (id: WeaponId) => void;
  onToggleMap: () => void;
  onInteriorAction: (
    action: 'heal' | 'armor' | 'ammo' | 'weapons' | 'rob' | 'crack' | 'eat' | 'relax' | 'clearheat' | 'exit',
  ) => void;
  onTogglePause: () => void;
  onToggleTutorial: () => void;
  onToggleDesktopGamepad: () => void;
  onCycleTime: (tod?: TimeOfDay) => void;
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
  onAirTripView?: () => void;
  onAirWarp?: (on: boolean) => void;
  onTravelSpace: (dest: WorldRealm, cityId?: string) => void;
  onLaunchRocket: (dest: WorldRealm) => void;
}

const TIME_LABELS: Record<TimeOfDay, string> = {
  golden: 'Sunset',
  noon: 'Midday',
  dawn: 'Dawn',
  night: 'Night',
};

const CAM_LABELS: Record<HudSnapshot['cameraMode'], string> = {
  'chase-far': 'Far',
  'chase-close': 'Close',
  hood: 'Hood',
  cinematic: 'Cine',
};

const MinimapRadar: React.FC<{
  minimap: HudSnapshot['minimap'];
  realm: WorldRealm;
  compact?: boolean;
}> = ({ minimap, realm, compact = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pxSize = compact ? 72 : 148;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = pxSize;
    const half = size / 2;
    const scale = realm === 'iss' ? (compact ? 1.6 : 2.6) : compact ? 0.21 : 0.34;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = realm === 'iss' ? '#040711' : realm === 'moon' ? '#171b26' : '#141e2b';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    const toMapX = (wx: number) => (wx - minimap.playerX) * scale;
    const toMapY = (wz: number) => (wz - minimap.playerZ) * scale;

    if (realm === 'earth') {
      // Ocean background, then real continents, then Ghana's biome belts inside the home region
      ctx.fillStyle = '#0b2a45';
      ctx.fillRect(-size, -size, size * 2, size * 2);
      ctx.fillStyle = '#25402c';
      for (const land of EARTH_LANDMASSES) {
        ctx.beginPath();
        land.ring.forEach(([lx, lz], k) => {
          if (k === 0) ctx.moveTo(toMapX(lx), toMapY(lz));
          else ctx.lineTo(toMapX(lx), toMapY(lz));
        });
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#0e7490';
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
    ctx.strokeStyle = realm === 'moon' ? '#94a3b8' : '#64748b';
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
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = compact ? 1.6 : 2.1;
      ctx.setLineDash([4, 3]);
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

    for (const e of minimap.enterables) {
      const ex = toMapX(e.x);
      const ey = toMapY(e.z);
      if (Math.abs(ex) <= half && Math.abs(ey) <= half) {
        ctx.fillStyle =
          e.shopType === 'garage'
            ? '#22c55e'
            : e.shopType === 'armory'
              ? '#ef4444'
              : e.shopType === 'church'
                ? '#a855f7'
                : e.shopType === 'bank'
                  ? '#facc15'
                  : '#38bdf8';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      }
    }

    ctx.fillStyle = '#fbbf24';
    for (const c of minimap.collectibles) {
      const cx = toMapX(c.x);
      const cy = toMapY(c.z);
      if (Math.abs(cx) <= half && Math.abs(cy) <= half) {
        ctx.beginPath();
        ctx.arc(cx, cy, compact ? 2.1 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (minimap.waypoint) {
      const rawX = toMapX(minimap.waypoint.x);
      const rawY = toMapY(minimap.waypoint.z);
      const pad = 7;
      const edge = half - pad;
      const maxC = Math.max(Math.abs(rawX), Math.abs(rawY));
      const wx = maxC > edge ? (rawX / maxC) * edge : rawX;
      const wy = maxC > edge ? (rawY / maxC) * edge : rawY;

      ctx.fillStyle = '#fde047';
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
      if (Math.abs(vx) <= half && Math.abs(vy) <= half) {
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
      const edge = half - pad;
      const maxC = Math.max(Math.abs(rawX), Math.abs(rawY));
      const ex = maxC > edge ? (rawX / maxC) * edge : rawX;
      const ey = maxC > edge ? (rawY / maxC) * edge : rawY;
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = enemy.isBoss ? '#fde047' : '#ffffff';
      ctx.lineWidth = enemy.isBoss ? 1.6 : 1.1;
      ctx.beginPath();
      ctx.arc(ex, ey, enemy.isBoss ? (compact ? 3.5 : 4.8) : compact ? 2.6 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.save();
    const screenAngle = Math.atan2(Math.sin(minimap.heading), Math.cos(minimap.heading));
    ctx.rotate(-screenAngle + Math.PI);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, compact ? -5 : -7);
    ctx.lineTo(compact ? 4 : 5.5, compact ? 4.5 : 6);
    ctx.lineTo(0, 2);
    ctx.lineTo(compact ? -4 : -5.5, compact ? 4.5 : 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [minimap, realm, pxSize, compact]);

  return (
    <div
      className={`relative rounded-full overflow-hidden border-[3px] border-black/55 ring-1 ring-white/25 bg-[#101218] shadow-[0_6px_24px_rgba(0,0,0,0.55)] ${
        compact ? 'w-[76px] h-[76px] landscape:w-[66px] landscape:h-[66px]' : 'w-[168px] h-[168px]'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={pxSize}
        height={pxSize}
        className="block w-full h-full"
        aria-label="Open World Radar Minimap"
      />
      <div className="absolute top-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-black/70 text-[9px] leading-4 text-center font-bold text-white pointer-events-none">
        N
      </div>
      <div className="absolute inset-0 rounded-full pointer-events-none shadow-[inset_0_0_18px_rgba(0,0,0,0.7)]" />
    </div>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  onAirTripView,
  onAirWarp,
  hud,
  showTouchControls,
  showDesktopGamepad,
  tutorialActive,
  onSelectWeapon,
  onToggleMap,
  onInteriorAction,
  onTogglePause,
  onToggleTutorial,
  onToggleDesktopGamepad,
  onCycleTime,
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
  onTravelSpace,
  onLaunchRocket,
}) => {
  const isPaused = hud.phase === 'paused';
  const isGameOver = hud.phase === 'gameover';
  const hasObjective = (!hud.story.completed && hud.story.chaptersTotal > 0) || Boolean(hud.minimap.waypoint);
  const isActivityMission =
    hud.story.missionType === 'courier-run' ||
    hud.story.missionType === 'checkpoint-race' ||
    hud.story.missionType === 'community-rescue';
  const objectiveLabel =
    hud.story.missionType === 'courier-run'
      ? 'DELIVERY'
      : hud.story.missionType === 'checkpoint-race'
        ? 'RALLY'
        : hud.story.missionType === 'community-rescue'
          ? 'RESCUE'
          : 'SUSPECTS';
  const objectiveProgress = Math.max(0, Math.min(1, hud.story.objectiveProgress / Math.max(1, hud.story.objectiveTotal)));
  const speedPct = Math.min(100, Math.round((hud.speedMph / 135) * 100));
  const lifePct = Math.max(0, Math.min(100, Math.round((hud.health / Math.max(1, hud.maxHealth)) * 100)));
  const gamepadActive = showDesktopGamepad || hud.gamepad.connected;
  const flying = Boolean(hud.spaceFlight || hud.airTrip);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none">
      {/* Peripheral Damage Flash */}
      {hud.damageFlash > 0.04 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, transparent 52%, rgba(239, 68, 68, 0.72) 100%)',
            opacity: Math.min(0.88, hud.damageFlash * 0.88),
          }}
        />
      )}

      {/* Center Combat Reticle when armed on foot */}
      {hud.phase === 'playing' && hud.mode === 'onfoot' && hud.weaponId !== 'fists' && !hud.airTrip && (
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <div className="relative w-6 h-6 flex items-center justify-center">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                hud.hostilesNearby > 0 ? 'bg-rose-400' : 'bg-white'
              }`}
            />
            <span className="absolute top-0 w-0.5 h-1.5 bg-white/85" />
            <span className="absolute bottom-0 w-0.5 h-1.5 bg-white/85" />
            <span className="absolute left-0 h-0.5 w-1.5 bg-white/85" />
            <span className="absolute right-0 h-0.5 w-1.5 bg-white/85" />
          </div>
        </div>
      )}

      {hud.spaceFlight && hud.phase === 'playing' && <SpaceFlightHud flight={hud.spaceFlight} touch={showTouchControls} />}
      {hud.airTrip && hud.phase === 'playing' && (
        <AirTripHud
          trip={hud.airTrip}
          touch={showTouchControls}
          onToggleView={() => onAirTripView?.()}
          onWarp={(on) => onAirWarp?.(on)}
        />
      )}
      {!flying && hud.phase === 'playing' && (
        <LocationToast district={hud.district} country={hud.country} touch={showTouchControls} />
      )}

      {/* Minimap + Explicit Player LIFE Bar */}
      {!flying && (
      <div
        className={`absolute flex flex-col gap-1 ${
          showTouchControls
            ? 'top-[max(8px,env(safe-area-inset-top))] left-2'
            : showDesktopGamepad
              ? 'bottom-[178px] left-4'
              : 'bottom-4 left-4 md:bottom-5 md:left-6'
        }`}
      >
        <MinimapRadar minimap={hud.minimap} realm={hud.realm} compact={showTouchControls} />
        <div
          data-testid="player-life-panel"
          className={`px-1 py-0.5 flex flex-col gap-1 ${
            showTouchControls ? 'w-[76px] landscape:w-[66px]' : 'w-[168px]'
          }`}
        >
          <div className="flex items-center justify-between text-[9px] md:text-[10px] font-bold leading-none">
            {showTouchControls ? <Heart className="w-3 h-3 text-emerald-300 hud-shadow" /> : <span className="text-white/85 tracking-[0.2em] hud-shadow">HEALTH</span>}
            <span className="font-mono-tabular text-white hud-shadow">{hud.health}</span>
          </div>
          <div
            className={`relative rounded-full bg-black/70 overflow-hidden border border-white/15 ${showTouchControls ? 'h-2' : 'h-2.5'}`}
            title={`Life ${hud.health}/${hud.maxHealth}`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-white/45 transition-all duration-500"
              style={{ width: `${lifePct}%` }}
            />
            <div
              className={`relative h-full transition-all duration-150 ${
                hud.health > 50 ? 'bg-emerald-400' : hud.health > 25 ? 'bg-amber-400' : 'bg-rose-500'
              }`}
              style={{ width: `${lifePct}%` }}
            />
          </div>
          <div className="grid grid-cols-2 gap-1">
            <div
              className="h-1.5 rounded-full bg-black/70 overflow-hidden border border-white/10"
              title={`Armor ${hud.armor}%`}
            >
              <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${hud.armor}%` }} />
            </div>
            <div
              className="h-1.5 rounded-full bg-black/70 overflow-hidden border border-white/10"
              title={`Stamina ${hud.stamina}%`}
            >
              <div className="h-full bg-emerald-300 transition-all duration-150" style={{ width: `${hud.stamina}%` }} />
            </div>
          </div>
        </div>
      </div>

      )}

      {/* Mission Banner (Hidden on mobile while TutorialOverlay uses this exact slot so they never stack!) */}
      {!flying && (!showTouchControls || !tutorialActive) && (
        <div
          data-testid="story-tracker"
          className={`absolute ${
            showTouchControls
              ? 'top-[calc(env(safe-area-inset-top)+128px)] left-2 right-2 sm:max-w-[290px] landscape:top-[max(8px,env(safe-area-inset-top))] landscape:left-[80px] landscape:right-auto landscape:max-w-[300px]'
              : 'top-5 left-6 max-w-sm'
          }`}
        >
          <div className="pl-3 pr-2.5 py-1.5 md:py-2 rounded-r-lg hud-glass border-l-[3px] border-amber-400 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] md:text-[11px] font-bold tracking-wider text-amber-400 uppercase truncate">
                {hud.story.missionTitle
                  ? `${hud.story.missionTitle} · ${hud.story.objectiveProgress + 1}/${hud.story.objectiveTotal}`
                  : `LVL ${hud.story.levelNumber} · ${objectiveLabel} ${hud.story.objectiveProgress}/${hud.story.objectiveTotal}`}
              </div>
              <div className="text-[11px] md:text-sm font-medium text-[#f5f2eb] truncate">
                {hud.story.objective}
              </div>
              <div
                className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-label={`${objectiveLabel.toLowerCase()} progress`}
                aria-valuemin={0}
                aria-valuemax={hud.story.objectiveTotal}
                aria-valuenow={hud.story.objectiveProgress}
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${isActivityMission ? 'bg-emerald-300' : 'bg-amber-300'}`}
                  style={{ width: `${objectiveProgress * 100}%` }}
                />
              </div>
            </div>

            {hasObjective && (
              <div className="flex items-center gap-1 shrink-0 pl-1.5 border-l border-white/15">
                <Navigation
                  className="w-3 h-3 md:w-3.5 md:h-3.5 text-amber-400"
                  style={{ transform: `rotate(${hud.story.bearingDeg}deg)` }}
                />
                <span className="font-mono-tabular text-[11px] md:text-xs font-bold text-amber-400">
                  {hud.story.distanceMeters >= 1000 ? `${(hud.story.distanceMeters / 1000).toFixed(1)}km` : `${hud.story.distanceMeters}m`}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mission countdown */}
      {!flying && hud.phase === 'playing' && hud.story.stepTimeLeft !== undefined && (
        <div
          data-testid="mission-timer"
          className={`absolute left-1/2 -translate-x-1/2 top-[max(10px,env(safe-area-inset-top))] px-4 py-1 rounded-full hud-glass font-mono-tabular font-black tracking-wider text-lg md:text-2xl ${
            hud.story.stepTimeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-white'
          }`}
        >
          {Math.floor(hud.story.stepTimeLeft / 60)}:{String(hud.story.stepTimeLeft % 60).padStart(2, '0')}
        </div>
      )}

      {/* Radio / phone dialogue subtitle */}
      {hud.phase === 'playing' && hud.story.dialogue && !hud.airTrip && !hud.bookingAirportId && (
        <div
          data-testid="mission-dialogue"
          className={`absolute left-1/2 -translate-x-1/2 w-[min(92vw,620px)] text-center ${
            showTouchControls ? 'top-[calc(env(safe-area-inset-top)+128px)] landscape:top-[calc(env(safe-area-inset-top)+58px)] landscape:w-[min(40vw,440px)]' : 'bottom-28'
          }`}
        >
          <div className="inline-block px-4 py-2 rounded-xl bg-black/65 backdrop-blur-sm border border-white/10">
            <div className={`font-bold tracking-[0.18em] text-amber-300 uppercase ${showTouchControls ? 'text-[9px]' : 'text-[10px] md:text-xs'}`}>{hud.story.dialogue.speaker}</div>
            <div className={`text-white leading-snug ${showTouchControls ? 'text-[12px]' : 'text-[13px] md:text-base'}`}>{hud.story.dialogue.text}</div>
          </div>
        </div>
      )}

      {/* Top-Right Cluster: Wanted Stars + Action Buttons + Cash/District */}
      <div className="absolute top-[max(8px,env(safe-area-inset-top))] right-2 md:top-5 md:right-6 flex flex-col items-end gap-1">
        <div className="flex items-center gap-1.5 md:gap-2.5">
          {showTouchControls && (
            <div
              className={`items-center gap-0.5 md:gap-1  ${
                hud.wantedLevel === 0 ? 'hidden' : 'flex'
              }`}
              aria-label={`Wanted level ${hud.wantedLevel} of 5`}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= hud.wantedLevel;
                return (
                  <svg
                    key={star}
                    viewBox="0 0 24 24"
                    className={`w-4 h-4 ${
                    active ? 'text-amber-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]' : 'text-slate-900/55'
                    }`}
                    fill={active ? 'currentColor' : 'rgba(15,23,42,0.45)'}
                    stroke={active ? '#ffffff' : 'rgba(255,255,255,0.28)'}
                    strokeWidth="1.6"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                );
              })}
            </div>

          )}
          {/* Utility Buttons: Mobile shows ONLY Cam, Map, Pause (3 icons, 120px) so top bar never overflows */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-black/35 border border-white/10 backdrop-blur-sm pointer-events-auto">
            {!showTouchControls && (
              <>
                <button
                  type="button"
                  data-testid="hud-gamepad-toggle"
                  tabIndex={-1}
                  title={
                    showDesktopGamepad
                      ? 'Hide Desktop Gamepad'
                      : hud.gamepad.connected
                        ? `Gamepad Connected (${hud.gamepad.name}) — Click to show overlay`
                        : 'Toggle On-Screen Desktop Gamepad'
                  }
                  aria-label="Toggle desktop gamepad"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleDesktopGamepad();
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                    showDesktopGamepad
                      ? 'bg-amber-400 border-amber-200 text-[#0a0b0f]'
                      : hud.gamepad.connected
                        ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                        : 'bg-transparent border-transparent text-stone-200 hover:bg-[#1a1d26]'
                  }`}
                >
                  <Gamepad2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  title="Interactive Tutorial"
                  aria-label="Toggle tutorial"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTutorial();
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                    tutorialActive
                      ? 'bg-amber-400 border-amber-200 text-[#0a0b0f]'
                      : 'bg-transparent border-transparent text-amber-300 hover:bg-[#1a1d26]'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  title="Toggle Radio [R]"
                  aria-label="Toggle radio"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleRadio();
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                    hud.radioOn
                      ? 'bg-amber-400 border-amber-200 text-[#0a0b0f]'
                      : 'bg-transparent border-transparent text-stone-200 hover:bg-[#1a1d26]'
                  }`}
                >
                  <Radio className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  title="Next Radio Station [N]"
                  aria-label="Next radio station"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleRadioStation();
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-transparent text-amber-300 hover:bg-[#1a1d26] transition-colors cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              tabIndex={-1}
              title={`Camera: ${CAM_LABELS[hud.cameraMode]} [C]`}
              aria-label="Cycle camera angle"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center border border-transparent text-amber-300 hover:bg-[#1a1d26] transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              title="Open World Map & Fast Travel [M]"
              aria-label="Open interactive map"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMap();
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center border border-transparent text-emerald-400 hover:bg-[#1a1d26] transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4" />
            </button>

            {!showTouchControls && (
              <button
                type="button"
                tabIndex={-1}
                title="Mute Audio"
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center border border-transparent text-stone-200 hover:bg-[#1a1d26] transition-colors cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              title="Menu / Pause [P / Esc]"
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center border border-transparent text-white hover:bg-[#1a1d26] transition-colors cursor-pointer"
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!showTouchControls && (
          <div
            className={`items-center gap-0.5 md:gap-1 mt-0.5 ${
              hud.wantedLevel === 0 ? 'hidden' : 'flex'
            }`}
            aria-label={`Wanted level ${hud.wantedLevel} of 5`}
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= hud.wantedLevel;
              return (
                <svg
                  key={star}
                  viewBox="0 0 24 24"
                  className={`w-5 h-5 md:w-7 md:h-7 ${
                  active ? 'text-amber-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]' : 'text-slate-900/55'
                  }`}
                  fill={active ? 'currentColor' : 'rgba(15,23,42,0.45)'}
                  stroke={active ? '#ffffff' : 'rgba(255,255,255,0.28)'}
                  strokeWidth="1.6"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              );
            })}
          </div>

        )}
        {/* Simple Cash & City Card */}
        {!flying && (
        <div className="text-right px-1 py-0.5 hud-shadow">
          <div className="flex items-baseline justify-end gap-2">
            {hud.hostilesNearby > 0 && (
              <span className="text-[10px] font-bold tracking-wider uppercase text-rose-400">
                {hud.hostilesNearby} Hostile
              </span>
            )}
            {!showTouchControls && (
              <span className="font-mono-tabular text-[11px] font-semibold text-amber-400">
                {hud.kills} KO
              </span>
            )}
            <span className="font-display text-xl sm:text-2xl md:text-4xl text-emerald-300 tracking-wide leading-none">
              ₵{hud.cash.toLocaleString()}
            </span>
          </div>
          <div className="mt-0.5 text-[10px] md:text-xs font-medium text-stone-200 flex items-center justify-end gap-1.5">
            {hud.realm !== 'earth' && (
              <span className="px-1.5 py-0.5 rounded bg-violet-500/25 border border-violet-400/50 text-violet-200 text-[9px] font-bold uppercase tracking-wider">
                {hud.realm === 'iss' ? 'ISS Orbit' : 'Moon'}
              </span>
            )}
            <span className="truncate max-w-[130px] sm:max-w-none">
              {hud.district} · <span className="text-amber-300">{hud.country}</span>
            </span>
            {!showTouchControls && (
              <>
                <span aria-hidden="true" className="text-stone-500">·</span>
                <span>
                  {hud.realm === 'iss'
                    ? '408km Orbit'
                    : hud.realm === 'moon'
                      ? '0.16g Vacuum'
                      : `${hud.timeString} (${hud.weather === 'rain' ? 'Rain' : hud.weather === 'storm' ? 'Thunder' : 'Clear'})`}
                </span>
              </>
            )}
          </div>
        </div>
        )}
        {!flying && hud.realm === 'iss' && hud.phase === 'playing' && (
          <div
            data-testid="iss-transit-bar"
            className="pointer-events-auto px-2.5 py-1.5 rounded-xl bg-[#0b1020]/94 border border-sky-400/45 shadow-lg flex items-center gap-1.5"
          >
            <Orbit className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="text-[10px] font-bold text-sky-200 uppercase tracking-wider hidden sm:inline">
              Orbital Transit:
            </span>
            <button
              type="button"
              onClick={() => onTravelSpace('moon', 'moon-tranquility')}
              className="px-2 py-1 rounded bg-violet-500 hover:bg-violet-400 text-white text-[10px] font-bold cursor-pointer"
            >
              Fly to Moon
            </button>
            <button
              type="button"
              onClick={() => onTravelSpace('earth')}
              className="px-2 py-1 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[10px] font-bold cursor-pointer"
            >
              Return Earth
            </button>
          </div>
        )}
        {hud.isSwimming && hud.phase === 'playing' && (
          <div
            data-testid="swimming-badge"
            className="px-2.5 py-1 rounded-lg bg-[#0d1e2b]/92 border border-cyan-400/55 text-cyan-200 text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 shadow-md"
          >
            <Waves className="w-3.5 h-3.5 text-cyan-300" />
            <span>Swimming{hud.country === 'Ghana' && /volta/i.test(hud.district ?? '') ? ' · Volta River' : ''}</span>
          </div>
        )}
      </div>

      {/* Target Lock / Enemy Life Bar Card — Peripheral Top-Right Column (Never blocks center view!) */}
      {!flying && hud.targetHud && hud.phase === 'playing' && (
        <div
          data-testid="target-health-card"
          className={`absolute right-2 md:right-6 pointer-events-auto px-3 py-1.5 rounded-xl hud-glass border border-rose-500/75 shadow-xl w-[184px] sm:w-[224px] md:w-[254px] flex flex-col gap-1 ${
            showTouchControls
              ? tutorialActive
                ? 'top-[calc(env(safe-area-inset-top)+246px)] landscape:top-[calc(env(safe-area-inset-top)+98px)]'
                : 'top-[calc(env(safe-area-inset-top)+98px)] landscape:top-[calc(env(safe-area-inset-top)+98px)]'
              : 'top-[124px]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white uppercase tracking-wider text-[9px] shrink-0">
                {hud.targetHud.isBoss ? 'BOSS' : hud.targetHud.isLocked ? 'LOCKED' : 'TARGET'}
              </span>
              <span className="text-white truncate">{hud.targetHud.name}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono-tabular text-amber-300">{hud.targetHud.distance}m</span>
              {hud.targetHud.isLocked && (
                <button
                  type="button"
                  aria-label="Unlock target"
                  onClick={onUnlockTarget}
                  className="px-1.5 py-0.5 rounded bg-white/15 hover:bg-rose-500 text-white text-[9px] font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full bg-black/70 overflow-hidden border border-white/15">
              <div
                className="h-full bg-rose-500 transition-all duration-100"
                style={{ width: `${hud.targetHud.health}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[10px] font-bold text-rose-300 shrink-0">
              {hud.targetHud.health}%
            </span>
          </div>
        </div>
      )}

      {/* Transient Stunt / Story / Combat Banner — Peripheral Corner (Never blocks center view!) */}
      {/* Big title cards for mission passed / failed, the way open-world crime games do it */}
      {hud.stuntBanner && !flying && !isGameOver && /^MISSION (PASSED|FAILED)/.test(hud.stuntBanner) && (
        <div data-testid="mission-title-card" className="absolute inset-x-0 top-[30%] flex flex-col items-center pointer-events-none animate-[cardIn_0.35s_ease-out]">
          <div className="w-full py-3 sm:py-4 bg-gradient-to-r from-transparent via-black/70 to-transparent flex flex-col items-center">
            <div
              className={`font-display italic tracking-[0.06em] leading-none hud-shadow ${
                hud.stuntBanner.startsWith('MISSION PASSED') ? 'text-amber-300' : 'text-rose-500'
              } ${showTouchControls ? 'text-4xl' : 'text-6xl md:text-7xl'}`}
            >
              {hud.stuntBanner.startsWith('MISSION PASSED') ? 'MISSION PASSED' : 'MISSION FAILED'}
            </div>
            <div className={`mt-1.5 text-white/90 font-semibold tracking-[0.18em] uppercase ${showTouchControls ? 'text-[11px]' : 'text-sm'}`}>
              {hud.stuntBanner.replace(/^MISSION (PASSED|FAILED) · /, '')}
            </div>
          </div>
        </div>
      )}
      {hud.stuntBanner && !flying && !/^MISSION (PASSED|FAILED)/.test(hud.stuntBanner) && (
        <div
          data-testid="combat-alert-banner"
          className={`absolute text-center text-amber-300 font-display tracking-[0.12em] hud-shadow whitespace-nowrap truncate ${
            showTouchControls
              ? `top-[208px] left-1/2 -translate-x-1/2 max-w-[90vw] text-lg landscape:max-w-[56vw] ${
                  hud.story.dialogue ? 'landscape:top-[150px]' : 'landscape:top-[76px]'
                }`
              : 'top-[17%] left-1/2 -translate-x-1/2 max-w-[min(900px,calc(100vw-3rem))] text-2xl md:text-4xl'
          }`}
        >
          {hud.stuntBanner}
        </div>
      )}

      {/* Walkable Interior Action Panel */}
      {hud.interior && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-auto px-3 py-2 rounded-xl bg-[#101218]/95 border border-amber-400/55 shadow-2xl flex flex-col items-center gap-1.5 ${
            showTouchControls
              ? 'bottom-[138px] landscape:bottom-3.5 max-w-[92vw] landscape:max-w-[270px] landscape:left-[42.5%]'
              : 'bottom-3 max-w-[92vw]'
          }`}
        >
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-300 text-center">
            {hud.interior.shopType === 'bank'
              ? hud.interior.vaultOpen
                ? `Vault Open! Walk Inside to Collect Gold (${hud.interior.vaultLootRemaining} left)`
                : hud.interior.guardAlive
                  ? `${hud.interior.label} · Stop Guard & Crack Steel Vault`
                  : `${hud.interior.label} · Walk to Red Ring & Press [E]`
              : hud.interior.shopType === 'chopbar'
                ? `${hud.interior.label} · Eat or relax`
                : hud.interior.shopType === 'church'
                  ? `${hud.interior.label} · Pray, Sanctuary Blessings & Peace`
                  : `${hud.interior.label}`}
          </div>

          {hud.interior.activeActivity !== 'none' && (
            <div className="w-full max-w-xs flex flex-col gap-1">
              <div className="flex justify-between text-[11px] font-semibold text-cyan-300 uppercase">
                <span>
                  {hud.interior.activeActivity === 'cracking'
                    ? 'Drilling Vault...'
                    : hud.interior.activeActivity === 'eating'
                      ? 'Eating...'
                      : 'Relaxing...'}
                </span>
                <span className="font-mono-tabular">{Math.round(hud.interior.activityProgress * 100)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-100"
                  style={{ width: `${Math.round(hud.interior.activityProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {(hud.interior.shopType === 'home' ||
              hud.interior.shopType === 'apartment' ||
              hud.interior.shopType === 'office' ||
              hud.interior.shopType === 'store') && (
              <button
                type="button"
                onClick={() => onInteriorAction('eat')}
                className="px-3 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {hud.interior.shopType === 'office' ? 'Coffee' : hud.interior.shopType === 'store' ? 'Buy snack (₵30)' : 'Eat'}
              </button>
            )}
            {(hud.interior.shopType === 'home' ||
              hud.interior.shopType === 'apartment' ||
              hud.interior.shopType === 'office' ||
              hud.interior.shopType === 'prayer') && (
              <button
                type="button"
                onClick={() => onInteriorAction('relax')}
                className="px-3 py-1.5 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {hud.interior.shopType === 'prayer' ? 'Quiet moment' : 'Rest'}
              </button>
            )}
            {(hud.interior.shopType === 'home' ||
              hud.interior.shopType === 'apartment' ||
              hud.interior.shopType === 'office' ||
              hud.interior.shopType === 'store' ||
              hud.interior.shopType === 'depot') && (
              <button
                type="button"
                disabled={hud.interior.robbed}
                onClick={() => onInteriorAction('rob')}
                className="px-3 py-1.5 rounded bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white font-bold text-xs cursor-pointer"
              >
                {hud.interior.robbed ? 'Already robbed' : hud.interior.shopType === 'store' ? 'Rob the till' : hud.interior.shopType === 'depot' ? 'Raid the crates' : 'Steal valuables'}
              </button>
            )}
            {hud.interior.shopType === 'armory' && (
              <>
                <button
                  type="button"
                  onClick={() => onInteriorAction('ammo')}
                  className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Ammo (₵250)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('armor')}
                  className="px-3 py-1.5 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Armor (₵400)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('weapons')}
                  className="px-3 py-1.5 rounded bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs cursor-pointer"
                >
                  All Guns (₵900)
                </button>
              </>
            )}
            {hud.interior.shopType === 'chopbar' && (
              <>
                <button
                  type="button"
                  onClick={() => onInteriorAction('eat')}
                  className="px-3 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Eat Meal (₵120)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('relax')}
                  className="px-3 py-1.5 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Relax (Free)
                </button>
              </>
            )}
            {hud.interior.shopType === 'safehouse' && (
              <>
                <button
                  type="button"
                  onClick={() => onInteriorAction('relax')}
                  className="px-3 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Rest &amp; Heal (Free)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('ammo')}
                  className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Stash Ammo (Free)
                </button>
              </>
            )}
            {hud.interior.shopType === 'club' && (
              <>
                <button
                  type="button"
                  onClick={() => onInteriorAction('heal')}
                  className="px-3 py-1.5 rounded bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs cursor-pointer"
                >
                  Drinks &amp; Heal (₵150)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('relax')}
                  className="px-3 py-1.5 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Relax (Free)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('clearheat')}
                  className="px-3 py-1.5 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Clear Stars (₵500)
                </button>
              </>
            )}
            {hud.interior.shopType === 'bank' && (
              <>
                <button
                  type="button"
                  disabled={hud.interior.vaultOpen || hud.interior.activeActivity === 'cracking'}
                  onClick={() => onInteriorAction('crack')}
                  className="px-3 py-1.5 rounded bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white font-bold text-xs cursor-pointer"
                >
                  {hud.interior.robbed
                    ? 'Vault Emptied'
                    : hud.interior.vaultOpen
                      ? `Vault Open (${hud.interior.vaultLootRemaining} Gold)`
                      : hud.interior.activeActivity === 'cracking'
                        ? 'Drilling...'
                        : 'Crack Vault [E]'}
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('clearheat')}
                  className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Clear Heat (₵1,200)
                </button>
              </>
            )}
            {hud.interior.shopType === 'church' && (
              <>
                <button
                  type="button"
                  onClick={() => onInteriorAction('heal')}
                  className="px-3 py-1.5 rounded bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs cursor-pointer"
                >
                  Pray &amp; Bless (Free)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('relax')}
                  className="px-3 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Sanctuary Rest (Free)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('clearheat')}
                  className="px-3 py-1.5 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Clear Stars
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onInteriorAction('exit')}
              className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </div>
      )}

      {/* Mobile Compact Car Speedometer (Portrait: neatly above touch controls | Landscape: safely centered between wheel & pedals) */}
      {showTouchControls && hud.mode === 'driving' && hud.phase === 'playing' && (
        <div
          data-testid="mobile-car-dash"
          className="absolute bottom-[148px] landscape:bottom-3.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg hud-glass border border-amber-400/35 shadow-lg flex items-center gap-2"
        >
          <span className="font-mono-tabular text-base font-bold text-white leading-none">
            {hud.speedMph}
            <span className="text-[9px] font-semibold text-stone-400 ml-0.5">MPH</span>
          </span>
          <span className="font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-[#0a0b0f] leading-none">
            {hud.gear}
          </span>
          <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                hud.vehicleHealth > 45 ? 'bg-emerald-400' : 'bg-rose-500'
              }`}
              style={{ width: `${hud.vehicleHealth}%` }}
            />
          </div>
          {hud.vehicleIsAircraft ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono-tabular font-bold text-sky-300">
                ALT {hud.vehicleAltitudeMeters}m
              </span>
              {hud.vehicleLandingMode ? (
                <span className="px-1 py-0.5 rounded bg-emerald-400/20 border border-emerald-400/50 text-[9px] font-bold text-emerald-300 uppercase">
                  LAND
                </span>
              ) : hud.vehicleAutoHold ? (
                <span className="px-1 py-0.5 rounded bg-sky-400/20 border border-sky-400/50 text-[9px] font-bold text-sky-200 uppercase">
                  HOLD
                </span>
              ) : null}
            </div>
          ) : hud.vehicleIsWatercraft ? (
            <span className="text-[9px] font-bold text-cyan-300 uppercase">BOAT</span>
          ) : (
            hud.vehicleDrifting && (
              <span className="text-[9px] font-bold text-amber-300 uppercase">DRIFT</span>
            )
          )}
        </div>
      )}

      {/* Desktop Bottom-Right Cluster: Context Prompts, Weapon Bar, and Full Car Instrument Dashboard */}
      {!showTouchControls && !flying && (
        <div
          className={`absolute flex flex-col items-end gap-2 ${
            showDesktopGamepad ? 'bottom-[178px] right-4' : 'bottom-4 right-4 md:bottom-5 md:right-6'
          }`}
        >
          {hud.nearbySpaceDestPrompt && (
            <div className="px-3.5 py-2 rounded-lg bg-[#0d1526]/94 border border-sky-400/75 text-sm font-semibold text-sky-200 shadow-lg">
              Press <span className="font-mono-tabular font-bold text-amber-300">{gamepadActive ? 'X' : 'E'}</span> to {/Quest|Spacewalk/.test(hud.district) ? 'use the airlock' : 'board the return capsule'}
            </div>
          )}
          {hud.enterableBuildingName && (
            <div className="px-3.5 py-2 rounded-lg hud-glass border border-emerald-400/60 text-sm font-semibold text-emerald-300 shadow-lg">
              Press <span className="font-mono-tabular font-bold text-amber-300">{gamepadActive ? 'X' : 'E'}</span> to Enter{' '}
              <span className="text-white">{hud.enterableBuildingName}</span>
            </div>
          )}
          {hud.nearbyTraderName && (
            <div className="px-3.5 py-2 rounded-lg hud-glass border border-amber-400/60 text-sm font-semibold text-amber-200 shadow-lg">
              Press <span className="font-mono-tabular font-bold text-amber-300">{gamepadActive ? 'X' : 'E'}</span> to Talk with{' '}
              <span className="text-white">{hud.nearbyTraderName}</span>
            </div>
          )}
          {hud.mode === 'onfoot' && hud.nearbyAirportName && (
            <div className="px-3.5 py-2 rounded-lg hud-glass border border-sky-400/70 text-sm font-medium text-white shadow-lg">
              Press <span className="font-mono-tabular font-bold text-sky-300">{gamepadActive ? 'X' : 'E'}</span> to book a flight at{' '}
              <span className="text-sky-200 font-semibold">{hud.nearbyAirportName}</span>
            </div>
          )}
          {hud.mode === 'onfoot' && hud.nearbyPetName && !hud.nearbyTraderName && !hud.enterableBuildingName && (
            <div className="px-3.5 py-2 rounded-lg hud-glass border border-pink-400/70 text-sm font-medium text-white shadow-lg">
              Press <span className="font-mono-tabular font-bold text-pink-300">{gamepadActive ? 'X' : 'E'}</span> to adopt the{' '}
              <span className="text-pink-200 font-semibold">{hud.nearbyPetName}</span>
              {hud.petName ? <span className="text-stone-300"> (your {hud.petName} goes home)</span> : null}
            </div>
          )}
          {hud.mode === 'onfoot' && (hud.nearbyMountName || hud.ridingName) && (
            <div className="px-3.5 py-2 rounded-lg hud-glass border border-emerald-400/70 text-sm font-medium text-white shadow-lg">
              Press <span className="font-mono-tabular font-bold text-emerald-300">{gamepadActive ? 'Y' : 'F'}</span>{' '}
              {hud.ridingName ? (
                <>
                  to get off the <span className="text-emerald-200 font-semibold">{hud.ridingName}</span> · hold RUN to gallop
                </>
              ) : (
                <>
                  to Ride the <span className="text-emerald-200 font-semibold">{hud.nearbyMountName}</span>
                </>
              )}
            </div>
          )}
          {hud.mode === 'onfoot' && hud.nearbyVehicleName && !hud.nearbyMountName && !hud.ridingName && (
            <div
              className={`px-3.5 py-2 rounded-lg hud-glass border text-sm font-medium text-white shadow-lg ${
                hud.nearbyVehicleIsRocket || hud.nearbyVehicleIsSpacecraft
                  ? 'border-violet-400/80'
                  : hud.nearbyVehicleIsAircraft
                    ? 'border-sky-400/75'
                    : hud.nearbyVehicleIsWatercraft
                      ? 'border-cyan-400/75'
                      : hud.nearbyVehicleNeedsKill
                        ? 'border-rose-400/75'
                        : 'border-white/20'
              }`}
            >
              {hud.nearbyVehicleIsRocket ? (
                <>
                  Press <span className="font-mono-tabular font-bold text-violet-300">{gamepadActive ? 'Y' : 'F'}</span> to{' '}
                  <span className="text-violet-300 font-semibold">Board Orbital Rocket</span>{' '}
                  <span className="text-amber-200 font-semibold">{hud.nearbyVehicleName}</span>
                </>
              ) : hud.nearbyVehicleIsSpacecraft ? (
                <>
                  Press <span className="font-mono-tabular font-bold text-violet-300">{gamepadActive ? 'Y' : 'F'}</span> to{' '}
                  <span className="text-violet-300 font-semibold">Pilot</span>{' '}
                  <span className="text-amber-200 font-semibold">{hud.nearbyVehicleName}</span>
                </>
              ) : hud.nearbyVehicleIsAircraft ? (
                <>
                  Press <span className="font-mono-tabular font-bold text-sky-300">{gamepadActive ? 'Y' : 'F'}</span> to{' '}
                  <span className="text-sky-300 font-semibold">Board &amp; Fly</span>{' '}
                  <span className="text-amber-200 font-semibold">{hud.nearbyVehicleName}</span>
                </>
              ) : hud.nearbyVehicleIsWatercraft ? (
                <>
                  Press <span className="font-mono-tabular font-bold text-cyan-300">{gamepadActive ? 'Y' : 'F'}</span> to{' '}
                  <span className="text-cyan-300 font-semibold">Board &amp; Sail</span>{' '}
                  <span className="text-amber-200 font-semibold">{hud.nearbyVehicleName}</span>
                </>
              ) : hud.nearbyVehicleNeedsKill ? (
                <>
                  Press <span className="font-mono-tabular font-bold text-rose-400">{gamepadActive ? 'Y' : 'F'}</span> to{' '}
                  <span className="text-rose-300 font-semibold">Pull Driver Out</span> &amp; take{' '}
                  <span className="text-amber-300 font-semibold">{hud.nearbyVehicleName}</span>
                </>
              ) : (
                <>
                  Press <span className="font-mono-tabular font-bold text-amber-300">{gamepadActive ? 'Y' : 'F'}</span> to Drive{' '}
                  <span className="text-amber-200 font-semibold">{hud.nearbyVehicleName}</span>
                </>
              )}
            </div>
          )}

          {hud.mode === 'onfoot' ? (
            <div className="pointer-events-auto px-3 py-2 rounded-xl hud-glass border border-white/15 shadow-lg flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-2 text-xs text-white font-semibold">
                {gamepadActive && (
                  <span className="font-mono-tabular text-[10px] text-stone-400">LB / RB</span>
                )}
                <Crosshair className="w-3.5 h-3.5 text-amber-300" />
                <span>{hud.weaponName}</span>
                {hud.weaponId !== 'fists' && (
                  <span className="font-mono-tabular text-amber-300 font-bold">{hud.ammo}</span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {WEAPON_ORDER.map((wId, idx) => {
                  const active = hud.weaponId === wId;
                  const shortName =
                    wId === 'fists'
                      ? 'Fist'
                      : wId === 'pistol'
                        ? 'Pistol'
                        : wId === 'smg'
                          ? 'SMG'
                          : wId === 'shotgun'
                            ? 'Shotgun'
                            : wId === 'bomb'
                              ? 'Bomb'
                              : 'Rifle';
                  return (
                    <button
                      key={wId}
                      type="button"
                      tabIndex={-1}
                      title={`${WEAPON_SPECS[wId].name} [${idx + 1}]`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectWeapon(wId);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400 border-amber-200 text-[#0a0b0f]'
                          : 'bg-white/5 border-white/10 text-stone-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <span className="font-mono-tabular opacity-75 mr-1">{idx + 1}</span>
                      {shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Dedicated Desktop Driving Dashboard & SVG Tachometer */
            <div
              data-testid="desktop-car-dash"
              className="pointer-events-auto px-4 py-3 rounded-xl hud-glass border border-amber-400/35 shadow-2xl flex flex-col gap-2.5 min-w-[264px]"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-300 truncate max-w-[140px]">
                    {hud.vehicleName}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-stone-400">
                    <span>Body {hud.vehicleHealth}%</span>
                    {hud.vehicleIsAircraft ? (
                      <span className="text-sky-300 font-mono-tabular font-bold">
                        · ALT {hud.vehicleAltitudeMeters}m
                      </span>
                    ) : hud.vehicleIsWatercraft ? (
                      <span className="text-cyan-300 font-bold inline-flex items-center gap-0.5">
                        · <Anchor className="w-2.5 h-2.5" /> VESSEL
                      </span>
                    ) : (
                      hud.vehicleDrifting && <span className="text-amber-300 font-bold">· DRIFT</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <svg viewBox="0 0 44 26" className="w-11 h-7" aria-hidden="true">
                    <path
                      d="M 5 22 A 17 17 0 0 1 39 22"
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 5 22 A 17 17 0 0 1 39 22"
                      fill="none"
                      stroke={speedPct > 78 ? '#ef4444' : '#fbbf24'}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={`${Math.round((speedPct / 100) * 54)} 60`}
                    />
                  </svg>
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono-tabular text-2xl font-bold text-white leading-none">
                      {hud.speedMph}
                    </span>
                    <span className="text-[10px] font-semibold text-stone-300">MPH</span>
                    <span className="ml-1 font-mono-tabular text-xs font-bold text-[#0a0b0f] px-1.5 py-0.5 rounded bg-amber-400">
                      {hud.gear}
                    </span>
                  </div>
                </div>
              </div>

              {/* Speedometer & Vehicle Health Bars */}
              <div className="grid grid-cols-2 gap-2">
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" title="Speed">
                  <div className="h-full bg-amber-400 transition-all duration-75" style={{ width: `${speedPct}%` }} />
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" title="Vehicle Health">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.vehicleHealth > 45 ? 'bg-emerald-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${hud.vehicleHealth}%` }}
                  />
                </div>
              </div>

              {/* Rocket Launch Mission Control Console */}
              {hud.vehicleSpacecraftRole === 'rocket' && (
                <div
                  data-testid="rocket-launch-console"
                  className="flex flex-col gap-1.5 pt-1.5 border-t border-violet-400/25"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-violet-300">
                    <span className="flex items-center gap-1">
                      <Rocket className="w-3 h-3" />
                      <span>{hud.rocketLaunching ? 'Main Engines Igniting!' : 'Rocket Launch Destination'}</span>
                    </span>
                    <span className="text-stone-400">{hud.rocketLaunching ? 'Liftoff' : 'Ready'}</span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    {hud.realm !== 'iss' && (
                      <button
                        type="button"
                        disabled={hud.rocketLaunching}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onLaunchRocket('iss');
                        }}
                        className="px-2.5 py-1.5 rounded bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Rocket className="w-3 h-3" />
                        <span>Launch to ISS</span>
                      </button>
                    )}
                    {hud.realm !== 'moon' && (
                      <button
                        type="button"
                        disabled={hud.rocketLaunching}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onLaunchRocket('moon');
                        }}
                        className="px-2.5 py-1.5 rounded bg-violet-400 hover:bg-violet-300 disabled:opacity-50 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Rocket className="w-3 h-3" />
                        <span>Fly to Moon</span>
                      </button>
                    )}
                    {hud.realm !== 'earth' && (
                      <button
                        type="button"
                        disabled={hud.rocketLaunching}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onLaunchRocket('earth');
                        }}
                        className="px-2.5 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Rocket className="w-3 h-3" />
                        <span>Return to Earth</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Flight Autopilot & Safe Landing Row (Aircraft & Alien UFOs) */}
              {(hud.vehicleIsAircraft || hud.vehicleSpacecraftRole === 'ufo') && hud.vehicleSpacecraftRole !== 'rocket' && (
                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10">
                  <span className="text-[10px] font-medium text-sky-200/85">
                    Space Up · Shift Dn
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-auto-hold"
                      tabIndex={-1}
                      title="Toggle Stay in Air Autopilot [L]"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleAutoHold();
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                        hud.vehicleAutoHold
                          ? 'bg-sky-400 border-sky-200 text-slate-950'
                          : 'bg-white/10 border-white/15 text-stone-300 hover:bg-white/15'
                      }`}
                    >
                      <Plane className="w-3 h-3" />
                      <span>{hud.vehicleAutoHold ? 'Stay in Air: ON [L]' : 'Stay in Air [L]'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-land-plane"
                      tabIndex={-1}
                      title="Engage Smooth Landing [V]"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerLanding();
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                        hud.vehicleLandingMode
                          ? 'bg-emerald-400 border-emerald-200 text-slate-950'
                          : 'bg-amber-400/20 border-amber-400/45 text-amber-200 hover:bg-amber-400/35'
                      }`}
                    >
                      <span>{hud.vehicleLandingMode ? 'Landing... [V]' : 'Land [V]'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* On-Screen Vehicle Controls */}
              <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-white/10">
                {hud.vehicleIsPolice && (
                  <button
                    type="button"
                    tabIndex={-1}
                    title="Toggle Police Siren [X]"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleSiren();
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      hud.vehicleSirenOn
                        ? 'bg-amber-400 text-[#0a0b0f]'
                        : 'bg-white/10 text-stone-300 hover:bg-white/15'
                    }`}
                  >
                    <Siren className="w-3.5 h-3.5" />
                    <span>Siren</span>
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  title="Headlights [LB]"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleHeadlights();
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    hud.vehicleHeadlightsOn
                      ? 'bg-amber-300 text-[#0a0b0f]'
                      : 'bg-white/10 text-stone-300 hover:bg-white/15'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Lights</span>
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  title="Honk Horn [H / X]"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onHorn();
                  }}
                  className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-amber-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Horn</span>
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  title={hud.vehicleIsWatercraft ? 'Disembark [F / Y]' : hud.vehicleIsAircraft ? 'Exit Plane [F / Y]' : 'Exit Car [F / Y]'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onEnterExitVehicle();
                  }}
                  className="px-2 py-1 rounded bg-rose-500/90 hover:bg-rose-400 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Knocked Out / Respawn Modal */}
      {isGameOver && (
        <div
          className="absolute inset-0 z-30 flex flex-col items-center justify-center pointer-events-auto p-4 animate-[wastedIn_1.2s_ease-out]"
          style={{ background: 'radial-gradient(ellipse at center, rgba(40,0,0,0.35) 0%, rgba(0,0,0,0.85) 100%)', backdropFilter: 'grayscale(1) contrast(1.15)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Wasted"
        >
          <div className="w-full py-5 bg-gradient-to-r from-transparent via-black/75 to-transparent flex flex-col items-center">
            <h2 className="font-display italic text-7xl sm:text-8xl tracking-[0.08em] text-rose-600 leading-none hud-shadow" style={{ textShadow: '0 0 30px rgba(225,29,72,0.45), 0 3px 0 #000' }}>
              WASTED
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-stone-300 tracking-[0.2em] uppercase">Hospital bill ₵{Math.min(hud.cash, 500).toLocaleString()} · the story goes on</p>
          </div>
          <div className="mt-5 flex items-center gap-6 text-xs text-stone-300">
            <span>Cash <b className="font-mono-tabular text-emerald-400">₵{hud.cash.toLocaleString()}</b></span>
            <span>Takedowns <b className="font-mono-tabular text-amber-300">{hud.kills}</b></span>
            <span>Rep <b className="font-mono-tabular text-amber-200">{hud.story.reputation}</b></span>
          </div>
          <button
            type="button"
            onClick={onRespawn}
            className="mt-6 min-h-[52px] px-8 rounded-full bg-white/95 hover:bg-white text-[#0a0b0f] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-xl"
          >
            <RotateCcw className="w-4 h-4" />
            Get back up
          </button>
        </div>
      )}
    </div>
  );
};
