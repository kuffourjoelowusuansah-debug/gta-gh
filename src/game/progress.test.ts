import { test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal in-memory localStorage for node
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const { loadProgress, recordLevelPass, isLevelUnlocked, clearProgress, saveProgress } = await import('./progress');

test('levels unlock one at a time and history is kept on the device', () => {
  clearProgress();
  let p = loadProgress();
  assert.equal(p.unlockedLevel, 1);
  assert.ok(isLevelUnlocked(p, 1));
  assert.ok(!isLevelUnlocked(p, 2));

  p = recordLevelPass(p, { level: 1, title: 'A', completedAt: 1, timeSec: 90, rewardCash: 100, rewardRep: 5, characterId: 'kwame' }, 100);
  assert.equal(p.unlockedLevel, 2);
  assert.equal(p.currentLevel, 2);
  assert.ok(!isLevelUnlocked(p, 3));

  // replaying level 1 faster keeps the unlock and improves the best time
  p = recordLevelPass(p, { level: 1, title: 'A', completedAt: 2, timeSec: 60, rewardCash: 100, rewardRep: 5, characterId: 'kwame' }, 100);
  assert.equal(p.unlockedLevel, 2);
  assert.equal(p.bestTimes[1], 60);

  const reloaded = loadProgress();
  assert.equal(reloaded.unlockedLevel, 2);
  assert.equal(reloaded.history.length, 2);
  assert.equal(reloaded.totalCompleted, 2);
});

test('a tampered save cannot resume past the unlocked level', () => {
  clearProgress();
  saveProgress({ ...loadProgress(), unlockedLevel: 3, currentLevel: 40 });
  assert.equal(loadProgress().currentLevel, 3);
});
