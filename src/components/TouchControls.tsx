import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Car,
  Crosshair,
  DoorOpen,
  Lightbulb,
  ShoppingBag,
  Siren,
  Volume2,
} from 'lucide-react';
import type { WeaponId } from '../game/types';
import { computeJoystickVector } from '../game/worldLogic';

type TouchAction = 'steerLeft' | 'steerRight' | 'gas' | 'brake' | 'handbrake' | 'sprint' | 'jump';

interface TouchControlsProps {
  mode: 'onfoot' | 'driving';
  nearbyVehicleName: string | null;
  nearbyVehicleNeedsKill: boolean;
  canInteract: boolean;
  interactLabel: string;
  weaponId: WeaponId;
  weaponName: string;
  ammo: number;
  vehicleIsPolice: boolean;
  vehicleSirenOn: boolean;
  vehicleHeadlightsOn: boolean;
  onMove: (x: number, y: number) => void;
  onAction: (action: TouchAction, pressed: boolean) => void;
  onFire: (pressed: boolean) => void;
  onCycleWeapon: () => void;
  onEnterExitVehicle: () => void;
  onInteract: () => void;
  onHorn: () => void;
  onToggleSiren: () => void;
  onToggleHeadlights: () => void;
  onCycleCamera: () => void;
}

const MAX_STICK_RADIUS = 40;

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
  nearbyVehicleName,
  nearbyVehicleNeedsKill,
  canInteract,
  interactLabel,
  weaponId,
  weaponName,
  ammo,
  vehicleIsPolice,
  vehicleSirenOn,
  vehicleHeadlightsOn,
  onMove,
  onAction,
  onFire,
  onCycleWeapon,
  onEnterExitVehicle,
  onInteract,
  onHorn,
  onToggleSiren,
  onToggleHeadlights,
  onCycleCamera,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const wheelPointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const activeBtnPointers = useRef<Map<TouchAction, number>>(new Map());

  const [puckOffset, setPuckOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [wheelSteer, setWheelSteer] = useState<number>(0); // -1 (left) to +1 (right)
  const [steerStyle, setSteerStyle] = useState<'wheel' | 'arrows'>('wheel');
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
    const radius = Math.max(36, rect.width * 0.45);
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
      className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 sm:px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] landscape:pb-2 pointer-events-none select-none"
      data-testid="touch-controls"
    >
      {/* LEFT THUMB ZONE */}
      <div className="pointer-events-auto flex flex-col items-start gap-1.5">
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
            className="relative w-[112px] h-[112px] landscape:w-[96px] landscape:h-[96px] rounded-full bg-[#0b1220]/72 border-2 border-white/25 flex items-center justify-center touch-none shadow-xl"
          >
            <div className="w-[74px] h-[74px] landscape:w-[62px] landscape:h-[62px] rounded-full border border-white/10 pointer-events-none" />
            <div
              className="absolute w-11 h-11 landscape:w-10 landscape:h-10 rounded-full bg-white/92 border-2 border-amber-300 shadow-md pointer-events-none"
              style={{ transform: `translate(${puckOffset.x}px, ${puckOffset.y}px)` }}
            />
          </div>
        ) : (
          <div className="flex flex-col items-start gap-1.5 touch-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setSteerStyle((s) => (s === 'wheel' ? 'arrows' : 'wheel'));
              }}
              className="px-2.5 py-1 rounded-lg bg-[#0b1220]/82 border border-white/20 text-[10px] font-bold uppercase tracking-wider text-amber-300 touch-none cursor-pointer"
            >
              {steerStyle === 'wheel' ? 'Wheel Mode · Switch Arrows' : 'Arrows · Switch Wheel'}
            </button>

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
                className="relative w-[124px] h-[124px] landscape:w-[104px] landscape:h-[104px] rounded-full bg-[#0b1220]/80 border-2 border-white/25 flex items-center justify-center touch-none shadow-2xl"
              >
                <div
                  className="w-[96px] h-[96px] landscape:w-[80px] landscape:h-[80px] rounded-full border-[6px] border-slate-200/90 relative flex items-center justify-center transition-transform duration-75 pointer-events-none"
                  style={{ transform: `rotate(${wheelSteer * 78}deg)` }}
                >
                  {/* Top center yellow rally stripe */}
                  <div className="absolute -top-1.5 w-2.5 h-2 rounded-sm bg-amber-400" />
                  {/* Horizontal & vertical steering spokes */}
                  <div className="absolute inset-x-1 h-2 bg-slate-300/85 rounded-full" />
                  <div className="absolute bottom-1 w-2 h-1/2 bg-slate-300/85 rounded-full" />
                  <div className="w-7 h-7 rounded-full bg-[#0b1220] border-2 border-amber-400 flex items-center justify-center text-[10px] font-bold text-amber-300">
                    ★
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 touch-none">
                <button
                  type="button"
                  aria-label="Steer left"
                  {...holdProps('steerLeft')}
                  className={`w-16 h-16 landscape:w-14 landscape:h-14 rounded-2xl flex items-center justify-center border-2 transition-transform touch-none cursor-pointer ${
                    activeBtns.steerLeft
                      ? 'bg-amber-400 border-white text-slate-950 scale-95'
                      : 'bg-[#0b1220]/82 border-white/25 text-white'
                  }`}
                >
                  <ArrowLeft className="w-7 h-7" />
                </button>
                <button
                  type="button"
                  aria-label="Steer right"
                  {...holdProps('steerRight')}
                  className={`w-16 h-16 landscape:w-14 landscape:h-14 rounded-2xl flex items-center justify-center border-2 transition-transform touch-none cursor-pointer ${
                    activeBtns.steerRight
                      ? 'bg-amber-400 border-white text-slate-950 scale-95'
                      : 'bg-[#0b1220]/82 border-white/25 text-white'
                  }`}
                >
                  <ArrowRight className="w-7 h-7" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT THUMB ZONE */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 landscape:gap-1.5 touch-none">
        {mode === 'onfoot' ? (
          <>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {canInteract && (
                <button
                  type="button"
                  aria-label={interactLabel}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onInteract();
                  }}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-emerald-500 active:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg border border-emerald-200 touch-none cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{interactLabel}</span>
                </button>
              )}
              <button
                type="button"
                aria-label="Cycle weapon"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleWeapon();
                }}
                className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-[#0b1220]/86 active:bg-slate-800 border border-white/25 text-white font-semibold text-xs flex items-center gap-1.5 shadow-lg touch-none cursor-pointer"
              >
                <Crosshair className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate max-w-[78px]">{weaponName.split(' ').pop()}</span>
                {weaponId !== 'fists' && (
                  <span className="font-mono-tabular text-amber-300 font-bold">{ammo}</span>
                )}
              </button>
              {nearbyVehicleName && (
                <button
                  type="button"
                  aria-label={`Enter ${nearbyVehicleName}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onEnterExitVehicle();
                  }}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-lg border touch-none cursor-pointer ${
                    nearbyVehicleNeedsKill
                      ? 'bg-rose-500 active:bg-rose-400 text-white border-rose-200'
                      : 'bg-amber-400 active:bg-amber-300 text-slate-950 border-amber-200'
                  }`}
                >
                  <Car className="w-4 h-4" />
                  <span>{nearbyVehicleNeedsKill ? 'Hijack' : 'Drive'}</span>
                </button>
              )}
            </div>

            <div className="flex items-end gap-2 landscape:gap-1.5">
              <button
                type="button"
                aria-label="Sprint"
                {...holdProps('sprint')}
                className={`w-12 h-12 landscape:w-11 landscape:h-11 rounded-full font-bold text-[11px] tracking-wide border-2 transition-transform touch-none cursor-pointer ${
                  activeBtns.sprint
                    ? 'bg-cyan-400 border-white text-slate-950 scale-95'
                    : 'bg-[#0b1220]/80 border-white/25 text-cyan-200'
                }`}
              >
                RUN
              </button>
              <button
                type="button"
                aria-label="Jump"
                {...holdProps('jump')}
                className={`w-14 h-14 landscape:w-12 landscape:h-12 rounded-full font-bold text-[11px] tracking-wide border-2 transition-transform touch-none cursor-pointer ${
                  activeBtns.jump
                    ? 'bg-rose-400 border-white text-white scale-95'
                    : 'bg-rose-500/90 border-rose-200/60 text-white'
                }`}
              >
                JUMP
              </button>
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
                className={`w-16 h-16 landscape:w-14 landscape:h-14 rounded-full font-bold text-xs tracking-wider border-2 transition-transform touch-none cursor-pointer shadow-lg ${
                  firing
                    ? 'bg-amber-300 border-white text-slate-950 scale-95'
                    : 'bg-amber-500/92 border-amber-200/80 text-slate-950'
                }`}
              >
                {weaponId === 'fists' ? 'HIT' : 'FIRE'}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Car Instrument Controls Strip */}
            <div className="flex items-center gap-1.5">
              {vehicleIsPolice && (
                <button
                  type="button"
                  aria-label="Toggle police siren"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleSiren();
                  }}
                  className={`min-w-[44px] h-11 landscape:h-10 px-2.5 rounded-xl border flex items-center justify-center gap-1 text-[11px] font-bold touch-none cursor-pointer ${
                    vehicleSirenOn
                      ? 'bg-sky-500 border-white text-white'
                      : 'bg-[#0b1220]/82 border-white/25 text-slate-300'
                  }`}
                >
                  <Siren className="w-4 h-4" />
                  <span className="hidden sm:inline">Siren</span>
                </button>
              )}
              <button
                type="button"
                aria-label="Toggle headlights"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleHeadlights();
                }}
                className={`min-w-[44px] h-11 landscape:h-10 px-2.5 rounded-xl border flex items-center justify-center touch-none cursor-pointer ${
                  vehicleHeadlightsOn
                    ? 'bg-amber-300 border-white text-slate-950'
                    : 'bg-[#0b1220]/82 border-white/25 text-slate-300'
                }`}
              >
                <Lightbulb className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Cycle driving camera"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleCamera();
                }}
                className="min-w-[44px] h-11 landscape:h-10 rounded-xl bg-[#0b1220]/82 active:bg-slate-700 border border-white/25 text-cyan-300 flex items-center justify-center touch-none cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Honk horn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onHorn();
                }}
                className="min-w-[44px] h-11 landscape:h-10 rounded-xl bg-[#0b1220]/82 active:bg-slate-700 border border-white/25 text-amber-300 flex items-center justify-center touch-none cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Handbrake drift"
                {...holdProps('handbrake')}
                className={`min-w-[52px] h-11 landscape:h-10 px-2.5 rounded-xl font-bold text-[11px] border transition-transform touch-none cursor-pointer ${
                  activeBtns.handbrake
                    ? 'bg-amber-400 border-white text-slate-950 scale-95'
                    : 'bg-[#0b1220]/82 border-white/25 text-amber-300'
                }`}
              >
                DRIFT
              </button>
              <button
                type="button"
                aria-label="Exit vehicle"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onEnterExitVehicle();
                }}
                className="min-w-[44px] h-11 landscape:h-10 px-2.5 rounded-xl bg-[#0b1220]/82 active:bg-rose-500 border border-rose-400/50 text-white flex items-center justify-center gap-1 text-[11px] font-bold touch-none cursor-pointer"
              >
                <DoorOpen className="w-4 h-4" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>

            {/* Tactile Brake & Gas Pedals */}
            <div className="flex items-end gap-2.5 landscape:gap-2">
              <button
                type="button"
                aria-label="Brake or reverse"
                {...holdProps('brake')}
                className={`w-16 h-16 landscape:w-14 landscape:h-14 rounded-2xl font-bold text-xs tracking-wider border-2 transition-transform touch-none cursor-pointer flex flex-col items-center justify-center gap-1 ${
                  activeBtns.brake
                    ? 'bg-rose-500 border-white text-white scale-95'
                    : 'bg-[#0b1220]/84 border-rose-400/55 text-rose-300'
                }`}
              >
                <span className="w-6 h-1 rounded-full bg-current opacity-60" />
                <span>BRK</span>
                <span className="w-6 h-1 rounded-full bg-current opacity-60" />
              </button>
              <button
                type="button"
                aria-label="Accelerate"
                {...holdProps('gas')}
                className={`w-[68px] h-[78px] landscape:w-[60px] landscape:h-[68px] rounded-2xl font-bold text-sm tracking-wider border-2 transition-transform touch-none cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                  activeBtns.gas
                    ? 'bg-emerald-400 border-white text-slate-950 scale-95'
                    : 'bg-emerald-500/92 border-emerald-200/75 text-slate-950'
                }`}
              >
                <span className="w-7 h-1 rounded-full bg-slate-950/40" />
                <span>GAS</span>
                <span className="w-7 h-1 rounded-full bg-slate-950/40" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
