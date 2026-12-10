import React, { useEffect, useRef } from 'react';
import {
  Camera,
  Compass,
  Crosshair,
  DoorOpen,
  Gamepad2,
  Gauge,
  Navigation,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SkipForward,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { InteractiveMapModal } from './InteractiveMapModal';
import { CHARACTER_ORDER, CHARACTER_PROFILES } from '../game/storyData';
import type {
  CharacterId,
  GraphicsQuality,
  HudSnapshot,
  TimeOfDay,
  WeaponId,
} from '../game/types';
import { GHANA_CITIES, ROAD_SEGMENTS, WEAPON_ORDER, WEAPON_SPECS } from '../game/worldLogic';

export type TouchModePref = 'auto' | 'on' | 'off';

interface GameHudProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  touchModePref: TouchModePref;
  onChangeTouchMode: (pref: TouchModePref) => void;
  onSelectCharacter: (id: CharacterId, restartStory: boolean) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onToggleMap: () => void;
  onFastTravel: (cityId: string) => void;
  onSetWaypoint: (x: number, z: number) => void;
  onSetGraphicsQuality: (q: GraphicsQuality) => void;
  onInteriorAction: (action: 'heal' | 'armor' | 'ammo' | 'weapons' | 'rob' | 'clearheat' | 'exit') => void;
  onTogglePause: () => void;
  onCycleTime: (tod?: TimeOfDay) => void;
  onCycleCamera: () => void;
  onToggleRadio: () => void;
  onCycleRadioStation: () => void;
  onToggleMute: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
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

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  fast: 'Fast 60FPS',
  balanced: 'Balanced',
  high: 'High',
};

