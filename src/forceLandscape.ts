/**
 * Landscape-only play on phones.
 *
 * When a phone is held upright, or its rotation lock keeps the browser in portrait, the game is
 * drawn turned a quarter-turn so it fills the screen sideways: hold the phone landscape and it
 * just works, without touching the phone's rotation setting.
 *
 * The app root is rotated with CSS. Touch, pointer and mouse coordinates, and element rectangles,
 * are translated into the rotated frame here, so joysticks, buttons, camera drag and the map all
 * keep working unchanged.
 */

let active = false;
let root: HTMLElement | null = null;
let installed = false;
let topOffset = 0;

/** Screen width in CSS pixels (the rotated game's height). */
const screenW = () => window.innerWidth;

function toLocal(sx: number, sy: number) {
  return { x: sy - topOffset, y: screenW() - sx };
}

const patched = new WeakSet<object>();

function patchPoint(o: { clientX: number; clientY: number; pageX: number; pageY: number }) {
  if (patched.has(o)) return;
  patched.add(o);
  const c = toLocal(o.clientX, o.clientY);
  const p = toLocal(o.pageX, o.pageY);
  const def = (k: string, v: number) => {
    try {
      Object.defineProperty(o, k, { value: v, configurable: true });
    } catch {
      /* some browsers freeze these */
    }
  };
  def('clientX', c.x);
  def('clientY', c.y);
  def('pageX', p.x);
  def('pageY', p.y);
  if ('screenX' in o) {
    def('x', c.x);
    def('y', c.y);
  }
  const m = o as unknown as { movementX?: number; movementY?: number };
  if (typeof m.movementX === 'number' && typeof m.movementY === 'number') {
    const mx = m.movementX;
    const my = m.movementY;
    def('movementX', my);
    def('movementY', -mx);
  }
}

function onEvent(e: Event) {
  if (!active) return;
  if (typeof TouchEvent !== 'undefined' && e instanceof TouchEvent) {
    for (const list of [e.touches, e.changedTouches, e.targetTouches]) {
      for (let i = 0; i < list.length; i++) patchPoint(list[i] as unknown as { clientX: number; clientY: number; pageX: number; pageY: number });
    }
    return;
  }
  if (e instanceof MouseEvent) patchPoint(e as unknown as { clientX: number; clientY: number; pageX: number; pageY: number });
}

const EVENTS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'pointerover',
  'pointerout',
  'pointerenter',
  'pointerleave',
  'gotpointercapture',
  'lostpointercapture',
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
  'mousedown',
  'mousemove',
  'mouseup',
  'click',
  'dblclick',
  'contextmenu',
  'wheel',
];

function install() {
  if (installed) return;
  installed = true;
  for (const ev of EVENTS) window.addEventListener(ev, onEvent, { capture: true, passive: true });
  const orig = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const r = orig.call(this);
    if (!active || !root || !root.contains(this)) return r;
    // the rotated frame: its x runs down the screen, its y runs right-to-left
    return new DOMRect(r.top - topOffset, screenW() - r.right, r.height, r.width);
  };
}

/** Turn forced landscape on or off for the given root element. */
export function setForcedLandscape(el: HTMLElement | null, on: boolean, top = 0) {
  install();
  topOffset = top;
  root = el;
  active = on && Boolean(el);
  const html = document.documentElement;
  const w = window.innerHeight; // the rotated game's width
  html.classList.toggle('fl', active);
  html.classList.toggle('fl-sm', active && w >= 640);
  html.classList.toggle('fl-md', active && w >= 768);
  html.classList.toggle('fl-lg', active && w >= 1024);
}

export function isForcedLandscape() {
  return active;
}
