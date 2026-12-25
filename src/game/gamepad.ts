export interface GamepadButtonsState {
  a: boolean;
  b: boolean;
  x: boolean;
  y: boolean;
  lb: boolean;
  rb: boolean;
  lt: boolean;
  rt: boolean;
  back: boolean;
  start: boolean;
  l3: boolean;
  r3: boolean;
  dpadUp: boolean;
  dpadDown: boolean;
  dpadLeft: boolean;
  dpadRight: boolean;
}

export interface GamepadSnapshot {
  connected: boolean;
  id: string | null;
  leftX: number;
  leftY: number; // +1 is stick pushed Up (forward), -1 is Down (backward)
  rightX: number; // +1 is Right, -1 is Left
  rightY: number; // +1 is Up, -1 is Down
  ltValue: number; // 0..1
  rtValue: number; // 0..1
  buttons: GamepadButtonsState;
}

export interface GamepadButtonLike {
  pressed?: boolean;
  value?: number;
}

export interface GamepadLike {
  id?: string;
  connected?: boolean;
  axes?: readonly number[];
  buttons?: readonly GamepadButtonLike[];
}

export type GamepadButtonKey = keyof GamepadButtonsState;

export type GamepadEdgeMap = Partial<Record<GamepadButtonKey, boolean>>;

export interface GamepadGameplayIntent {
  // Global actions
  pausePressed: boolean;
  mapPressed: boolean;
  cycleCameraPressed: boolean;
  toggleRadioPressed: boolean;
  nextRadioPressed: boolean;

  // Camera look (signed rates in [-1..1])
  lookYawRate: number;
  lookPitchRate: number;

  // On-foot movement & combat
  moveForward: number;
  moveStrafe: number;
  sprint: boolean;
  fireHeld: boolean;
  /** Shooting from a car, boat or plane (RT is the throttle there). */
  vehicleFireHeld: boolean;
  jumpPressed: boolean;
  dodgePressed: boolean;
  /** On foot: right-stick click kicks. */
  kickPressed: boolean;
  interactPressed: boolean;
  enterVehiclePressed: boolean;
  lockTargetPressed: boolean;
  prevWeaponPressed: boolean;
  nextWeaponPressed: boolean;

  // Driving controls
  throttle: number;
  steer: number;
  handbrake: boolean;
  hornPressed: boolean;
  sirenPressed: boolean;
  headlightsPressed: boolean;
}

export type GamepadMenuAction =
  | 'prevTab'
  | 'nextTab'
  | 'confirm'
  | 'back'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | null;

export function createEmptyButtonsState(): GamepadButtonsState {
  return {
    a: false,
    b: false,
    x: false,
    y: false,
    lb: false,
    rb: false,
    lt: false,
    rt: false,
    back: false,
    start: false,
    l3: false,
    r3: false,
    dpadUp: false,
    dpadDown: false,
    dpadLeft: false,
    dpadRight: false,
  };
}

export function createDisconnectedGamepadSnapshot(): GamepadSnapshot {
  return {
    connected: false,
    id: null,
    leftX: 0,
    leftY: 0,
    rightX: 0,
    rightY: 0,
    ltValue: 0,
    rtValue: 0,
    buttons: createEmptyButtonsState(),
  };
}

/**
 * Applies a smooth radial deadzone to a 2D analog stick and remaps the active
 * outer ring cleanly from 0..1 while clamping magnitude to 1.
 */
export function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzone = 0.14,
): { x: number; y: number; magnitude: number } {
  const safeX = Number.isFinite(rawX) ? rawX : 0;
  const safeY = Number.isFinite(rawY) ? rawY : 0;
  const mag = Math.hypot(safeX, safeY);
  if (mag <= deadzone || mag < 1e-6) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const clampedMag = Math.min(1, mag);
  const scaledMag = (clampedMag - deadzone) / Math.max(0.001, 1 - deadzone);
  const scale = scaledMag / mag;
  return {
    x: Math.max(-1, Math.min(1, safeX * scale)),
    y: Math.max(-1, Math.min(1, safeY * scale)),
    magnitude: Math.min(1, scaledMag),
  };
}

