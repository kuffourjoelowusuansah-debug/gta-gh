import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bomb,
  Car,
  ChevronsUp,
  Crosshair,
  DoorOpen,
  Footprints,
  Hand,
  HandFist,
  Lightbulb,
  Plane,
  Rocket,
  Siren,
  Volume2,
} from 'lucide-react';
import { WeaponIcon } from './ui';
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
  /** Riding a rocket: only Gas does anything (it speeds the trip up). */
  onlyGas?: boolean;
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
  onlyGas = false,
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
    // full lock well inside the rim, so a short push of the thumb is enough
    const radius = Math.max(26, rect.width * 0.31);
    const raw = Math.max(-1, Math.min(1, (clientX - cx) / radius));
    // gentle near the middle for holding a lane, full lock at the end
    const deadzoned = Math.abs(raw) < 0.06 ? 0 : Math.sign(raw) * Math.abs(raw) ** 1.3;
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

  const flyingCraft = vehicleIsAircraft || (vehicleIsSpacecraft && vehicleSpacecraftRole === 'ufo');
  const small = 'rounded-[10px] w-[58px] h-[50px]';
  const vehicleVerb = !nearbyVehicleName
    ? ''
    : nearbyVehicleName.startsWith('Ride ')
      ? 'Ride'
      : nearbyVehicleName.startsWith('Get off')
        ? 'Get off'
        : nearbyVehicleIsRocket
          ? 'Board'
          : nearbyVehicleIsAircraft || nearbyVehicleIsSpacecraft
            ? 'Fly'
            : nearbyVehicleIsWatercraft
              ? 'Sail'
              : nearbyVehicleNeedsKill
                ? 'Hijack'
                : 'Drive';

  if (onlyGas) {
    return (
      <button
        type="button"
        aria-label="Hold to speed up"
        {...holdProps('gas')}
        data-down={Boolean(activeBtns.gas)}
        className="tc tc-main pedal absolute z-20 pointer-events-auto touch-none right-[max(14px,env(safe-area-inset-right))] bottom-[max(14px,env(safe-area-inset-bottom))] w-[84px] h-[124px] !text-[16px]"
      >
        Gas
      </button>
    );
  }

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-20 flex items-end justify-between pl-[max(14px,env(safe-area-inset-left))] pr-[max(14px,env(safe-area-inset-right))] pb-[max(14px,env(safe-area-inset-bottom))] pointer-events-none select-none"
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
            className="relative w-[132px] h-[132px] landscape:w-[124px] landscape:h-[124px] rounded-full bg-night/45 border-[3px] border-white/60 flex items-center justify-center touch-none"
          >
            <svg viewBox="-50 -50 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
              {[0, 90, 180, 270].map((d) => (
                <path key={d} d="M0-43 6-35H-6z" fill="#fff" opacity="0.7" transform={`rotate(${d})`} />
              ))}
            </svg>
            <div
              className="absolute w-14 h-14 landscape:w-[52px] landscape:h-[52px] rounded-full bg-paper shadow-[0_3px_8px_rgba(4,14,19,0.5)] pointer-events-none"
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
                className="relative w-[136px] h-[136px] landscape:w-[128px] landscape:h-[128px] flex items-center justify-center touch-none"
              >
                {/* A real wheel: leather rim, three spokes, horn pad */}
                <svg
                  viewBox="-64 -64 128 128"
                  className="w-full h-full pointer-events-none transition-transform duration-75"
                  style={{ transform: `rotate(${wheelSteer * 95}deg)` }}
                  aria-hidden="true"
                >
                  <circle r="62" fill="rgba(15,32,41,0.35)" />
                  <circle r="54" fill="none" stroke="#0b171d" strokeWidth="15" />
                  <circle r="54" fill="none" stroke="#3a4e57" strokeWidth="10" />
                  <circle r="58.500" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.500" />
                  <path d="M-48-7H48V7L18 13 10 48H-10L-18 13-48 7z" fill="#22343c" stroke="#0b171d" strokeWidth="2" strokeLinejoin="round" />
                  <circle r="17" fill="#0f2029" stroke="#a9c0c8" strokeWidth="2" />
                  <path d="M-9 4 0-8 9 4" fill="none" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="-5" y="-62" width="10" height="16" rx="2" fill="#ffc928" />
                </svg>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 touch-none">
                <button
                  type="button"
                  aria-label="Steer left"
                  {...holdProps('steerLeft')}
                  data-down={Boolean(activeBtns.steerLeft)}
                  className="tc w-[70px] h-[80px] rounded-[12px]"
                >
                  <ArrowLeft className="w-8 h-8" />
                </button>
                <button
                  type="button"
                  aria-label="Steer right"
                  {...holdProps('steerRight')}
                  data-down={Boolean(activeBtns.steerRight)}
                  className="tc w-[70px] h-[80px] rounded-[12px]"
                >
                  <ArrowRight className="w-8 h-8" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT THUMB ZONE */}
      <div
        className="pointer-events-auto flex flex-col items-end gap-2.5 touch-none shrink-0"
        style={{ transform: `scale(${controlScale})`, transformOrigin: 'bottom right' }}
      >
        {mode === 'onfoot' ? (
          <>
            <div className="flex items-center justify-end gap-2">
              {canInteract && (
                <Tap label={interactLabel} onTap={onInteract} className="tc-act">
                  <Hand className="w-5 h-5" />
                  <span className="pt-0.5">{interactLabel}</span>
                </Tap>
              )}
              {nearbyVehicleName && (
                <Tap label={`Enter ${nearbyVehicleName}`} onTap={onEnterExitVehicle} className="tc-act">
                  {nearbyVehicleIsRocket ? (
                    <Rocket className="w-5 h-5" />
                  ) : nearbyVehicleIsAircraft || nearbyVehicleIsSpacecraft ? (
                    <Plane className="w-5 h-5" />
                  ) : nearbyVehicleIsWatercraft ? (
                    <Anchor className="w-5 h-5" />
                  ) : (
                    <Car className="w-5 h-5" />
                  )}
                  <span className="pt-0.5">{vehicleVerb}</span>
                </Tap>
              )}
              <Tap label={`Change weapon, holding ${weaponName}`} onTap={onCycleWeapon} className="h-12 rounded-[9px] px-3 !flex-row !gap-2">
                <WeaponIcon id={weaponId} className="w-10 h-[22px]" />
                {weaponId !== 'fists' && <span className="num font-display text-2xl leading-none pt-1">{ammo}</span>}
              </Tap>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label={isSwimming ? 'Swim faster' : 'Run'}
                {...holdProps('sprint')}
                data-down={Boolean(activeBtns.sprint)}
                className="tc rounded-full w-[62px] h-[62px]"
              >
                <Footprints className="w-6 h-6" />
                {isSwimming ? 'Swim' : 'Run'}
              </button>
              <button
                type="button"
                aria-label="Jump"
                {...holdProps('jump')}
                data-down={Boolean(activeBtns.jump)}
                className="tc rounded-full w-[66px] h-[66px]"
              >
                <ChevronsUp className="w-6 h-6" />
                Jump
              </button>
              <div className="flex flex-col items-center gap-2.5">
                {onKick && (
                  <Tap label="Kick" testId="touch-kick" onTap={onKick} className="rounded-full w-[62px] h-[62px]">
                    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
                      <path d="M3 3h6l1 9 10 3.500c1.200.500 2 1.500 2 3V21H4l-1-6z" />
                    </svg>
                    Kick
                  </Tap>
                )}
                <button
                  type="button"
                  data-testid="touch-fire"
                  aria-label={weaponId === 'fists' ? 'Punch' : weaponId === 'bomb' ? 'Throw bomb' : 'Fire'}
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
                  data-down={firing}
                  className="tc tc-main rounded-full w-[86px] h-[86px] !text-[15px]"
                >
                  {weaponId === 'fists' ? (
                    <HandFist className="w-9 h-9" />
                  ) : weaponId === 'bomb' ? (
                    <Bomb className="w-9 h-9" />
                  ) : (
                    <Crosshair className="w-9 h-9" />
                  )}
                  {weaponId === 'fists' ? 'Punch' : weaponId === 'bomb' ? 'Throw' : 'Fire'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-end gap-2 max-w-[290px]">
              {vehicleSpacecraftRole === 'rocket' ? (
                (
                  [
                    ['iss', 'Station'],
                    ['moon', 'Moon'],
                    ['earth', 'Earth'],
                  ] as const
                )
                  .filter(([r]) => r !== realm)
                  .map(([r, name]) => (
                    <Tap key={r} label={`Launch to ${name}`} disabled={rocketLaunching} onTap={() => onLaunchRocket?.(r)} className="tc-act">
                      <Rocket className="w-5 h-5" />
                      <span className="pt-0.5">{rocketLaunching ? 'Starting' : name}</span>
                    </Tap>
                  ))
              ) : flyingCraft ? (
                <>
                  {onToggleAutopilot && (
                    <Tap label="Autopilot to destination" testId="touch-autopilot" on={autopilotOn} onTap={onToggleAutopilot} className={small}>
                      Auto
                    </Tap>
                  )}
                  <Tap label="Hold height" testId="touch-auto-hold" on={vehicleAutoHold} onTap={onToggleAutoHold} className={small}>
                    Hold
                  </Tap>
                  <Tap label="Land" testId="touch-land-plane" on={vehicleLandingMode} onTap={onTriggerLanding} className={small}>
                    Land
                  </Tap>
                </>
              ) : (
                <>
                  <Tap label="Horn" onTap={onHorn} className={small}>
                    <Volume2 className="w-5 h-5" />
                    Horn
                  </Tap>
                  {vehicleIsPolice && (
                    <Tap label="Siren" on={vehicleSirenOn} onTap={onToggleSiren} className={small}>
                      <Siren className="w-5 h-5" />
                      Siren
                    </Tap>
                  )}
                </>
              )}
              {vehicleSpacecraftRole !== 'rocket' && !vehicleIsPolice && (
                <Tap label="Headlights" on={vehicleHeadlightsOn} onTap={onToggleHeadlights} className={small}>
                  <Lightbulb className="w-5 h-5" />
                  Lights
                </Tap>
              )}
              <Tap label="Get out" onTap={onEnterExitVehicle} className={small}>
                <DoorOpen className="w-5 h-5" />
                Exit
              </Tap>
            </div>

            <div className="flex items-end gap-3">
              {flyingCraft && vehicleSpacecraftRole !== 'rocket' && (
                <div className="flex flex-col gap-2">
                  <button type="button" aria-label="Climb" {...holdProps('pitchUp')} data-down={Boolean(activeBtns.pitchUp)} className="tc rounded-[10px] w-[60px] h-[46px]">
                    <ArrowUp className="w-5 h-5" />
                    Up
                  </button>
                  <button type="button" aria-label="Dive" {...holdProps('pitchDown')} data-down={Boolean(activeBtns.pitchDown)} className="tc rounded-[10px] w-[60px] h-[46px]">
                    <ArrowDown className="w-5 h-5" />
                    Down
                  </button>
                </div>
              )}
              {!flyingCraft && vehicleSpacecraftRole !== 'rocket' && !vehicleIsWatercraft && (
                <button
                  type="button"
                  aria-label="Handbrake, to drift"
                  {...holdProps('handbrake')}
                  data-down={Boolean(activeBtns.handbrake)}
                  className="tc rounded-full w-[62px] h-[62px]"
                >
                  <span className="w-6 h-6 rounded-full border-[2.500px] border-current flex items-center justify-center text-[15px] font-black pt-0.5">P</span>
                  Drift
                </button>
              )}
              {vehicleSpacecraftRole !== 'rocket' && (
                <button
                  type="button"
                  data-testid="touch-vehicle-fire"
                  aria-label="Shoot"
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
                  data-down={firing}
                  className="tc tc-main rounded-full w-[70px] h-[70px] !text-[14px]"
                >
                  <Crosshair className="w-7 h-7" />
                  Fire
                </button>
              )}
              <button
                type="button"
                aria-label="Brake or reverse"
                {...holdProps('brake')}
                data-down={Boolean(activeBtns.brake)}
                className="tc pedal w-[78px] h-[74px] !text-[14px]"
              >
                Brake
              </button>
              <button
                type="button"
                aria-label="Gas"
                {...holdProps('gas')}
                data-down={Boolean(activeBtns.gas)}
                className="tc tc-main pedal w-[72px] h-[112px] !text-[16px]"
              >
                Gas
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/** A button that acts the moment it is touched. */
const Tap: React.FC<{
  label: string;
  onTap: () => void;
  className?: string;
  on?: boolean;
  disabled?: boolean;
  testId?: string;
  children: React.ReactNode;
}> = ({ label, onTap, className = '', on, disabled, testId, children }) => (
  <button
    type="button"
    aria-label={label}
    data-testid={testId}
    data-on={on}
    disabled={disabled}
    onPointerDown={(e) => {
      e.stopPropagation();
      if (!disabled) onTap();
    }}
    className={`tc ${className}`}
  >
    {children}
  </button>
);
