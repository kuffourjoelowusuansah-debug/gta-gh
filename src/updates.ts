// The page's side of the service worker (sw.ts): how much is saved for offline play, and moving to new versions.
import { useSyncExternalStore } from 'react';

export interface OfflineState {
  /** This browser can keep the game on the device. */
  able: boolean;
  /** Everything is saved: it opens with no connection. */
  ready: boolean;
  saved: number;
  total: number;
  /** A newer version is downloaded and waiting. */
  update: boolean;
  /** The last download did not finish. */
  failed: boolean;
  checking: boolean;
}

let state: OfflineState = {
  able: import.meta.env.PROD && 'serviceWorker' in navigator,
  ready: false,
  saved: 0,
  total: 0,
  update: false,
  failed: false,
  checking: false,
};
const watchers = new Set<() => void>();
const set = (part: Partial<OfflineState>) => {
  state = { ...state, ...part };
  watchers.forEach((w) => w());
};
export const useOffline = () =>
  useSyncExternalStore(
    (w) => {
      watchers.add(w);
      return () => watchers.delete(w);
    },
    () => state,
  );

let reg: ServiceWorkerRegistration | null = null;

/** Hand over to the waiting version. Resolves true once it is in charge. */
function takeOver(waiting: ServiceWorker): Promise<boolean> {
  return new Promise((done) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => done(true), { once: true });
    window.setTimeout(() => done(false), 4000);
    waiting.postMessage({ type: 'SKIP_WAITING' });
  });
}

/** Before anything is loaded: if a newer version is already here, open that one. */
export async function openNewest(): Promise<void> {
  if (!state.able) return;
  try {
    const waiting = (await navigator.serviceWorker.getRegistration())?.waiting;
    if (!waiting || !navigator.serviceWorker.controller) return;
    if (Date.now() - Number(sessionStorage.getItem('ow.updated') ?? 0) < 15000) return;
    sessionStorage.setItem('ow.updated', String(Date.now()));
    if (await takeOver(waiting)) {
      window.location.reload();
      await new Promise(() => undefined);
    }
  } catch {
    // carry on with the version we have
  }
}

export async function updateNow(): Promise<void> {
  if (reg?.waiting) await takeOver(reg.waiting);
  window.location.reload();
}

export async function checkForUpdate(): Promise<void> {
  if (!reg || state.checking) return;
  set({ checking: true });
  await reg.update().catch(() => undefined);
  set({ checking: false });
}

const watchInstall = (worker: ServiceWorker | null) => {
  if (!worker) return;
  const look = () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) set({ update: true, failed: false });
    if (worker.state === 'activated') {
      set({ ready: true, failed: false });
      worker.postMessage({ type: 'STATUS' });
    }
    if (worker.state === 'redundant') set({ failed: !state.ready });
  };
  worker.addEventListener('statechange', look);
  look();
};

/** Called once the menu is up, so saving files never slows the first load. */
export async function startOffline(): Promise<void> {
  if (!state.able || reg) return;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'SAVED') set({ saved: e.data.saved, total: e.data.total });
  });
  try {
    reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' });
  } catch {
    set({ failed: true });
    return;
  }
  if (reg.active) {
    set({ ready: true });
    reg.active.postMessage({ type: 'STATUS' });
  }
  if (reg.waiting && navigator.serviceWorker.controller) set({ update: true });
  watchInstall(reg.installing);
  reg.addEventListener('updatefound', () => watchInstall(reg?.installing ?? null));
  // ask the phone not to throw the saved game away when it runs short of space
  void navigator.storage?.persist?.().catch(() => false);
  window.setInterval(() => void checkForUpdate(), 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void checkForUpdate();
  });
  window.addEventListener('online', () => void checkForUpdate());
}
