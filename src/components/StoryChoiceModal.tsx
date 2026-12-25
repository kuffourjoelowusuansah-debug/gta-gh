import React from 'react';
import type { ActiveStoryHud } from '../game/types';
import { placeName, SignArrow } from './ui';

interface StoryChoiceModalProps {
  story: ActiveStoryHud;
  onSelectChoice: (choiceIndex: 0 | 1) => void;
}

/** A fork in the road: two signs, two ways to go. */
export const StoryChoiceModal: React.FC<StoryChoiceModalProps> = ({ story, onSelectChoice }) => {
  const beat = story.pendingBeat;
  if (!beat) return null;
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-night/80 pointer-events-auto p-5 short:p-3 text-white"
      role="dialog"
      aria-modal="true"
      aria-label={beat.beatTitle}
    >
      <div className="w-full max-w-[860px] max-h-full overflow-y-auto touch-pan-y">
        <h2 className="font-display text-6xl short:text-4xl leading-none">{beat.beatTitle}</h2>
        <p className="font-bold text-mist mt-1">{placeName(beat.locationName)}</p>
        <p className="text-lg short:text-sm leading-relaxed mt-4 short:mt-2 max-w-[70ch]">{placeName(beat.beatText)}</p>
        <div className="grid grid-cols-2 gap-4 short:gap-2 mt-6 short:mt-3">
          {beat.choices.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              data-story-choice={idx}
              onClick={() => onSelectChoice(idx as 0 | 1)}
              className="sign p-5 short:p-3 text-left flex items-start gap-4 hover:brightness-110"
            >
              <SignArrow deg={idx === 0 ? -45 : 45} className={`w-10 h-10 short:w-7 short:h-7 shrink-0 ${idx === 1 ? 'order-last' : ''}`} />
              <span className="flex-1 min-w-0">
                <span className="block font-display text-3xl short:text-2xl leading-none pt-1">{opt.label}</span>
                <span className="block mt-1.5 text-base short:text-sm leading-snug">{placeName(opt.detail)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
