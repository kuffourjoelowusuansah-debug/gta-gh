import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGN, getCampaignMission } from './campaign';
import { missionStory } from './missionStory';

test('every mission has a story, a reason for each step and an ending', () => {
  for (let level = 1; level <= 100; level++) {
    const m = getCampaignMission(level);
    const s = missionStory(level);
    const name = `${level} ${m.title}`;
    assert.ok(s.opening.length > 30, name);
    assert.ok(s.talk.length >= 3, name);
    assert.equal(s.plan.length, m.steps.length, name);
    assert.equal(s.during.length, m.steps.length, name);
    assert.ok(s.after.length >= 1, name);
    if (level <= CAMPAIGN.length) assert.ok(s.talk.some(([who]) => who === 'me') || level === 12 || level === 28, name);
    for (const [, text] of [...s.talk, ...s.during.flat(), ...s.after]) assert.ok(text.length < 200 && !text.includes('undefined'), name);
  }
});
