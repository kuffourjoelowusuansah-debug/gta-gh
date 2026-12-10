import React from 'react';
import type { ActiveStoryHud } from '../game/types';

interface StoryChoiceModalProps {
  story: ActiveStoryHud;
  onSelectChoice: (choiceIndex: 0 | 1) => void;
}

export const StoryChoiceModal: React.FC<StoryChoiceModalProps> = ({
  story,
  onSelectChoice,
}) => {
  const beat = story.pendingBeat;
  if (!beat) return null;

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a14]/78 pointer-events-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-label={beat.beatTitle}
    >
      <div className="w-full max-w-lg p-5 sm:p-7 rounded-2xl bg-[#0d1527] border border-white/15 shadow-2xl max-h-[90dvh] overflow-y-auto touch-pan-y overscroll-contain">
        <div className="text-xs font-semibold text-amber-300 tracking-wider uppercase mb-1">
          {story.lifeTitle} · Chapter {story.chapterIndex + 1} of {story.chaptersTotal} · {beat.locationName}
        </div>
        <h2 className="font-display text-3xl sm:text-4xl tracking-wider text-white mb-2.5">
          {beat.beatTitle}
        </h2>
        <p className="text-sm sm:text-base text-slate-200 leading-relaxed mb-5">
          {beat.beatText}
        </p>

        <div className="flex flex-col gap-3">
          {beat.choices.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              data-story-choice={idx}
              onClick={() => onSelectChoice(idx as 0 | 1)}
              className="w-full text-left px-4 py-3.5 rounded-xl bg-[#131e36] hover:bg-[#1a2948] active:scale-[0.99] border border-white/15 hover:border-amber-300/60 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm sm:text-base text-white">
                  {idx + 1}. {opt.label}
                </span>
                <span className="hidden sm:inline font-mono-tabular text-xs text-slate-400">
                  [{idx + 1}]
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-cyan-300">
                {opt.detail}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
