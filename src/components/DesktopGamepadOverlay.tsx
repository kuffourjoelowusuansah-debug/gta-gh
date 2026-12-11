import React, { useEffect, useRef, useState } from 'react';
import { Compass, Gamepad2, Pause } from 'lucide-react';
import type { GamepadButtonsState } from '../game/gamepad';
import { computeJoystickVector } from '../game/worldLogic';

interface DesktopGamepadOverlayProps {
  mode: 'onfoot' | 'driving';
  nearbyVehicleName: string | null;
  nearbyVehicleNeedsKill: boolean;
  canInteract: boolean;
  interactLabel: string;
  weaponName: string;
  vehicleIsPolice: boolean;
  hasLockedTarget: boolean;
  physicalGamepadName: string | null;
  onVirtualUpdate: (
    patch: {
      active: boolean;
      leftX?: number;
      leftY?: number;
      rightX?: number;
      rightY?: number;
      ltValue?: number;
      rtValue?: number;
      buttons?: Partial<GamepadButtonsState>;
    } | null,
  ) => void;
  onDisableVirtual: () => void;
}

const STICK_RADIUS = 32;

function capturePtr(el: Element, id: number) {
  try {
    if (typeof el.setPointerCapture === 'function') {
      el.setPointerCapture(id);
    }
  } catch {
    // ignore pointer capture issues
  }
}