function readBtn(buttons: readonly GamepadButtonLike[] | undefined, idx: number): { pressed: boolean; value: number } {
  const b = buttons?.[idx];
  if (!b) return { pressed: false, value: 0 };
  const val = typeof b.value === 'number' && Number.isFinite(b.value) ? Math.max(0, Math.min(1, b.value)) : b.pressed ? 1 : 0;
  return { pressed: Boolean(b.pressed || val > 0.45), value: val };
}

/**
 * Reads a standard W3C mapped Gamepad into a normalized GamepadSnapshot.
 * Y axes are inverted so pushing stick Up yields +1 (forward / look up).
 */
export function readStandardGamepadState(gp: GamepadLike | null | undefined, deadzone = 0.14): GamepadSnapshot {
  if (!gp || gp.connected === false) {
    return createDisconnectedGamepadSnapshot();
  }
  const axes = gp.axes ?? [];
  const btns = gp.buttons ?? [];

  const left = applyRadialDeadzone(axes[0] ?? 0, -(axes[1] ?? 0), deadzone);
  const right = applyRadialDeadzone(axes[2] ?? 0, -(axes[3] ?? 0), deadzone);

  const b0 = readBtn(btns, 0); // A / Cross
  const b1 = readBtn(btns, 1); // B / Circle
  const b2 = readBtn(btns, 2); // X / Square
  const b3 = readBtn(btns, 3); // Y / Triangle
  const b4 = readBtn(btns, 4); // LB / L1
  const b5 = readBtn(btns, 5); // RB / R1
  const b6 = readBtn(btns, 6); // LT / L2
  const b7 = readBtn(btns, 7); // RT / R2
  const b8 = readBtn(btns, 8); // Back / Select / Share
  const b9 = readBtn(btns, 9); // Start / Options
  const b10 = readBtn(btns, 10); // L3
  const b11 = readBtn(btns, 11); // R3
  const b12 = readBtn(btns, 12); // D-Pad Up
  const b13 = readBtn(btns, 13); // D-Pad Down
  const b14 = readBtn(btns, 14); // D-Pad Left
  const b15 = readBtn(btns, 15); // D-Pad Right

  return {
    connected: true,
    id: gp.id ? gp.id : 'Standard Gamepad',
    leftX: left.x,
    leftY: left.y,
    rightX: right.x,
    rightY: right.y,
    ltValue: b6.value,
    rtValue: b7.value,
    buttons: {
      a: b0.pressed,
      b: b1.pressed,
      x: b2.pressed,
      y: b3.pressed,
      lb: b4.pressed,
      rb: b5.pressed,
      lt: b6.pressed,
      rt: b7.pressed,
      back: b8.pressed,
      start: b9.pressed,
      l3: b10.pressed,
      r3: b11.pressed,
      dpadUp: b12.pressed,
      dpadDown: b13.pressed,
      dpadLeft: b14.pressed,
      dpadRight: b15.pressed,
    },
  };
}

const ALL_BUTTON_KEYS: GamepadButtonKey[] = [
  'a',
  'b',
  'x',
  'y',
  'lb',
  'rb',
  'lt',
  'rt',
  'back',
  'start',
  'l3',
  'r3',
  'dpadUp',
  'dpadDown',
  'dpadLeft',
  'dpadRight',
];

export function diffGamepadButtons(
  prev: GamepadButtonsState,
  next: GamepadButtonsState,
): { justPressed: GamepadEdgeMap; justReleased: GamepadEdgeMap } {
  const justPressed: GamepadEdgeMap = {};
  const justReleased: GamepadEdgeMap = {};
  for (const key of ALL_BUTTON_KEYS) {
    if (next[key] && !prev[key]) justPressed[key] = true;
    else if (!next[key] && prev[key]) justReleased[key] = true;
  }
  return { justPressed, justReleased };
}

