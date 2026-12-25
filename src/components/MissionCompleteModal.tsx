import React from 'react';
import type { ActiveStoryHud } from '../game/types';
import { money, SignArrow } from './ui';

interface MissionCompleteModalProps {
  story: ActiveStoryHud;
  onContinue: () => void;
  onReturnToMenu: () => void;
}

export const MissionCompleteModal: React.FC<MissionCompleteModalProps> = ({ story, onContinue, onReturnToMenu }) => {
  const done = story.lastCompletedLevel >= story.chaptersTotal;
  const next = Math.min(story.chaptersTotal, story.lastCompletedLevel + 1);
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-night/60 pointer-events-auto p-4 text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Mission passed"
    >
      <div className="w-full max-w-[640px] animate-[cardIn_0.35s_ease-out]">
        <section className="sign p-8 short:p-4">
          <h2 className="font-display text-[92px] short:text-[54px] leading-[0.85] pt-2" style={{ fontWeight: 1000 }}>
            {done ? 'Story complete' : 'Mission passed'}
          </h2>
          <div className="flex items-center gap-3 mt-2 text-xl short:text-base font-bold">
            <span className="shield">{story.lastCompletedLevel}</span>
            <span className="pt-0.5">{story.lastCompletedTitle}</span>
          </div>
          <div className="flex items-end justify-between gap-4 mt-6 short:mt-3">
            <span className="num font-display text-6xl short:text-4xl leading-none">+{money(story.lastMissionRewardCash)}</span>
            <span className="font-bold text-base short:text-sm">Rank: {story.rankTitle}</span>
          </div>
        </section>
        <div className="flex gap-2 mt-4 mx-[3px]">
          <button type="button" onClick={onReturnToMenu} className="btn flex-1">
            Back to menu
          </button>
          <button type="button" onClick={onContinue} className="btn btn-main flex-[1.6]">
            <span className="pt-0.5">{done ? 'Play the last mission again' : story.pendingBeat ? 'Hear what happens next' : `Go to mission ${next}`}</span>
            <SignArrow deg={90} className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
