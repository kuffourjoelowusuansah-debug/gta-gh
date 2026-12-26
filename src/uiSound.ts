// The little sounds menus make. One listener covers every button, so new ones get a sound for free.
export type UiSound = 'tap' | 'pick' | 'back' | 'on' | 'off' | 'go' | 'move' | 'no';

let player: ((kind: UiSound) => void) | null = null;
export const setUiSoundPlayer = (p: typeof player) => {
  player = p;
};
export const uiSound = (kind: UiSound) => player?.(kind);

/** What a button sounds like, or null for the driving and fighting controls, which make their own noise. */
export function soundOf(el: Element): UiSound | null {
  const b = el.closest('button, a[href], [role="button"]');
  if (!b || b.closest('.tc, .pedal, [data-ui="quiet"]')) return null;
  const own = b.getAttribute('data-ui') as UiSound | null;
  if (own) return own;
  if (b.getAttribute('aria-disabled') === 'true') return 'no';
  if (b.getAttribute('role') === 'switch') return b.getAttribute('aria-checked') === 'true' ? 'off' : 'on';
  if (b.matches('.btn-main, [data-start="true"]')) return 'go';
  if (b.matches('.opt, [role="tab"], [aria-current], [aria-pressed]')) return 'pick';
  return 'tap';
}

export function listenForButtons(): () => void {
  const onClick = (e: Event) => {
    const kind = e.target instanceof Element ? soundOf(e.target) : null;
    // after the button has done its work, so turning the sounds back on is itself heard
    if (kind) window.setTimeout(() => uiSound(kind), 0);
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
