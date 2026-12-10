import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Car, Crosshair, DoorOpen, ShoppingBag, Volume2 } from 'lucide-react';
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
  onMove: (x: number, y: number) => void;
  onAction: (action: TouchAction, pressed: boolean) => void;
  onFire: (pressed: boolean) => void;
  onCycleWeapon: () => void;
  onEnterExitVehicle: () => void;
  onInteract: () => void;
  onHorn: () => void;
}

const MAX_STICK_RADIUS = 42;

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
  onMove,
  onAction,
  onFire,
  onCycleWeapon,
  onEnterExitVehicle,
  onInteract,
  onHorn,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const activeBtnPointers = useRef<Map<TouchAction, number>>(new Map());
  const [puckOffset, setPuckOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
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

  useEffect(() => {
    const handleGlobalMove = (e: PointerEvent) => {
      if (stickPointerId.current === e.pointerId) {
        updateStickFromEvent(e.clientX, e.clientY);
      }
    };
    const handleGlobalUp = (e: PointerEvent) => {
      if (stickPointerId.current === e.pointerId) releaseStick();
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
    setFireState(false);
    for (const action of Array.from(activeBtnPointers.current.keys())) {
      setBtn(action, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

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
      className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-5 sm:px-6 sm:pb-6 pointer-events-none select-none"
      data-testid="touch-controls"
    >
      {/* Left Thumb Zone */}
      <div className="pointer-events-auto">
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
            className="relative w-[118px] h-[118px] rounded-full bg-[#0b1220]/70 border-2 border-white/25 flex items-center justify-center touch-none shadow-xl"
          >
            <div className="w-20 h-20 rounded-full border border-white/10 pointer-events-none" />
            <div
              className="absolute w-12 h-12 rounded-full bg-white/90 border-2 border-amber-300 shadow-md pointer-events-none"
              style={{ transform: `translate(${puckOffset.x}px, ${puckOffset.y}px)` }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-3 touch-none">
            <button
              type="button"
              aria-label="Steer left"
              {...holdProps('steerLeft')}
              className={`w-16 h-16 rounded-2xl flex items-center justify-center border-2 transition-transform touch-none cursor-pointer ${
                activeBtns.steerLeft
                  ? 'bg-amber-400 border-white text-slate-950 scale-95'
                  : 'bg-[#0b1220]/78 border-white/25 text-white'
              }`}
            >
              <ArrowLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              aria-label="Steer right"
              {...holdProps('steerRight')}
              className={`w-16 h-16 rounded-2xl flex items-center justify-center border-2 transition-transform touch-none cursor-pointer ${
                activeBtns.steerRight
                  ? 'bg-amber-400 border-white text-slate-950 scale-95'
                  : 'bg-[#0b1220]/78 border-white/25 text-white'
              }`}
            >
              <ArrowRight className="w-7 h-7" />
            </button>
          </div>
        )}
      </div>

      {/* Right Thumb Zone */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5 touch-none">
        {mode === 'onfoot' ? (
          <>
            <div className="flex items-center gap-2">
              {canInteract && (
                <button
                  type="button"
                  aria-label={interactLabel}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onInteract();
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500 active:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg border border-emerald-200 touch-none cursor-pointer"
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
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0b1220]/84 active:bg-slate-800 border border-white/25 text-white font-semibold text-xs flex items-center gap-1.5 shadow-lg touch-none cursor-pointer"
              >
                <Crosshair className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate max-w-[90px]">{weaponName.split(' ').pop()}</span>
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
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-lg border touch-none cursor-pointer ${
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
            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label="Sprint"
                {...holdProps('sprint')}
                className={`w-12 h-12 rounded-full font-bold text-[11px] tracking-wide border-2 transition-transform touch-none cursor-pointer ${
                  activeBtns.sprint
                    ? 'bg-cyan-400 border-white text-slate-950 scale-95'
                    : 'bg-[#0b1220]/78 border-white/25 text-cyan-200'
                }`}
              >
                RUN
              </button>
              <button
                type="button"
                aria-label="Jump"
                {...holdProps('jump')}
                className={`w-14 h-14 rounded-full font-bold text-[11px] tracking-wide border-2 transition-transform touch-none cursor-pointer ${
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
                className={`w-16 h-16 rounded-full font-bold text-xs tracking-wider border-2 transition-transform touch-none cursor-pointer shadow-lg ${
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Honk horn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onHorn();
                }}
                className="w-12 h-12 rounded-xl bg-[#0b1220]/78 active:bg-slate-700 border border-white/25 text-amber-300 flex items-center justify-center touch-none cursor-pointer"
              >
                <Volume2 className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Handbrake drift"
                {...holdProps('handbrake')}
                className={`h-12 px-3 rounded-xl font-bold text-xs border transition-transform touch-none cursor-pointer ${
                  activeBtns.handbrake
                    ? 'bg-amber-400 border-white text-slate-950 scale-95'
                    : 'bg-[#0b1220]/78 border-white/25 text-amber-300'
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
                className="w-12 h-12 rounded-xl bg-[#0b1220]/78 active:bg-rose-500 border border-white/25 text-white flex items-center justify-center touch-none cursor-pointer"
              >
                <DoorOpen className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label="Brake or reverse"
                {...holdProps('brake')}
                className={`w-16 h-16 rounded-2xl font-bold text-xs tracking-wider border-2 transition-transform touch-none cursor-pointer ${
                  activeBtns.brake
                    ? 'bg-rose-500 border-white text-white scale-95'
                    : 'bg-[#0b1220]/82 border-rose-400/50 text-rose-300'
                }`}
              >
                BRK
              </button>
              <button
                type="button"
                aria-label="Accelerate"
                {...holdProps('gas')}
                className={`w-[68px] h-[76px] rounded-2xl font-bold text-sm tracking-wider border-2 transition-transform touch-none cursor-pointer ${
                  activeBtns.gas
                    ? 'bg-emerald-400 border-white text-slate-950 scale-95'
                    : 'bg-emerald-500/90 border-emerald-200/70 text-slate-950'
                }`}
              >
                GAS
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
