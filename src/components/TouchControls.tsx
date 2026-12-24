import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Crosshair,
  DoorOpen,
  Lightbulb,
  Plane,
  Rocket,
  ShoppingBag,
  Siren,
  Volume2,
} from 'lucide-react';
import type { WeaponId, WorldRealm } from '../game/types';
import { computeJoystickVector } from '../game/worldLogic';

type TouchAction =
  | 'steerLeft'
  | 'steerRight'
  | 'gas'
  | 'brake'
  | 'handbrake'
  | 'sprint'
  | 'jump'
  | 'pitchUp'
  | 'pitchDown';

interface TouchControlsProps {
  mode: 'onfoot' | 'driving';
  realm?: WorldRealm;
  isSwimming?: boolean;
  nearbyVehicleName: string | null;
  nearbyVehicleNeedsKill: boolean;
  nearbyVehicleIsAircraft?: boolean;
  nearbyVehicleIsWatercraft?: boolean;
  nearbyVehicleIsSpacecraft?: boolean;
  nearbyVehicleIsRocket?: boolean;
  canInteract: boolean;
  interactLabel: string;
  weaponId: WeaponId;
  weaponName: string;
  ammo: number;
  vehicleIsPolice: boolean;
  vehicleIsAircraft?: boolean;
  vehicleIsWatercraft?: boolean;
  vehicleIsSpacecraft?: boolean;
  vehicleSpacecraftRole?: 'rocket' | 'rover' | 'ufo' | null;
  rocketLaunching?: boolean;
  vehicleAutoHold?: boolean;
  vehicleLandingMode?: boolean;
  vehicleSirenOn: boolean;
  vehicleHeadlightsOn: boolean;
  onMove: (x: number, y: number) => void;
  onAction: (action: TouchAction, pressed: boolean) => void;
  onFire: (pressed: boolean) => void;
  onCycleWeapon: () => void;
  onKick?: () => void;
  onEnterExitVehicle: () => void;
  onInteract: () => void;
  onHorn: () => void;
  onToggleSiren: () => void;
  onToggleHeadlights: () => void;
  onToggleAutoHold: () => void;
  onTriggerLanding: () => void;
  onLaunchRocket?: (dest: WorldRealm) => void;
  /** Steering style chosen in Settings (no in-game toggle, so it can't be switched by accident). */
  steerStyle?: 'wheel' | 'arrows';
  /** Control size multiplier chosen in Settings. */
  controlScale?: number;
  autopilotOn?: boolean;
  onToggleAutopilot?: () => void;
}

const MAX_STICK_RADIUS = 44;

