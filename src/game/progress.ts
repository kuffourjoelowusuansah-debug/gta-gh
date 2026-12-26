/**
 * Saved game progress, kept on the device (localStorage).
 * Levels unlock one at a time: a level can be played only once the one before it is passed.
 */

import type { Medal } from './types';

export interface LevelRecord {
  level: number;
  title: string;
  /** Epoch milliseconds when the mission was passed. */
  completedAt: number;
  /** Seconds from mission start to pass. */
  timeSec: number;
  rewardCash: number;
  rewardRep: number;
  characterId: string;
  medal?: Medal;
}

export interface SavedProgress {
  version: 1;
  /** Highest level the player may start. */
  unlockedLevel: number;
  /** Level the story resumes at. */
  currentLevel: number;
  cash: number;
  reputation: number;
  totalCompleted: number;
  characterId: string | null;
  /** Fastest pass per level, seconds. */
  bestTimes: Record<number, number>;
  /** Best medal per level: 1 bronze, 2 silver, 3 gold. */
  medals: Record<number, Medal>;
  /** Every pass, newest last (capped). */
  history: LevelRecord[];
}

const KEY = 'ow.progress.v1';
const HISTORY_CAP = 300;

export const emptyProgress = (): SavedProgress => ({
  version: 1,
  unlockedLevel: 1,
  currentLevel: 1,
  cash: -1,
  reputation: 0,
  totalCompleted: 0,
  characterId: null,
  bestTimes: {},
  medals: {},
  history: [],
});

const storage = (): Storage | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

export function loadProgress(): SavedProgress {
  const s = storage();
  if (!s) return emptyProgress();
  try {
    const raw = s.getItem(KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Partial<SavedProgress>;
    const base = emptyProgress();
    const unlocked = Math.max(1, Math.floor(Number(p.unlockedLevel) || 1));
    return {
      ...base,
      ...p,
      version: 1,
      unlockedLevel: unlocked,
      currentLevel: Math.min(unlocked, Math.max(1, Math.floor(Number(p.currentLevel) || 1))),
      history: Array.isArray(p.history) ? p.history.slice(-HISTORY_CAP) : [],
      medals: p.medals && typeof p.medals === 'object' ? p.medals : {},
      bestTimes: p.bestTimes && typeof p.bestTimes === 'object' ? p.bestTimes : {},
    };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: SavedProgress) {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(KEY, JSON.stringify({ ...p, history: p.history.slice(-HISTORY_CAP) }));
  } catch {
    // storage full or blocked: keep playing
  }
}

export function clearProgress() {
  storage()?.removeItem(KEY);
}

/** Record a pass and unlock the next level. Returns the updated progress (also saved). */
export function recordLevelPass(
  p: SavedProgress,
  rec: LevelRecord,
  maxLevel: number,
): SavedProgress {
  const next: SavedProgress = {
    ...p,
    history: [...p.history, rec].slice(-HISTORY_CAP),
    totalCompleted: p.totalCompleted + 1,
    unlockedLevel: Math.min(maxLevel, Math.max(p.unlockedLevel, rec.level + 1)),
    currentLevel: Math.min(maxLevel, rec.level + 1),
    bestTimes: {
      ...p.bestTimes,
      [rec.level]: Math.min(p.bestTimes[rec.level] ?? Infinity, rec.timeSec),
    },
    medals: rec.medal ? { ...p.medals, [rec.level]: Math.max(p.medals[rec.level] ?? 0, rec.medal) as Medal } : p.medals,
  };
  saveProgress(next);
  return next;
}

export const isLevelUnlocked = (p: Pick<SavedProgress, 'unlockedLevel'>, level: number) => level <= p.unlockedLevel;

/** Gold for a fast, clean run without a second try; every way it falls short costs a step. */
export function medalFor(timeSec: number, parSec: number, retries: number, damage: number): Medal {
  const good = Number(timeSec <= parSec) + Number(retries === 0) + Number(damage < 160);
  return Math.max(1, good) as Medal;
}

/** Where the player was a few seconds ago, in case the phone closes the page without warning. */
export interface ResumePoint {
  at: number;
  characterId: string;
  lifePathId: string;
  level: number;
  /** Part of the mission under way, or -1 when just exploring. */
  step: number;
  cp: unknown;
  realm: string;
  x: number;
  z: number;
  heading: number;
  /** The player had already left the game, so being closed after this is nothing out of the ordinary. */
  away?: boolean;
  /** The phone had taken the graphics away. */
  noPicture?: boolean;
  place?: string;
  /** Minutes since the game was opened. */
  minutes?: number;
}

/** A time the game was cut off in the middle of play. */
export interface SuddenStop {
  at: number;
  place: string;
  minutes: number;
  noPicture: boolean;
}

const STOPS = 'ow.stops.v1';

export function suddenStops(): SuddenStop[] {
  try {
    const list = JSON.parse(storage()?.getItem(STOPS) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function noteStop(r: ResumePoint) {
  try {
    const stop: SuddenStop = { at: r.at, place: r.place ?? '', minutes: r.minutes ?? 0, noPicture: Boolean(r.noPicture) };
    storage()?.setItem(STOPS, JSON.stringify([stop, ...suddenStops()].slice(0, 5)));
  } catch {
    // private mode or full
  }
}

const RESUME = 'ow.resume.v1';

export function saveResume(r: ResumePoint) {
  try {
    storage()?.setItem(RESUME, JSON.stringify(r));
  } catch {
    // private mode or full
  }
}

/** Back at the main menu: nothing to carry on with. */
export function clearResume() {
  try {
    storage()?.removeItem(RESUME);
  } catch {
    // ignore
  }
}

/** The last position, if the game was cut off, or put away, earlier the same day. Read once. */
export function takeResume(now = Date.now()): ResumePoint | null {
  try {
    const raw = storage()?.getItem(RESUME);
    if (!raw) return null;
    clearResume();
    const r = JSON.parse(raw) as ResumePoint;
    if (!r.away && Number.isFinite(r.at)) noteStop(r);
    // cut off twice in a few minutes: open the menu this time, instead of walking into the same trouble again
    if (!r.away && now - (suddenStops()[1]?.at ?? 0) < 4 * 60_000) return null;
    return now - r.at < 12 * 3600_000 && Number.isFinite(r.x) && Number.isFinite(r.z) && r.level > 0 ? r : null;
  } catch {
    return null;
  }
}