export const DesktopGamepadOverlay: React.FC<DesktopGamepadOverlayProps> = ({
  mode,
  nearbyVehicleName,
  nearbyVehicleNeedsKill,
  canInteract,
  interactLabel,
  weaponName,
  vehicleIsPolice,
  hasLockedTarget,
  physicalGamepadName,
  onVirtualUpdate,
  onDisableVirtual,
}) => {
  const leftPadRef = useRef<HTMLDivElement | null>(null);
  const rightPadRef = useRef<HTMLDivElement | null>(null);
  const leftPointerId = useRef<number | null>(null);
  const rightPointerId = useRef<number | null>(null);
  const btnPointers = useRef<Map<keyof GamepadButtonsState, number>>(new Map());

  const [leftOffset, setLeftOffset] = useState({ x: 0, y: 0 });
  const [rightOffset, setRightOffset] = useState({ x: 0, y: 0 });
  const [pressed, setPressed] = useState<Partial<Record<keyof GamepadButtonsState, boolean>>>({});

  const emitBtn = (key: keyof GamepadButtonsState, down: boolean) => {
    if (!down) btnPointers.current.delete(key);
    setPressed((prev) => (prev[key] === down ? prev : { ...prev, [key]: down }));
    const patch: {
      active: boolean;
      ltValue?: number;
      rtValue?: number;
      buttons: Partial<GamepadButtonsState>;
    } = {
      active: true,
      buttons: { [key]: down },
    };
    if (key === 'lt') patch.ltValue = down ? 1 : 0;
    if (key === 'rt') patch.rtValue = down ? 1 : 0;
    onVirtualUpdate(patch);
  };

  const updateStick = (side: 'left' | 'right', clientX: number, clientY: number) => {
    const el = side === 'left' ? leftPadRef.current : rightPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const vec = computeJoystickVector(clientX - cx, clientY - cy, STICK_RADIUS, 0.14);
    if (side === 'left') {
      setLeftOffset({ x: vec.clampedDx, y: vec.clampedDy });
      onVirtualUpdate({ active: true, leftX: vec.x, leftY: vec.y });
    } else {
      setRightOffset({ x: vec.clampedDx, y: vec.clampedDy });
      onVirtualUpdate({ active: true, rightX: vec.x, rightY: vec.y });
    }
  };

  const releaseStick = (side: 'left' | 'right') => {
    if (side === 'left') {
      leftPointerId.current = null;
      setLeftOffset({ x: 0, y: 0 });
      onVirtualUpdate({ active: true, leftX: 0, leftY: 0 });
    } else {
      rightPointerId.current = null;
      setRightOffset({ x: 0, y: 0 });
      onVirtualUpdate({ active: true, rightX: 0, rightY: 0 });
    }
  };

  useEffect(() => {
    onVirtualUpdate({
      active: true,
      leftX: 0,
      leftY: 0,
      rightX: 0,
      rightY: 0,
      ltValue: 0,
      rtValue: 0,
      buttons: {},
    });
    return () => {
      onVirtualUpdate(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (leftPointerId.current === e.pointerId) updateStick('left', e.clientX, e.clientY);
      if (rightPointerId.current === e.pointerId) updateStick('right', e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (leftPointerId.current === e.pointerId) releaseStick('left');
      if (rightPointerId.current === e.pointerId) releaseStick('right');
      for (const [key, pid] of btnPointers.current.entries()) {
        if (pid === e.pointerId) emitBtn(key, false);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const holdBtnProps = (key: keyof GamepadButtonsState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      btnPointers.current.set(key, e.pointerId);
      capturePtr(e.currentTarget, e.pointerId);
      emitBtn(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      emitBtn(key, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.stopPropagation();
      emitBtn(key, false);
    },
    onLostPointerCapture: () => emitBtn(key, false),
  });

  const yLabel = mode === 'driving' ? 'EXIT' : nearbyVehicleNeedsKill ? 'HIJACK' : nearbyVehicleName ? 'CAR' : 'CAR';
  const xLabel = mode === 'driving' ? (vehicleIsPolice ? 'HORN' : 'HORN') : canInteract ? interactLabel.toUpperCase() : 'USE';
  const bLabel = mode === 'driving' ? 'DRIFT' : hasLockedTarget ? 'UNLK' : 'DODGE';
  const aLabel = mode === 'driving' ? 'DRIFT' : 'JUMP';

  return (
    <div
      data-testid="desktop-gamepad-overlay"
      className="absolute inset-x-0 bottom-0 z-20 px-4 pb-3.5 flex items-end justify-between gap-3 pointer-events-none select-none"
    >
      {/* LEFT CONTROLLER DECK: LT/LB + Move Stick + D-Pad */}
      <div className="pointer-events-auto rounded-2xl bg-[#0e1017]/94 border border-amber-400/30 shadow-2xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="gamepad-lt"
            aria-label={mode === 'driving' ? 'Brake and reverse trigger' : 'Lock target trigger'}
            {...holdBtnProps('lt')}
            className={`px-3 py-1 rounded-lg text-[10px] font-bold tracking-wider border transition-transform cursor-pointer ${
              pressed.lt
                ? 'bg-rose-500 border-white text-white scale-95'
                : 'bg-[#171a24] border-white/15 text-rose-300 hover:border-rose-400/50'
            }`}
          >
            LT · {mode === 'driving' ? 'BRK' : 'LOCK'}
          </button>
          <button
            type="button"
            data-testid="gamepad-lb"
            aria-label={mode === 'driving' ? 'Toggle headlights' : 'Previous weapon'}
            {...holdBtnProps('lb')}
            className={`px-3 py-1 rounded-lg text-[10px] font-bold tracking-wider border transition-transform cursor-pointer ${
              pressed.lb
                ? 'bg-amber-400 border-white text-zinc-950 scale-95'
                : 'bg-[#171a24] border-white/15 text-stone-200 hover:border-amber-400/50'
            }`}
          >
            LB · {mode === 'driving' ? 'LITE' : 'PREV'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          {/* Left Analog Stick */}
          <div className="flex flex-col items-center gap-1">
            <div
              ref={leftPadRef}
              data-testid="gamepad-left-stick"
              role="slider"
              aria-label="Gamepad left movement stick"
              aria-valuetext="Movement stick"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (leftPointerId.current !== null) return;
                leftPointerId.current = e.pointerId;
                capturePtr(e.currentTarget, e.pointerId);
                updateStick('left', e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (leftPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                updateStick('left', e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (leftPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                releaseStick('left');
              }}
              onPointerCancel={(e) => {
                if (leftPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                releaseStick('left');
              }}
              className="relative w-[92px] h-[92px] rounded-full bg-[#151823] border-2 border-white/20 flex items-center justify-center touch-none shadow-inner cursor-grab active:cursor-grabbing"
            >
              <div className="w-[58px] h-[58px] rounded-full border border-white/10 pointer-events-none" />
              <div
                className="absolute w-10 h-10 rounded-full bg-zinc-200 border-2 border-amber-400 shadow-lg flex items-center justify-center text-[9px] font-bold text-zinc-950 pointer-events-none"
                style={{ transform: `translate(${leftOffset.x}px, ${leftOffset.y}px)` }}
              >
                L3
              </div>
            </div>
            <span className="text-[9px] font-semibold uppercase tracking-wider text-stone-400">
              {mode === 'driving' ? 'Steer' : 'Move'}
            </span>
          </div>

          {/* 4-Way Tactical D-Pad */}
          <div className="grid grid-cols-3 grid-rows-3 gap-1 w-[84px] h-[84px]">
            <div />
            <button
              type="button"
              aria-label="D-Pad Up: Camera angle"
              {...holdBtnProps('dpadUp')}
              className={`rounded-md border text-[9px] font-bold flex items-center justify-center cursor-pointer ${
                pressed.dpadUp ? 'bg-amber-400 border-white text-zinc-950' : 'bg-[#181b25] border-white/15 text-stone-300'
              }`}
            >
              CAM
            </button>
            <div />
            <button
              type="button"
              aria-label="D-Pad Left: Prev weapon or siren"
              {...holdBtnProps('dpadLeft')}
              className={`rounded-md border text-[9px] font-bold flex items-center justify-center cursor-pointer ${
                pressed.dpadLeft ? 'bg-amber-400 border-white text-zinc-950' : 'bg-[#181b25] border-white/15 text-stone-300'
              }`}
            >
              {mode === 'driving' ? 'SRN' : '◀'}
            </button>
            <div className="rounded bg-[#11131b] border border-white/10 flex items-center justify-center text-[8px] font-mono-tabular text-stone-500">
              +
            </div>
            <button
              type="button"
              aria-label="D-Pad Right: Next weapon or station"
              {...holdBtnProps('dpadRight')}
              className={`rounded-md border text-[9px] font-bold flex items-center justify-center cursor-pointer ${
                pressed.dpadRight ? 'bg-amber-400 border-white text-zinc-950' : 'bg-[#181b25] border-white/15 text-stone-300'
              }`}
            >
              {mode === 'driving' ? 'FM▶' : '▶'}
            </button>
            <div />
            <button
              type="button"
              aria-label="D-Pad Down: Toggle Radio"
              {...holdBtnProps('dpadDown')}
              className={`rounded-md border text-[9px] font-bold flex items-center justify-center cursor-pointer ${
                pressed.dpadDown ? 'bg-amber-400 border-white text-zinc-950' : 'bg-[#181b25] border-white/15 text-stone-300'
              }`}
            >
              RAD
            </button>
            <div />
          </div>
        </div>
      </div>

      {/* CENTER CONSOLE BAR: Back(Map) · Gamepad Status · Start(Menu) */}
      <div className="pointer-events-auto px-3 py-1.5 rounded-xl bg-[#0e1017]/94 border border-white/15 shadow-xl flex items-center gap-2.5">
        <button
          type="button"
          aria-label="Gamepad Back button: Open Map"
          {...holdBtnProps('back')}
          className={`px-2.5 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
            pressed.back ? 'bg-emerald-400 border-white text-zinc-950' : 'bg-[#171a24] border-white/15 text-emerald-300'
          }`}
        >
          <Compass className="w-3 h-3" />
          <span>MAP</span>
        </button>

        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-stone-300 px-1">
          <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
          <span className="truncate max-w-[140px]">
            {physicalGamepadName ?? 'Desktop Gamepad'} · {mode === 'driving' ? 'Driving' : weaponName.split(' ').pop()}
          </span>
        </div>

        <button
          type="button"
          aria-label="Gamepad Start button: Pause Menu"
          {...holdBtnProps('start')}
          className={`px-2.5 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
            pressed.start ? 'bg-amber-400 border-white text-zinc-950' : 'bg-[#171a24] border-white/15 text-white'
          }`}
        >
          <Pause className="w-3 h-3" />
          <span>START</span>
        </button>

        <button
          type="button"
          onClick={onDisableVirtual}
          className="px-2 py-1 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-stone-400 hover:text-white cursor-pointer"
          title="Hide on-screen gamepad overlay"
        >
          Hide
        </button>
      </div>

      {/* RIGHT CONTROLLER DECK: RB/RT + Right Camera Stick + Y/X/B/A Diamond */}
      <div className="pointer-events-auto rounded-2xl bg-[#0e1017]/94 border border-amber-400/30 shadow-2xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            data-testid="gamepad-rb"
            aria-label={mode === 'driving' ? 'Next radio station' : 'Next weapon'}
            {...holdBtnProps('rb')}
            className={`px-3 py-1 rounded-lg text-[10px] font-bold tracking-wider border transition-transform cursor-pointer ${
              pressed.rb
                ? 'bg-amber-400 border-white text-zinc-950 scale-95'
                : 'bg-[#171a24] border-white/15 text-stone-200 hover:border-amber-400/50'
            }`}
          >
            RB · {mode === 'driving' ? 'FM' : 'NEXT'}
          </button>
          <button
            type="button"
            data-testid="gamepad-rt"
            aria-label={mode === 'driving' ? 'Accelerate gas trigger' : 'Fire weapon trigger'}
            {...holdBtnProps('rt')}
            className={`px-3.5 py-1 rounded-lg text-[10px] font-bold tracking-wider border transition-transform cursor-pointer ${
              pressed.rt
                ? 'bg-amber-300 border-white text-zinc-950 scale-95'
                : 'bg-amber-500 border-amber-200/80 text-zinc-950 hover:bg-amber-400'
            }`}
          >
            RT · {mode === 'driving' ? 'GAS' : 'FIRE'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          {/* Right Camera Analog Stick */}
          <div className="flex flex-col items-center gap-1">
            <div
              ref={rightPadRef}
              data-testid="gamepad-right-stick"
              role="slider"
              aria-label="Gamepad right camera stick"
              aria-valuetext="Camera orbit stick"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (rightPointerId.current !== null) return;
                rightPointerId.current = e.pointerId;
                capturePtr(e.currentTarget, e.pointerId);
                updateStick('right', e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (rightPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                updateStick('right', e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (rightPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                releaseStick('right');
              }}
              onPointerCancel={(e) => {
                if (rightPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                releaseStick('right');
              }}
              className="relative w-[84px] h-[84px] rounded-full bg-[#151823] border-2 border-white/20 flex items-center justify-center touch-none shadow-inner cursor-grab active:cursor-grabbing"
            >
              <div className="w-[52px] h-[52px] rounded-full border border-white/10 pointer-events-none" />
              <div
                className="absolute w-9 h-9 rounded-full bg-zinc-200 border-2 border-sky-400 shadow-lg flex items-center justify-center text-[9px] font-bold text-zinc-950 pointer-events-none"
                style={{ transform: `translate(${rightOffset.x}px, ${rightOffset.y}px)` }}
              >
                R3
              </div>
            </div>
            <span className="text-[9px] font-semibold uppercase tracking-wider text-stone-400">Look</span>
          </div>

          {/* Y / X / B / A Face Diamond */}
          <div className="grid grid-cols-3 grid-rows-3 gap-1 w-[108px] h-[108px]">
            <div />
            <button
              type="button"
              data-testid="gamepad-y"
              aria-label={`Y button: ${yLabel}`}
              {...holdBtnProps('y')}
              className={`rounded-full border-2 flex flex-col items-center justify-center leading-none transition-transform cursor-pointer ${
                pressed.y
                  ? 'bg-amber-300 border-white text-zinc-950 scale-95'
                  : 'bg-[#1a1d28] border-amber-400/75 text-amber-300'
              }`}
            >
              <span className="text-xs font-extrabold">Y</span>
              <span className="text-[7px] font-bold">{yLabel}</span>
            </button>
            <div />
            <button
              type="button"
              data-testid="gamepad-x"
              aria-label={`X button: ${xLabel}`}
              {...holdBtnProps('x')}
              className={`rounded-full border-2 flex flex-col items-center justify-center leading-none transition-transform cursor-pointer ${
                pressed.x
                  ? 'bg-sky-300 border-white text-zinc-950 scale-95'
                  : 'bg-[#1a1d28] border-sky-400/75 text-sky-300'
              }`}
            >
              <span className="text-xs font-extrabold">X</span>
              <span className="text-[7px] font-bold">{xLabel}</span>
            </button>
            <div />
            <button
              type="button"
              data-testid="gamepad-b"
              aria-label={`B button: ${bLabel}`}
              {...holdBtnProps('b')}
              className={`rounded-full border-2 flex flex-col items-center justify-center leading-none transition-transform cursor-pointer ${
                pressed.b
                  ? 'bg-rose-400 border-white text-white scale-95'
                  : 'bg-[#1a1d28] border-rose-500/75 text-rose-300'
              }`}
            >
              <span className="text-xs font-extrabold">B</span>
              <span className="text-[7px] font-bold">{bLabel}</span>
            </button>
            <div />
            <button
              type="button"
              data-testid="gamepad-a"
              aria-label={`A button: ${aLabel}`}
              {...holdBtnProps('a')}
              className={`rounded-full border-2 flex flex-col items-center justify-center leading-none transition-transform cursor-pointer ${
                pressed.a
                  ? 'bg-emerald-300 border-white text-zinc-950 scale-95'
                  : 'bg-[#1a1d28] border-emerald-400/80 text-emerald-300'
              }`}
            >
              <span className="text-xs font-extrabold">A</span>
              <span className="text-[7px] font-bold">{aLabel}</span>
            </button>
            <div />
          </div>
        </div>
      </div>
    </div>
  );
};