export function mergeGamepadSnapshots(
  physical: GamepadSnapshot,
  virtual: GamepadSnapshot | null,
): GamepadSnapshot {
  if (!virtual || !virtual.connected) return physical;
  if (!physical.connected) return virtual;

  const buttons = createEmptyButtonsState();
  for (const key of ALL_BUTTON_KEYS) {
    buttons[key] = physical.buttons[key] || virtual.buttons[key];
  }

  return {
    connected: true,
    id: physical.id ?? virtual.id,
    leftX: Math.abs(virtual.leftX) > Math.abs(physical.leftX) ? virtual.leftX : physical.leftX,
    leftY: Math.abs(virtual.leftY) > Math.abs(physical.leftY) ? virtual.leftY : physical.leftY,
    rightX: Math.abs(virtual.rightX) > Math.abs(physical.rightX) ? virtual.rightX : physical.rightX,
    rightY: Math.abs(virtual.rightY) > Math.abs(physical.rightY) ? virtual.rightY : physical.rightY,
    ltValue: Math.max(physical.ltValue, virtual.ltValue),
    rtValue: Math.max(physical.rtValue, virtual.rtValue),
    buttons,
  };
}

export function mapGamepadGameplayIntent(
  snap: GamepadSnapshot,
  justPressed: GamepadEdgeMap,
  mode: 'onfoot' | 'driving',
): GamepadGameplayIntent {
  const b = snap.buttons;
  const throttle = Math.max(-1, Math.min(1, snap.rtValue - snap.ltValue));

  return {
    pausePressed: Boolean(justPressed.start),
    mapPressed: Boolean(justPressed.back),
    cycleCameraPressed: Boolean(justPressed.dpadUp || (mode !== 'onfoot' && justPressed.r3)),
    toggleRadioPressed: Boolean(justPressed.dpadDown),
    nextRadioPressed: Boolean(mode === 'driving' && (justPressed.rb || justPressed.dpadRight)),

    lookYawRate: snap.rightX,
    lookPitchRate: snap.rightY,

    moveForward: snap.leftY,
    moveStrafe: snap.leftX,
    sprint: b.l3 || Math.hypot(snap.leftX, snap.leftY) > 0.84,
    fireHeld: snap.rtValue > 0.35 || b.rt,
    vehicleFireHeld: mode === 'driving' && b.lb,
    jumpPressed: Boolean(mode === 'onfoot' && justPressed.a),
    dodgePressed: Boolean(mode === 'onfoot' && justPressed.b),
    kickPressed: Boolean(mode === 'onfoot' && justPressed.r3),
    interactPressed: Boolean(mode === 'onfoot' && justPressed.x),
    enterVehiclePressed: Boolean(justPressed.y),
    lockTargetPressed: Boolean(mode === 'onfoot' && justPressed.lt),
    prevWeaponPressed: Boolean(mode === 'onfoot' && (justPressed.lb || justPressed.dpadLeft)),
    nextWeaponPressed: Boolean(mode === 'onfoot' && (justPressed.rb || justPressed.dpadRight)),

    throttle,
    steer: -snap.leftX,
    handbrake: Boolean(mode === 'driving' && (b.a || b.b)),
    hornPressed: Boolean(mode === 'driving' && justPressed.x),
    sirenPressed: Boolean(mode === 'driving' && justPressed.dpadLeft),
    headlightsPressed: Boolean(mode === 'driving' && justPressed.l3),
  };
}

export function mapGamepadToMenuAction(justPressed: GamepadEdgeMap): GamepadMenuAction {
  if (justPressed.lb) return 'prevTab';
  if (justPressed.rb) return 'nextTab';
  if (justPressed.start || justPressed.a) return 'confirm';
  if (justPressed.b) return 'back';
  if (justPressed.dpadLeft) return 'left';
  if (justPressed.dpadRight) return 'right';
  if (justPressed.dpadUp) return 'up';
  if (justPressed.dpadDown) return 'down';
  return null;
}

export function shortenGamepadName(rawId: string | null): string {
  if (!rawId) return 'Controller';
  const lower = rawId.toLowerCase();
  if (lower.includes('xbox')) return 'Xbox Controller';
  if (lower.includes('dualsense') || lower.includes('054c')) return 'PlayStation Controller';
  if (lower.includes('dualshock')) return 'DualShock 4';
  if (lower.includes('pro controller') || lower.includes('057e')) return 'Nintendo Pro Pad';
  if (lower.includes('virtual')) return 'On-Screen Gamepad';
  const cleaned = rawId.replace(/\s*\([^)]*\)/g, '').trim();
  return cleaned.length > 22 ? `${cleaned.slice(0, 21)}…` : cleaned || 'Gamepad';
}
