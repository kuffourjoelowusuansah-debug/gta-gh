/**
 * Saved game progress, kept on the device (localStorage).
 * Levels unlock one at a time: a level can be played only once the one before it is passed.
 */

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
  };
  saveProgress(next);
  return next;
}

export const isLevelUnlocked = (p: Pick<SavedProgress, 'unlockedLevel'>, level: number) => level <= p.unlockedLevel;