const MinimapRadar: React.FC<{ minimap: HudSnapshot['minimap']; compact?: boolean }> = ({
  minimap,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pxSize = compact ? 96 : 152;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = pxSize;
    const half = size / 2;
    const scale = compact ? 0.22 : 0.34;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#18222d';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    const toMapX = (wx: number) => (wx - minimap.playerX) * scale;
    const toMapY = (wz: number) => (wz - minimap.playerZ) * scale;

    // Ghana Biomes / Cities Regions
    ctx.fillStyle = '#6f3e22'; // Tamale Savanna North
    ctx.fillRect(toMapX(-620), toMapY(-620), 860 * scale, 390 * scale);

    ctx.fillStyle = '#23532c'; // Aburi Highlands East
    ctx.fillRect(toMapX(265), toMapY(-620), 355 * scale, 720 * scale);

    ctx.fillStyle = '#2a3747'; // Tema Industrial
    ctx.fillRect(toMapX(265), toMapY(100), 355 * scale, 520 * scale);

    ctx.fillStyle = '#212c3b'; // Kumasi & Accra
    ctx.fillRect(toMapX(-600), toMapY(-210), 820 * scale, 780 * scale);

    // Volta River
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = Math.max(4, 48 * scale);
    ctx.beginPath();
    for (let wz = -620; wz <= 600; wz += 40) {
      const wx = 245 + Math.sin(wz * 0.012) * 16;
      if (wz === -620) ctx.moveTo(toMapX(wx), toMapY(wz));
      else ctx.lineTo(toMapX(wx), toMapY(wz));
    }
    ctx.stroke();

    // Roads
    ctx.strokeStyle = '#64748b';
    ctx.lineCap = 'round';
    for (const r of ROAD_SEGMENTS) {
      ctx.lineWidth = Math.max(1.8, r.width * scale * 0.72);
      ctx.beginPath();
      ctx.moveTo(toMapX(r.x1), toMapY(r.z1));
      ctx.lineTo(toMapX(r.x2), toMapY(r.z2));
      ctx.stroke();
    }

    // Enterable Shops & Garages
    for (const e of minimap.enterables) {
      const ex = toMapX(e.x);
      const ey = toMapY(e.z);
      if (Math.abs(ex) <= half && Math.abs(ey) <= half) {
        ctx.fillStyle = e.shopType === 'garage' ? '#22c55e' : e.shopType === 'armory' ? '#ef4444' : '#38bdf8';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      }
    }

    // Collectibles
    ctx.fillStyle = '#fbbf24';
    for (const c of minimap.collectibles) {
      const cx = toMapX(c.x);
      const cy = toMapY(c.z);
      if (Math.abs(cx) <= half && Math.abs(cy) <= half) {
        ctx.beginPath();
        ctx.arc(cx, cy, compact ? 2.2 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Story / GPS Waypoint
    if (minimap.waypoint) {
      const rawX = toMapX(minimap.waypoint.x);
      const rawY = toMapY(minimap.waypoint.z);
      const pad = 7;
      const edge = half - pad;
      const maxC = Math.max(Math.abs(rawX), Math.abs(rawY));
      const wx = maxC > edge ? (rawX / maxC) * edge : rawX;
      const wy = maxC > edge ? (rawY / maxC) * edge : rawY;

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const s = compact ? 4.5 : 5.5;
      ctx.moveTo(wx, wy - s);
      ctx.lineTo(wx + s, wy);
      ctx.lineTo(wx, wy + s);
      ctx.lineTo(wx - s, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Vehicles
    for (const v of minimap.vehicles) {
      if (v.isDriven || v.destroyed) continue;
      const vx = toMapX(v.x);
      const vy = toMapY(v.z);
      if (Math.abs(vx) <= half && Math.abs(vy) <= half) {
        ctx.fillStyle = v.isPolice ? '#38bdf8' : '#e2e8f0';
        ctx.fillRect(vx - 1.5, vy - 1.5, 3, 3);
      }
    }

    // Player Arrow
    ctx.save();
    const screenAngle = Math.atan2(Math.sin(minimap.heading), Math.cos(minimap.heading));
    ctx.rotate(-screenAngle + Math.PI);
    ctx.fillStyle = '#fb7185';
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
  }, [minimap, pxSize, compact]);

  return (
    <div
      className={`relative rounded-lg overflow-hidden border-2 border-white/25 bg-[#18222d] shadow-xl ${
        compact ? 'w-[96px] h-[96px]' : 'w-[152px] h-[152px]'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={pxSize}
        height={pxSize}
        className="block w-full h-full"
        aria-label="Ghana Radar Minimap"
      />
      <div className="absolute top-1 left-1.5 text-[9px] font-bold tracking-wider text-slate-200/80 uppercase pointer-events-none">
        N
      </div>
    </div>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  showTouchControls,
  touchModePref,
  onChangeTouchMode,
  onSelectCharacter,
  onSelectWeapon,
  onToggleMap,
  onFastTravel,
  onSetWaypoint,
  onSetGraphicsQuality,
  onInteriorAction,
  onTogglePause,
  onCycleTime,
  onCycleCamera,
  onToggleRadio,
  onCycleRadioStation,
  onToggleMute,
  onRespawn,
  onReturnTitle,
}) => {
  const isPaused = hud.phase === 'paused';
  const isGameOver = hud.phase === 'gameover';
  const hasObjective = (!hud.story.completed && hud.story.chaptersTotal > 0) || Boolean(hud.minimap.waypoint);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Peripheral Damage Flash Vignette */}
      {hud.damageFlash > 0.04 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, transparent 52%, rgba(239, 68, 68, 0.72) 100%)',
            opacity: Math.min(0.88, hud.damageFlash * 0.88),
          }}
        />
      )}

      {/* Center Combat Reticle when armed on foot */}
      {hud.phase === 'playing' && hud.mode === 'onfoot' && hud.weaponId !== 'fists' && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <div className="relative w-6 h-6 flex items-center justify-center">
            <span
              className={`w-1 h-1 rounded-full ${
                hud.hostilesNearby > 0 ? 'bg-rose-400' : 'bg-white'
              }`}
            />
            <span className="absolute top-0 w-0.5 h-1.5 bg-white/80" />
            <span className="absolute bottom-0 w-0.5 h-1.5 bg-white/80" />
            <span className="absolute left-0 h-0.5 w-1.5 bg-white/80" />
            <span className="absolute right-0 h-0.5 w-1.5 bg-white/80" />
          </div>
        </div>
      )}

      {/* Minimap + Health / Armor / Stamina Bars */}
      <div
        className={`absolute flex flex-col gap-1.5 ${
          showTouchControls ? 'top-3 left-3' : 'bottom-4 left-4 md:bottom-5 md:left-6'
        }`}
      >
        <MinimapRadar minimap={hud.minimap} compact={showTouchControls} />
        <div className={`grid grid-cols-3 gap-1 ${showTouchControls ? 'w-[96px]' : 'w-[152px]'}`}>
          <div className="h-2 rounded-sm bg-[#0b1220]/85 overflow-hidden border border-white/10" title={`Health ${hud.health}%`}>
            <div className="h-full bg-emerald-400 transition-all duration-150" style={{ width: `${hud.health}%` }} />
          </div>
          <div className="h-2 rounded-sm bg-[#0b1220]/85 overflow-hidden border border-white/10" title={`Armor ${hud.armor}%`}>
            <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${hud.armor}%` }} />
          </div>
          <div className="h-2 rounded-sm bg-[#0b1220]/85 overflow-hidden border border-white/10" title="Stamina">
            <div className="h-full bg-amber-300 transition-all duration-150" style={{ width: `${hud.stamina}%` }} />
          </div>
        </div>
      </div>

      {/* Story / GPS Objective Tracker */}
      <div
        data-testid="story-tracker"
        className={`absolute ${
          showTouchControls ? 'top-[124px] left-3 right-3' : 'top-5 left-6 max-w-sm'
        }`}
      >
        <div className="px-3 py-2 md:px-3.5 md:py-2.5 rounded-lg bg-[#0b1220]/84 border border-white/15 shadow-lg flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] md:text-xs font-semibold tracking-wider text-amber-300 uppercase truncate">
              {hud.characterName} · {hud.story.lifeTitle}
              {hud.story.chaptersTotal > 0 && !hud.story.completed
                ? ` · Ch ${hud.story.chapterIndex + 1}/${hud.story.chaptersTotal}`
                : ''}
            </div>
            <div className="text-xs md:text-sm font-medium text-white truncate">
              {hud.story.objective}
            </div>
          </div>

          {hasObjective && (
            <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-white/15">
              <Navigation
                className="w-3.5 h-3.5 md:w-4 md:h-4 text-amber-300"
                style={{ transform: `rotate(${hud.story.bearingDeg}deg)` }}
              />
              <span className="font-mono-tabular text-xs md:text-sm font-bold text-amber-300">
                {hud.story.distanceMeters}m
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Top-Right Cluster: Wanted Stars, Utility Buttons, Cash/Rep, District */}
      <div className="absolute top-3 right-3 md:top-5 md:right-6 flex flex-col items-end gap-1.5 md:gap-2">
        <div className="flex items-center gap-2 md:gap-3">
          <div className="flex items-center gap-0.5 md:gap-1" aria-label={`Wanted level ${hud.wantedLevel} of 5`}>
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= hud.wantedLevel;
              return (
                <svg
                  key={star}
                  viewBox="0 0 24 24"
                  className={`w-4 h-4 md:w-5 md:h-5 ${active ? 'text-amber-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]' : 'text-slate-900/55'}`}
                  fill={active ? 'currentColor' : 'rgba(15,23,42,0.45)'}
                  stroke={active ? '#ffffff' : 'rgba(255,255,255,0.28)'}
                  strokeWidth="1.6"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              );
            })}
          </div>

          <div className="flex items-center gap-1 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              title="Toggle Ghana Radio [R]"
              aria-label="Toggle radio"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleRadio();
              }}
              className={`min-w-[40px] min-h-[40px] md:min-w-[36px] md:min-h-[36px] md:w-9 md:h-9 rounded-md flex items-center justify-center border transition-colors cursor-pointer ${
                hud.radioOn
                  ? 'bg-amber-400 border-amber-200 text-slate-950'
                  : 'bg-[#0b1220]/82 border-white/15 text-slate-200 hover:bg-[#131e34]'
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
              className="hidden sm:flex min-w-[36px] min-h-[36px] md:w-9 md:h-9 rounded-md items-center justify-center bg-[#0b1220]/82 border border-white/15 text-amber-300 hover:bg-[#131e34] transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              title={`Time: ${TIME_LABELS[hud.timeOfDay]} [T]`}
              aria-label="Cycle time of day"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleTime();
              }}
              className="hidden sm:flex min-w-[36px] min-h-[36px] md:w-9 md:h-9 rounded-md items-center justify-center bg-[#0b1220]/82 border border-white/15 text-amber-300 hover:bg-[#131e34] transition-colors cursor-pointer"
            >
              <Sun className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              title={`Camera: ${CAM_LABELS[hud.cameraMode]} [C]`}
              aria-label="Cycle camera angle"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="min-w-[40px] min-h-[40px] md:min-w-[36px] md:min-h-[36px] md:w-9 md:h-9 rounded-md flex items-center justify-center bg-[#0b1220]/82 border border-white/15 text-cyan-300 hover:bg-[#131e34] transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              title="Ghana Map & Fast Travel [M]"
              aria-label="Open Ghana map"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMap();
              }}
              className="min-w-[40px] min-h-[40px] md:min-w-[36px] md:min-h-[36px] md:w-9 md:h-9 rounded-md flex items-center justify-center bg-[#0b1220]/82 border border-white/15 text-emerald-300 hover:bg-[#131e34] transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              title="Mute Audio"
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hidden sm:flex min-w-[36px] min-h-[36px] md:w-9 md:h-9 rounded-md items-center justify-center bg-[#0b1220]/82 border border-white/15 text-slate-200 hover:bg-[#131e34] transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              title="Pause [P / Esc]"
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="min-w-[40px] min-h-[40px] md:min-w-[36px] md:min-h-[36px] md:w-9 md:h-9 rounded-md flex items-center justify-center bg-[#0b1220]/82 border border-white/15 text-white hover:bg-[#131e34] transition-colors cursor-pointer"
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Cash (₵) + Rep + Kills + District */}
        <div className="text-right px-3 py-1.5 md:px-3.5 md:py-2 rounded-lg bg-[#0b1220]/82 border border-white/12 shadow-lg">
          <div className="flex items-baseline justify-end gap-2">
            {hud.comboCount > 1 && (
              <span className="text-[10px] font-bold tracking-wider uppercase text-amber-300">
                {hud.comboCount}x Combo
              </span>
            )}
            {hud.hostilesNearby > 0 && (
              <span className="text-[10px] font-bold tracking-wider uppercase text-rose-400">
                {hud.hostilesNearby} Hostile
              </span>
            )}
            <span className="font-mono-tabular text-xs font-semibold text-amber-300">
              {hud.kills} KO
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-cyan-300">
              {hud.story.reputation} REP
            </span>
            <span className="font-mono-tabular text-lg md:text-3xl font-bold text-emerald-400 tracking-tight leading-none">
              ₵{hud.cash.toLocaleString()}
            </span>
          </div>
          <div className="mt-1 text-[11px] md:text-sm font-medium text-slate-100 flex items-center justify-end gap-1.5 md:gap-2">
            <span>{hud.district}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>{TIME_LABELS[hud.timeOfDay]}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono-tabular text-amber-300">
              {hud.postcardsFound}/{hud.postcardsTotal}
            </span>
          </div>
          {hud.radioOn && (
            <div className="mt-0.5 text-[11px] text-amber-300 font-medium">
              {hud.radioStation}
            </div>
          )}
        </div>
      </div>

      {/* Transient Stunt / Story / Combat Banner */}
      {hud.stuntBanner && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-md bg-[#0b1220]/94 border border-amber-400/60 text-amber-300 font-display text-lg md:text-2xl tracking-wider shadow-lg whitespace-nowrap ${
            showTouchControls ? 'top-[178px]' : 'top-16'
          }`}
        >
          {hud.stuntBanner}
        </div>
      )}

      {/* Walkable Interior Action Panel */}
      {hud.interior && hud.phase === 'playing' && (
        <div className="absolute bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 pointer-events-auto px-4 py-3 rounded-xl bg-[#0b1220]/92 border border-amber-400/50 shadow-2xl flex flex-col items-center gap-2 max-w-[92vw]">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Inside {hud.interior.label} · Walk to Counter or Choose Action
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {hud.interior.shopType === 'armory' && (
              <>
                <button
                  type="button"
                  onClick={() => onInteriorAction('ammo')}
                  className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Ammo Crate (₵250)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('armor')}
                  className="px-3 py-1.5 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Armor Vest (₵400)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('weapons')}
                  className="px-3 py-1.5 rounded bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs cursor-pointer"
                >
                  Full Arsenal (₵900)
                </button>
              </>
            )}
            {hud.interior.shopType === 'chopbar' && (
              <button
                type="button"
                onClick={() => onInteriorAction('heal')}
                className="px-3 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Buy Jollof &amp; Waakye — Full HP (₵120)
              </button>
            )}
            {hud.interior.shopType === 'safehouse' && (
              <>
                <button
                  type="button"
                  onClick={() => onInteriorAction('heal')}
                  className="px-3 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Rest, Heal &amp; Cool Heat (Free)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('ammo')}
                  className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Grab Stash Ammo (Free)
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
                  VIP Drinks &amp; Heal (₵150)
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('clearheat')}
                  className="px-3 py-1.5 rounded bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Lay Low — Clear Stars (₵500)
                </button>
              </>
            )}
            {hud.interior.shopType === 'bank' && (
              <>
                <button
                  type="button"
                  disabled={hud.interior.robbed}
                  onClick={() => onInteriorAction('rob')}
                  className="px-3 py-1.5 rounded bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white font-bold text-xs cursor-pointer"
                >
                  {hud.interior.robbed ? 'Vault Cleared' : 'Crack Bank Vault (+₵18,000!)'}
                </button>
                <button
                  type="button"
                  onClick={() => onInteriorAction('clearheat')}
                  className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Bribe Officials — Clear Heat (₵1,200)
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onInteriorAction('exit')}
              className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Exit Outside [E]
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Right Cluster: Prompts, Weapons, Speedometer */}
      <div
        className={`absolute flex flex-col items-end gap-2 ${
          showTouchControls ? 'bottom-[172px] right-3' : 'bottom-4 right-4 md:bottom-5 md:right-6'
        }`}
      >
        {!showTouchControls && hud.enterableBuildingName && (
          <div className="px-3.5 py-2 rounded-md bg-[#0b1220]/92 border border-emerald-400/60 text-sm font-semibold text-emerald-300 shadow-lg">
            Press <span className="font-mono-tabular font-bold text-amber-300">E / F</span> to Enter{' '}
            <span className="text-white">{hud.enterableBuildingName}</span>
          </div>
        )}
        {!showTouchControls && hud.nearbyTraderName && (
          <div className="px-3.5 py-2 rounded-md bg-[#0b1220]/92 border border-amber-400/60 text-sm font-semibold text-amber-200 shadow-lg">
            Press <span className="font-mono-tabular font-bold text-amber-300">E</span> to Trade with{' '}
            <span className="text-white">{hud.nearbyTraderName}</span>
          </div>
        )}
        {!showTouchControls && hud.mode === 'onfoot' && hud.nearbyVehicleName && (
          <div
            className={`px-3.5 py-2 rounded-md bg-[#0b1220]/90 border text-sm font-medium text-white shadow-lg ${
              hud.nearbyVehicleNeedsKill ? 'border-rose-400/75' : 'border-white/20'
            }`}
          >
            {hud.nearbyVehicleNeedsKill ? (
              <>
                Press <span className="font-mono-tabular font-bold text-rose-400">F</span> to{' '}
                <span className="text-rose-300 font-semibold">Yank &amp; Kill Driver</span> before stealing{' '}
                <span className="text-amber-300 font-semibold">{hud.nearbyVehicleName}</span>
              </>
            ) : (
              <>
                Press <span className="font-mono-tabular font-bold text-amber-300">F</span> to drive{' '}
                <span className="text-cyan-300 font-semibold">{hud.nearbyVehicleName}</span>
              </>
            )}
          </div>
        )}

        {!showTouchControls && hud.mode === 'onfoot' && (
          <div className="pointer-events-auto px-3 py-2 rounded-lg bg-[#0b1220]/84 border border-white/15 shadow-lg flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-2 text-xs text-white font-semibold">
              <Crosshair className="w-3.5 h-3.5 text-amber-300" />
              <span>{hud.weaponName}</span>
              {hud.weaponId !== 'fists' && (
                <span className="font-mono-tabular text-amber-300 font-bold">{hud.ammo}</span>
              )}
              <span className="text-[10px] text-slate-400 font-normal">[V] Dodge</span>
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
                        ? 'bg-amber-400 border-amber-200 text-slate-950'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span className="font-mono-tabular opacity-75 mr-1">{idx + 1}</span>
                    {shortName}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {hud.mode === 'driving' && (
          <div className="px-3.5 py-2 md:px-4 md:py-3 rounded-lg bg-[#0b1220]/85 border border-white/15 shadow-xl text-right min-w-[140px] md:min-w-[172px]">
            <div className="text-[11px] md:text-xs font-medium text-amber-300 truncate max-w-[190px]">
              {hud.vehicleName}
            </div>
            <div className="flex items-baseline justify-end gap-1.5 md:gap-2 mt-0.5">
              <span className="font-mono-tabular text-2xl md:text-4xl font-bold text-white leading-none">
                {hud.speedMph}
              </span>
              <span className="text-[11px] md:text-xs font-semibold text-slate-300 tracking-wider">MPH</span>
              <span className="ml-1 font-mono-tabular text-xs md:text-sm font-bold text-amber-300 px-1.5 py-0.5 rounded bg-white/10">
                {hud.gear}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Paused Menu Modal */}
      {isPaused && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a14]/82 pointer-events-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
        >
          <div className="w-full max-w-lg p-5 md:p-6 rounded-2xl bg-[#0e1628] border border-white/15 shadow-2xl max-h-[90dvh] overflow-y-auto touch-pan-y overscroll-contain">
            <h2 className="font-display text-3xl md:text-4xl tracking-wider text-white mb-0.5">
              BLACK STAR: GHANA
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mb-4">
              {hud.characterName} · ₵{hud.cash.toLocaleString()} · {hud.story.reputation} Rep · {hud.postcardsFound}/{hud.postcardsTotal} Landmarks
            </p>

            {/* Switch Character Live */}
            <div className="mb-4">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>Switch Playable Character (Keep Position)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 bg-[#080d19] p-1.5 rounded-lg border border-white/10">
                {CHARACTER_ORDER.map((id) => {
                  const prof = CHARACTER_PROFILES[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectCharacter(id, false)}
                      className={`min-h-[36px] px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer truncate ${
                        hud.characterId === id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {prof.alias} · {prof.hometown.split('·')[0].trim()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fast Travel to Ghanaian Cities */}
            <div className="mb-4">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-emerald-300" />
                <span>Quick Jump to Ghanaian City</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 bg-[#080d19] p-1.5 rounded-lg border border-white/10">
                {GHANA_CITIES.map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => onFastTravel(city.id)}
                    className="min-h-[34px] px-2 py-1 text-xs font-semibold rounded bg-white/5 hover:bg-emerald-400 hover:text-slate-950 text-slate-200 transition-colors cursor-pointer truncate"
                  >
                    {city.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Graphics Performance Quality */}
            <div className="mb-4">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-cyan-300" />
                <span>Graphics Performance</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 bg-[#080d19] p-1 rounded-lg border border-white/10">
                {(['fast', 'balanced', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onSetGraphicsQuality(q)}
                    className={`min-h-[36px] py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      hud.graphicsQuality === q
                        ? 'bg-emerald-400 text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {QUALITY_LABELS[q]}
                  </button>
                ))}
              </div>
            </div>

            {/* Time of Day */}
            <div className="mb-4">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Time of Day
              </div>
              <div className="grid grid-cols-4 gap-1.5 bg-[#080d19] p-1 rounded-lg border border-white/10">
                {(['golden', 'noon', 'dawn', 'night'] as TimeOfDay[]).map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    onClick={() => onCycleTime(tod)}
                    className={`min-h-[36px] py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      hud.timeOfDay === tod
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {TIME_LABELS[tod]}
                  </button>
                ))}
              </div>
            </div>

            {/* Touch Controls */}
            <div className="mb-5">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>On-Screen Touch Controls</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 bg-[#080d19] p-1 rounded-lg border border-white/10">
                {(['auto', 'on', 'off'] as TouchModePref[]).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => onChangeTouchMode(pref)}
                    className={`min-h-[36px] py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer ${
                      touchModePref === pref
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {pref}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Resume Exploring Ghana
              </button>
              <button
                type="button"
                onClick={onRespawn}
                className="w-full min-h-[42px] py-2 px-4 rounded-md bg-white/10 hover:bg-white/15 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Respawn at Osu Oxford St · Accra
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full min-h-[42px] py-2 px-4 rounded-md border border-white/15 hover:bg-white/5 text-slate-300 font-medium text-sm transition-colors cursor-pointer"
              >
                Return to Character Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ghana Satellite Map Modal */}
      {hud.mapOpen && (
        <InteractiveMapModal
          hud={hud}
          onClose={onToggleMap}
          onFastTravel={onFastTravel}
          onSetWaypoint={onSetWaypoint}
        />
      )}

      {/* Wasted / Game Over Modal */}
      {isGameOver && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#14040a]/82 pointer-events-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Wasted"
        >
          <div className="w-full max-w-sm p-6 rounded-2xl bg-[#0e1628] border border-rose-500/40 shadow-2xl text-center">
            <h2 className="font-display text-5xl tracking-widest text-rose-400 mb-1">KNOCKED OUT</h2>
            <p className="text-sm text-slate-300 mb-5">
              Korle Bu Clinic patched you up and released you back onto Osu Oxford Street in Accra.
            </p>
            <div className="grid grid-cols-3 gap-2 mb-5 p-3 rounded-lg bg-[#080d19] border border-white/10 text-xs">
              <div>
                <div className="text-slate-400">Cash</div>
                <div className="font-mono-tabular text-emerald-400 font-bold text-sm">₵{hud.cash.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-400">Eliminations</div>
                <div className="font-mono-tabular text-amber-300 font-bold text-sm">{hud.kills}</div>
              </div>
              <div>
                <div className="text-slate-400">Rep</div>
                <div className="font-mono-tabular text-cyan-300 font-bold text-sm">{hud.story.reputation}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onRespawn}
              className="w-full min-h-[48px] py-3 px-4 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Respawn in Accra
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