function tryCapturePointer(el: Element, pointerId: number) {
  try {
    if (typeof el.setPointerCapture === 'function') {
      el.setPointerCapture(pointerId);
    }
  } catch {
    // ignore pointer capture issues
  }
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  mode,
  realm = 'earth',
  isSwimming = false,
  nearbyVehicleName,
  nearbyVehicleNeedsKill,
  nearbyVehicleIsAircraft = false,
  nearbyVehicleIsWatercraft = false,
  nearbyVehicleIsSpacecraft = false,
  nearbyVehicleIsRocket = false,
  canInteract,
  interactLabel,
  weaponId,
  weaponName,
  ammo,
  vehicleIsPolice,
  vehicleIsAircraft = false,
  vehicleIsWatercraft = false,
  vehicleIsSpacecraft = false,
  vehicleSpacecraftRole = null,
  rocketLaunching = false,
  vehicleAutoHold = true,
  vehicleLandingMode = false,
  vehicleSirenOn,
  vehicleHeadlightsOn,
  onMove,
  onAction,
  onFire,
  onCycleWeapon,
  onKick,
  onEnterExitVehicle,
  onInteract,
  onHorn,
  onToggleSiren,
  onToggleHeadlights,
  onToggleAutoHold,
  onTriggerLanding,
  onLaunchRocket,
  steerStyle = 'wheel',
  controlScale = 1.15,
  autopilotOn = false,
  onToggleAutopilot,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const wheelPointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const activeBtnPointers = useRef<Map<TouchAction, number>>(new Map());

  const [puckOffset, setPuckOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [wheelSteer, setWheelSteer] = useState<number>(0);
  const [activeBtns, setActiveBtns] = useState<Record<string, boolean>>({});
  const [firing, setFiring] = useState(false);

  const setBtn = (key: TouchAction, down: boolean) => {
    if (!down) activeBtnPointers.current.delete(key);
    setActiveBtns((prev) => (prev[key] === down ? prev : { ...prev, [key]: down }));
    onAction(key, down);
  };

  const setFireState = (down: boolean) => {
    if (!down) firePointerId.current = null;
    setFiring(down);
    onFire(down);
  };

  const updateStickFromEvent = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const vec = computeJoystickVector(clientX - cx, clientY - cy, MAX_STICK_RADIUS, 0.14);
    setPuckOffset({ x: vec.clampedDx, y: vec.clampedDy });
    onMove(vec.x, vec.y);
  };

  const releaseStick = () => {
    stickPointerId.current = null;
    setPuckOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const updateWheelFromEvent = (clientX: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const radius = Math.max(32, rect.width * 0.44);
    const raw = Math.max(-1, Math.min(1, (clientX - cx) / radius));
    const deadzoned = Math.abs(raw) < 0.08 ? 0 : raw;
    setWheelSteer(deadzoned);
    onMove(deadzoned, 0);
  };

  const releaseWheel = () => {
    wheelPointerId.current = null;
    setWheelSteer(0);
    onMove(0, 0);
  };

  useEffect(() => {
    const handleGlobalMove = (e: PointerEvent) => {
      if (stickPointerId.current === e.pointerId) {
        updateStickFromEvent(e.clientX, e.clientY);
      }
      if (wheelPointerId.current === e.pointerId) {
        updateWheelFromEvent(e.clientX);
      }
    };
    const handleGlobalUp = (e: PointerEvent) => {
      if (stickPointerId.current === e.pointerId) releaseStick();
      if (wheelPointerId.current === e.pointerId) releaseWheel();
      if (firePointerId.current === e.pointerId) setFireState(false);
      for (const [action, pid] of activeBtnPointers.current.entries()) {
        if (pid === e.pointerId) setBtn(action, false);
      }
    };
    window.addEventListener('pointermove', handleGlobalMove);
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    return () => {
      window.removeEventListener('pointermove', handleGlobalMove);
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    releaseStick();
    releaseWheel();
    setFireState(false);
    for (const action of Array.from(activeBtnPointers.current.keys())) {
      setBtn(action, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, steerStyle]);

  const holdProps = (action: TouchAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      activeBtnPointers.current.set(action, e.pointerId);
      tryCapturePointer(e.currentTarget, e.pointerId);
      setBtn(action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      setBtn(action, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.stopPropagation();
      setBtn(action, false);
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (typeof e.currentTarget.hasPointerCapture === 'function') {
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) return;
        } catch {
          // ignore
        }
      }
      if (activeBtnPointers.current.get(action) === e.pointerId) {
        setBtn(action, false);
      }
    },
    onLostPointerCapture: () => {
      setBtn(action, false);
    },
  });

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 sm:px-5 pb-[max(18px,env(safe-area-inset-bottom))] landscape:pb-[max(14px,env(safe-area-inset-bottom))] pointer-events-none select-none"
      data-testid="touch-controls"
    >
      {/* LEFT THUMB ZONE (Max ~110px wide so center & right never collide on 360px phones) */}
      <div
        className="pointer-events-auto flex flex-col items-start gap-1 shrink-0"
        style={{ transform: `scale(${controlScale})`, transformOrigin: 'bottom left' }}
      >
        {mode === 'onfoot' ? (
          <div
            ref={padRef}
            data-testid="touch-joystick"
            role="slider"
            aria-label="Move joystick"
            aria-valuetext="Movement direction"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (stickPointerId.current !== null) return;
              stickPointerId.current = e.pointerId;
              tryCapturePointer(e.currentTarget, e.pointerId);
              updateStickFromEvent(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (stickPointerId.current !== e.pointerId) return;
              e.stopPropagation();
              updateStickFromEvent(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (stickPointerId.current !== e.pointerId) return;
              e.stopPropagation();
              releaseStick();
            }}
            onPointerCancel={(e) => {
              if (stickPointerId.current !== e.pointerId) return;
              e.stopPropagation();
              releaseStick();
            }}
            className="relative w-[132px] h-[132px] landscape:w-[124px] landscape:h-[124px] rounded-full bg-[#101218]/70 border-2 border-white/30 flex items-center justify-center touch-none shadow-lg backdrop-blur-sm"
          >
            <div className="w-[84px] h-[84px] landscape:w-[78px] landscape:h-[78px] rounded-full border border-white/15 pointer-events-none" />
            <div
              className="absolute w-14 h-14 landscape:w-[52px] landscape:h-[52px] rounded-full bg-white/95 border-2 border-amber-300 shadow-md pointer-events-none"
              style={{ transform: `translate(${puckOffset.x}px, ${puckOffset.y}px)` }}
            />
          </div>
        ) : (
          <div className="flex flex-col items-start gap-1 touch-none">
            {steerStyle === 'wheel' ? (
              <div
                ref={wheelRef}
                role="slider"
                aria-label="Steering wheel"
                aria-valuetext={`${Math.round(wheelSteer * 100)}%`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (wheelPointerId.current !== null) return;
                  wheelPointerId.current = e.pointerId;
                  tryCapturePointer(e.currentTarget, e.pointerId);
                  updateWheelFromEvent(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (wheelPointerId.current !== e.pointerId) return;
                  e.stopPropagation();
                  updateWheelFromEvent(e.clientX);
                }}
                onPointerUp={(e) => {
                  if (wheelPointerId.current !== e.pointerId) return;
                  e.stopPropagation();
                  releaseWheel();
                }}
                onPointerCancel={(e) => {
                  if (wheelPointerId.current !== e.pointerId) return;
                  e.stopPropagation();
                  releaseWheel();
                }}
                className="relative w-[136px] h-[136px] landscape:w-[128px] landscape:h-[128px] rounded-full bg-[#101218]/70 border-2 border-white/30 flex items-center justify-center touch-none shadow-xl backdrop-blur-sm"
              >
                <div
                  className="w-[110px] h-[110px] landscape:w-[102px] landscape:h-[102px] rounded-full border-[6px] border-stone-200/90 relative flex items-center justify-center transition-transform duration-75 pointer-events-none"
                  style={{ transform: `rotate(${wheelSteer * 75}deg)` }}
                >
                  <div className="absolute -top-1.5 w-2 h-2 rounded-sm bg-amber-400" />
                  <div className="absolute inset-x-1 h-1.5 bg-stone-300/85 rounded-full" />
                  <div className="absolute bottom-1 w-1.5 h-1/2 bg-stone-300/85 rounded-full" />
                  <div className="w-6 h-6 rounded-full bg-[#101218] border-2 border-amber-400 flex items-center justify-center text-[9px] font-bold text-amber-300">
                    ★
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 touch-none">
                <button
                  type="button"
                  aria-label="Steer left"
                  {...holdProps('steerLeft')}
                  className={`w-[68px] h-[68px] landscape:w-[64px] landscape:h-[64px] rounded-2xl flex items-center justify-center border-2 transition-transform touch-none cursor-pointer ${
                    activeBtns.steerLeft
                      ? 'bg-amber-400 border-white text-zinc-950 scale-95'
                      : 'bg-[#101218]/86 border-white/28 text-white'
                  }`}
                >
                  <ArrowLeft className="w-8 h-8" />
                </button>
                <button
                  type="button"
                  aria-label="Steer right"
                  {...holdProps('steerRight')}
                  className={`w-[68px] h-[68px] landscape:w-[64px] landscape:h-[64px] rounded-2xl flex items-center justify-center border-2 transition-transform touch-none cursor-pointer ${
                    activeBtns.steerRight
                      ? 'bg-amber-400 border-white text-zinc-950 scale-95'
                      : 'bg-[#101218]/86 border-white/28 text-white'
                  }`}
                >
                  <ArrowRight className="w-8 h-8" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT THUMB ZONE (Max ~190px wide, clean hierarchy, zero overflow) */}
      <div
        className="pointer-events-auto flex flex-col items-end gap-2 touch-none shrink-0"
        style={{ transform: `scale(${controlScale})`, transformOrigin: 'bottom right' }}
      >
        {mode === 'onfoot' ? (
          <>
            <div className="flex items-center justify-end gap-1.5">
              {canInteract && (
                <button
                  type="button"
                  aria-label={interactLabel}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onInteract();
                  }}
                  className="h-12 px-3.5 rounded-2xl bg-emerald-500 active:bg-emerald-400 text-slate-950 font-bold text-[13px] flex items-center gap-1.5 shadow-md border border-emerald-200 touch-none cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{interactLabel}</span>
                </button>
              )}
              {nearbyVehicleName && (
                <button
                  type="button"
                  aria-label={`Enter ${nearbyVehicleName}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onEnterExitVehicle();
                  }}
                  className={`h-12 px-3.5 rounded-2xl font-bold text-[13px] flex items-center gap-1.5 shadow-md border touch-none cursor-pointer ${
                    nearbyVehicleIsRocket || nearbyVehicleIsSpacecraft
                      ? 'bg-violet-400 active:bg-violet-300 text-slate-950 border-violet-200'
                      : nearbyVehicleIsAircraft
                        ? 'bg-sky-400 active:bg-sky-300 text-slate-950 border-sky-200'
                        : nearbyVehicleIsWatercraft
                          ? 'bg-cyan-400 active:bg-cyan-300 text-slate-950 border-cyan-200'
                          : nearbyVehicleNeedsKill
                            ? 'bg-rose-500 active:bg-rose-400 text-white border-rose-200'
                            : 'bg-amber-400 active:bg-amber-300 text-slate-950 border-amber-200'
                  }`}
                >
                  {nearbyVehicleIsRocket ? (
                    <Rocket className="w-3.5 h-3.5" />
                  ) : nearbyVehicleIsAircraft ? (
                    <Plane className="w-3.5 h-3.5" />
                  ) : nearbyVehicleIsWatercraft ? (
                    <Anchor className="w-3.5 h-3.5" />
                  ) : (
                    <Car className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {nearbyVehicleName.startsWith('Ride ') || nearbyVehicleName.startsWith('Get off')
                      ? nearbyVehicleName.split(' ')[0] === 'Ride' ? 'Ride' : 'Get off'
                      : nearbyVehicleIsRocket
                      ? 'Board'
                      : nearbyVehicleIsAircraft
                        ? 'Fly'
                        : nearbyVehicleIsWatercraft
                          ? 'Sail'
                          : nearbyVehicleNeedsKill
                            ? 'Hijack'
                            : 'Drive'}
                  </span>
                </button>
              )}
              <button
                type="button"
                aria-label="Cycle weapon"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleWeapon();
                }}
                className="h-12 px-3.5 rounded-2xl bg-[#101218]/88 active:bg-zinc-800 border border-white/25 text-white font-semibold text-[13px] flex items-center gap-1.5 shadow-md touch-none cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate max-w-[54px]">{weaponName.split(' ').pop()}</span>
                {weaponId !== 'fists' && (
                  <span className="font-mono-tabular text-amber-300 font-bold">{ammo}</span>
                )}
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label={isSwimming ? 'Swim faster' : 'Sprint'}
                {...holdProps('sprint')}
                className={`w-[62px] h-[62px] landscape:w-[58px] landscape:h-[58px] rounded-full font-bold text-[13px] border-2 transition-transform touch-none cursor-pointer ${
                  activeBtns.sprint
                    ? 'bg-amber-400 border-white text-zinc-950 scale-95'
                    : isSwimming
                      ? 'bg-cyan-500/85 border-cyan-200 text-slate-950'
                      : 'bg-[#101218]/86 border-white/28 text-amber-200'
                }`}
              >
                {isSwimming ? 'SWIM' : 'RUN'}
              </button>
              <button
                type="button"
                aria-label="Jump"
                {...holdProps('jump')}
                className={`w-[66px] h-[66px] landscape:w-[62px] landscape:h-[62px] rounded-full font-bold text-[13px] border-2 transition-transform touch-none cursor-pointer ${
                  activeBtns.jump
                    ? 'bg-rose-400 border-white text-white scale-95'
                    : 'bg-rose-500/92 border-rose-200/65 text-white'
                }`}
              >
                JUMP
              </button>
              <div className="flex flex-col items-center gap-2">
              {onKick && (
                <button
                  type="button"
                  data-testid="touch-kick"
                  aria-label="Kick"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onKick();
                  }}
                  className="w-[64px] h-[64px] landscape:w-[58px] landscape:h-[58px] rounded-full font-black text-[12px] tracking-wide border-2 border-sky-200/70 bg-sky-500/90 active:scale-95 active:bg-sky-300 text-slate-950 touch-none cursor-pointer shadow-lg"
                >
                  KICK
                </button>
              )}
              <button
                type="button"
                data-testid="touch-fire"
                aria-label="Fire weapon"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  firePointerId.current = e.pointerId;
                  tryCapturePointer(e.currentTarget, e.pointerId);
                  setFireState(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setFireState(false);
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  setFireState(false);
                }}
                onLostPointerCapture={() => setFireState(false)}
                className={`w-[86px] h-[86px] landscape:w-[80px] landscape:h-[80px] rounded-full font-black text-sm tracking-wide border-2 transition-transform touch-none cursor-pointer shadow-lg ${
                  firing
                    ? 'bg-amber-300 border-white text-slate-950 scale-95'
                    : 'bg-amber-500/95 border-amber-200/85 text-slate-950'
                }`}
              >
                {weaponId === 'fists' ? 'HIT' : weaponId === 'bomb' ? 'BOMB' : 'FIRE'}
              </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {vehicleSpacecraftRole === 'rocket' ? (
              <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-[205px]">
                {realm !== 'iss' && (
                  <button
                    type="button"
                    disabled={rocketLaunching}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onLaunchRocket?.('iss');
                    }}
                    className="h-12 px-3.5 rounded-2xl font-bold text-[10px] border bg-sky-400 border-white text-slate-950 flex items-center gap-1 touch-none cursor-pointer disabled:opacity-50"
                  >
                    <Rocket className="w-3 h-3" />
                    <span>{rocketLaunching ? 'IGNITING' : 'TO ISS'}</span>
                  </button>
                )}
                {realm !== 'moon' && (
                  <button
                    type="button"
                    disabled={rocketLaunching}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onLaunchRocket?.('moon');
                    }}
                    className="h-12 px-3.5 rounded-2xl font-bold text-[10px] border bg-violet-400 border-white text-slate-950 flex items-center gap-1 touch-none cursor-pointer disabled:opacity-50"
                  >
                    <Rocket className="w-3 h-3" />
                    <span>TO MOON</span>
                  </button>
                )}
                {realm !== 'earth' && (
                  <button
                    type="button"
                    disabled={rocketLaunching}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onLaunchRocket?.('earth');
                    }}
                    className="h-12 px-3.5 rounded-2xl font-bold text-[10px] border bg-emerald-400 border-white text-slate-950 flex items-center gap-1 touch-none cursor-pointer disabled:opacity-50"
                  >
                    <Rocket className="w-3 h-3" />
                    <span>EARTH</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Exit rocket"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onEnterExitVehicle();
                  }}
                  className="w-12 h-12 rounded-2xl bg-[#101218]/88 active:bg-rose-500 border border-rose-400/65 text-white flex items-center justify-center touch-none cursor-pointer"
                >
                  <DoorOpen className="w-5 h-5" />
                </button>
              </div>
            ) : vehicleIsAircraft || vehicleIsSpacecraft && vehicleSpacecraftRole === 'ufo' ? (
              <>
                <div className="flex items-center gap-1.5">
                  {onToggleAutopilot && (
                    <button
                      type="button"
                      data-testid="touch-autopilot"
                      aria-label="Autopilot to destination"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onToggleAutopilot();
                      }}
                      className={`h-12 px-3 rounded-2xl font-black text-[12px] border flex items-center gap-1 touch-none cursor-pointer ${
                        autopilotOn ? 'bg-emerald-400 border-white text-slate-950' : 'bg-[#101218]/88 border-emerald-400/60 text-emerald-300'
                      }`}
                    >
                      <Plane className="w-4 h-4" />
                      <span>AUTO</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="touch-auto-hold"
                    aria-label="Toggle stay in air autopilot"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleAutoHold();
                    }}
                    className={`h-12 px-3 rounded-2xl font-bold text-[12px] border flex items-center gap-1 touch-none cursor-pointer ${
                      vehicleAutoHold
                        ? 'bg-sky-400 border-white text-slate-950'
                        : 'bg-[#101218]/88 border-white/25 text-stone-300'
                    }`}
                  >
                    <Plane className="w-3 h-3" />
                    <span>HOLD</span>
                  </button>
                  <button
                    type="button"
                    data-testid="touch-land-plane"
                    aria-label="Land aircraft"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onTriggerLanding();
                    }}
                    className={`h-12 px-3 rounded-2xl font-bold text-[12px] border touch-none cursor-pointer ${
                      vehicleLandingMode
                        ? 'bg-emerald-400 border-white text-slate-950'
                        : 'bg-[#101218]/88 border-amber-400/50 text-amber-200'
                    }`}
                  >
                    <span>LAND</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Exit aircraft"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onEnterExitVehicle();
                    }}
                    className="w-12 h-12 rounded-2xl bg-[#101218]/88 active:bg-rose-500 border border-rose-400/65 text-white flex items-center justify-center touch-none cursor-pointer"
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Toggle headlights"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleHeadlights();
                    }}
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center touch-none cursor-pointer ${
                      vehicleHeadlightsOn
                        ? 'bg-amber-300 border-white text-zinc-950'
                        : 'bg-[#101218]/88 border-white/25 text-stone-300'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Climb aircraft"
                    {...holdProps('pitchUp')}
                    className={`h-12 px-3.5 rounded-2xl font-bold text-[13px] border flex items-center gap-1 transition-transform touch-none cursor-pointer ${
                      activeBtns.pitchUp
                        ? 'bg-sky-400 border-white text-zinc-950 scale-95'
                        : 'bg-[#101218]/88 border-sky-400/50 text-sky-300'
                    }`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>UP</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Dive aircraft"
                    {...holdProps('pitchDown')}
                    className={`h-12 px-3.5 rounded-2xl font-bold text-[13px] border flex items-center gap-1 transition-transform touch-none cursor-pointer ${
                      activeBtns.pitchDown
                        ? 'bg-amber-400 border-white text-zinc-950 scale-95'
                        : 'bg-[#101218]/88 border-white/25 text-amber-300'
                    }`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>DN</span>
                  </button>
                </div>
              </>
            ) : (
              /* Compact 4-Button Driving/Sailing Instrument Row */
              <div className="flex items-center gap-2">
                {vehicleIsPolice ? (
                  <button
                    type="button"
                    aria-label="Toggle police siren"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleSiren();
                    }}
                    className={`w-14 h-14 rounded-2xl border flex items-center justify-center touch-none cursor-pointer ${
                      vehicleSirenOn
                        ? 'bg-sky-400 border-white text-zinc-950'
                        : 'bg-[#101218]/88 border-white/25 text-stone-300'
                    }`}
                  >
                    <Siren className="w-5 h-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Toggle headlights"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleHeadlights();
                    }}
                    className={`w-14 h-14 rounded-2xl border flex items-center justify-center touch-none cursor-pointer ${
                      vehicleHeadlightsOn
                        ? 'bg-amber-300 border-white text-zinc-950'
                        : 'bg-[#101218]/88 border-white/25 text-stone-300'
                    }`}
                  >
                    <Lightbulb className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Honk horn"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onHorn();
                  }}
                  className="w-14 h-14 rounded-2xl bg-[#101218]/88 active:bg-zinc-700 border border-white/25 text-amber-300 flex items-center justify-center touch-none cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
                {!vehicleIsWatercraft && (
                  <button
                    type="button"
                    aria-label="Handbrake drift"
                    {...holdProps('handbrake')}
                    className={`h-14 px-4 rounded-2xl font-bold text-[13px] border transition-transform touch-none cursor-pointer ${
                      activeBtns.handbrake
                        ? 'bg-amber-400 border-white text-zinc-950 scale-95'
                        : 'bg-[#101218]/88 border-white/25 text-amber-300'
                    }`}
                  >
                    DRIFT
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Exit vehicle"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onEnterExitVehicle();
                  }}
                  className="w-14 h-14 rounded-2xl bg-[#101218]/88 active:bg-rose-500 border border-rose-400/65 text-white flex items-center justify-center touch-none cursor-pointer"
                >
                  <DoorOpen className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Tactile Brake & Gas Pedals */}
            <div className="flex items-end gap-3">
              <button
                type="button"
                aria-label="Brake or reverse"
                {...holdProps('brake')}
                className={`w-[80px] h-[78px] landscape:w-[76px] landscape:h-[72px] rounded-2xl font-bold text-[13px] border-2 transition-transform touch-none cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                  activeBtns.brake
                    ? 'bg-rose-500 border-white text-white scale-95'
                    : 'bg-[#101218]/90 border-rose-400/60 text-rose-300'
                }`}
              >
                <span className="w-5 h-0.5 rounded-full bg-current opacity-60" />
                <span>BRK</span>
                <span className="w-5 h-0.5 rounded-full bg-current opacity-60" />
              </button>
              <button
                type="button"
                aria-label="Accelerate"
                {...holdProps('gas')}
                className={`w-[90px] h-[100px] landscape:w-[84px] landscape:h-[92px] rounded-3xl font-black text-sm tracking-wider border-2 transition-transform touch-none cursor-pointer flex flex-col items-center justify-center gap-1 ${
                  activeBtns.gas
                    ? 'bg-emerald-400 border-white text-slate-950 scale-95'
                    : 'bg-emerald-500/95 border-emerald-200/80 text-slate-950'
                }`}
              >
                <span className="w-6 h-0.5 rounded-full bg-slate-950/40" />
                <span>GAS</span>
                <span className="w-6 h-0.5 rounded-full bg-slate-950/40" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
