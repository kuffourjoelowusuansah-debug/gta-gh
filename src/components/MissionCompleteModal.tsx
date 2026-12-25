import React from 'react';
import type { ActiveStoryHud } from '../game/types';
import { getCampaignMission } from '../game/campaign';
import { Medal, money, placeName, SignArrow } from './ui';

interface MissionCompleteModalProps {
  story: ActiveStoryHud;
  /** Go straight to where the next mission starts. */
  onNext: () => void;
  /** Stay where you are. */
  onExplore: () => void;
  onReplay: () => void;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const MEDAL_NAME = ['', 'Bronze', 'Silver', 'Gold'];

export const MissionCompleteModal: React.FC<MissionCompleteModalProps> = ({ story, onNext, onExplore, onReplay }) => {
  const done = story.lastCompletedLevel >= story.chaptersTotal;
  const next = Math.min(story.chaptersTotal, story.lastCompletedLevel + 1);
  const nextMission = getCampaignMission(next);
  const r = story.lastResult;
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-night/60 pointer-events-auto p-4 short:p-2 text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Mission passed"
    >
      <div className="w-full max-w-[720px] animate-[cardIn_0.35s_ease-out]">
        <section className="sign p-8 short:p-4">
          <div className="flex items-start gap-6 short:gap-4">
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-[92px] short:text-[50px] leading-[0.85] pt-2" style={{ fontWeight: 1000 }}>
                Mission passed
              </h2>
              <div className="flex items-center gap-3 mt-2 text-xl short:text-base font-bold">
                <span className="shield">{story.lastCompletedLevel}</span>
                <span className="pt-0.5">{story.lastCompletedTitle}</span>
              </div>
            </div>
            {r && (
              <div className="flex flex-col items-center shrink-0" data-testid="mission-medal">
                <Medal medal={r.medal} className="w-[104px] h-[104px] short:w-[66px] short:h-[66px]" />
                <span className="font-bold text-lg short:text-sm">{MEDAL_NAME[r.medal]}</span>
              </div>
            )}
          </div>
          {r && (
            <dl className="num grid grid-cols-3 gap-3 mt-5 short:mt-2 border-t-2 border-white/50 pt-3 short:pt-2 text-base short:text-[13px] leading-tight">
              <Row label={`Time, gold ${clock(r.parSec)}`} value={clock(r.timeSec)} ok={r.timeSec <= r.parSec} />
              <Row label="Tries after failing" value={String(r.retries)} ok={r.retries === 0} />
              <Row label="Hurt, gold under 160" value={String(r.damage)} ok={r.damage < 160} />
            </dl>
          )}
          <div className="flex items-end justify-between gap-4 mt-5 short:mt-2">
            <span className="num font-display text-6xl short:text-4xl leading-none">+{money(story.lastMissionRewardCash)}</span>
            <span className="font-bold text-base short:text-sm">Rank: {story.rankTitle}</span>
          </div>
        </section>
        <div className="flex gap-2 mt-4 short:mt-3 mx-[3px]">
          <button type="button" onClick={onReplay} className="btn flex-1">
            <span className="pt-0.5">Play again</span>
          </button>
          <button type="button" data-testid="keep-exploring" onClick={onExplore} className="btn btn-white flex-1">
            <span className="pt-0.5">Look around</span>
          </button>
          <button type="button" data-testid="next-mission" onClick={onNext} className="btn btn-main flex-[1.7] min-w-0">
            <span className="pt-0.5 truncate">{done ? 'Last mission again' : `Next: ${placeName(nextMission.title)}`}</span>
            <SignArrow deg={90} className="w-5 h-5 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};

const Row: React.FC<{ label: string; value: string; ok: boolean }> = ({ label, value, ok }) => (
  <div className="min-w-0">
    <dt className="opacity-90">{label}</dt>
    <dd className={`font-display text-3xl short:text-2xl leading-none pt-1 ${ok ? 'text-mint' : ''}`}>{value}</dd>
  </div>
);
