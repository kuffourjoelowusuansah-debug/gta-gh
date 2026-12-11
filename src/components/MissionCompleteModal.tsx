import React from 'react';
import { ArrowRight, Home, Trophy } from 'lucide-react';
import type { ActiveStoryHud } from '../game/types';

interface MissionCompleteModalProps {
  story: ActiveStoryHud;
  onContinue: () => void;
  onReturnToMenu: () => void;
}

export const MissionCompleteModal: React.FC<MissionCompleteModalProps> = ({
  story,
  onContinue,
  onReturnToMenu,
}) => {
  const campaignComplete = story.lastCompletedLevel >= story.chaptersTotal;
  const nextLevel = Math.min(story.chaptersTotal, story.lastCompletedLevel + 1);

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070b]/80 backdrop-blur-md pointer-events-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Mission complete"
    >
      <section className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-amber-300/35 bg-[#10141d] shadow-[0_30px_120px_rgba(0,0,0,0.65)]">
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-br from-amber-400/20 via-emerald-500/10 to-transparent" />
        <div className="relative p-6 sm:p-9">
          <div className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
            <Trophy className="h-4 w-4" />
            {campaignComplete ? 'Campaign complete' : 'Operation complete'}
          </div>
          <div className="text-sm font-semibold text-emerald-300">
            Level {story.lastCompletedLevel} cleared
          </div>
          <h2 className="mt-1 font-display text-4xl leading-none tracking-wide text-white sm:text-5xl">
            {campaignComplete ? 'YOU DID IT' : 'NICE WORK'}
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-stone-300">
            {story.lastCompletedTitle}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-black/20 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Reward</div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-amber-300">
                +₵{story.lastMissionRewardCash.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Career rank</div>
              <div className="mt-1 truncate text-sm font-bold text-white">{story.rankTitle}</div>
            </div>
          </div>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onReturnToMenu}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-bold text-stone-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <Home className="h-4 w-4" />
              Return to menu
            </button>
            <button
              type="button"
              onClick={onContinue}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 text-sm font-extrabold text-zinc-950 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {campaignComplete ? 'Replay final level' : story.pendingBeat ? 'Continue to debrief' : `Continue to level ${nextLevel}`}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 text-center text-[10px] text-stone-500">
            Continuing is optional. You can leave the campaign here.
          </div>
        </div>
      </section>
    </div>
  );
};
