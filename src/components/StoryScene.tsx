import React from 'react';
import { Play } from 'lucide-react';
import type { StoryPageHud } from '../game/types';
import { money, placeName } from './ui';

const pictures = import.meta.glob('../assets/cast/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const picture = (who?: string) => (who ? pictures[`../assets/cast/${who.toLowerCase().replace(/[^a-z]+/g, '-')}.webp`] : undefined);

interface Props {
  cine: { title: string; place: string; act: string; page?: StoryPageHud };
  touch: boolean;
  onNext?: () => void;
  onSkip?: () => void;
}

const stop = (e: React.PointerEvent) => e.stopPropagation();

/** The scenes round a mission: its name, the people who need something, and what has to be done. */
export const StoryScene: React.FC<Props> = ({ cine, touch, onNext, onSkip }) => {
  const page = cine.page;
  if (page?.kind === 'plan') return <Plan page={page} title={cine.title} touch={touch} onStart={onNext} />;
  const line = page?.kind === 'line';
  const face = line ? picture(page.who) : undefined;
  const side = 'left-[max(5%,env(safe-area-inset-left))] right-[max(5%,env(safe-area-inset-right))]';
  return (
    <div className="absolute inset-0 z-30 text-white pointer-events-auto select-none">
      <button
        type="button"
        data-testid="story-next"
        aria-label={page ? 'Next' : 'Skip the opening'}
        onPointerDown={(e) => {
          stop(e);
          onNext?.();
        }}
        className="absolute inset-0 w-full h-full cursor-default"
      />
      <div className="absolute inset-x-0 bottom-0 h-[66%] pointer-events-none" style={{ background: 'linear-gradient(to top, rgba(8,18,24,.92) 30%, rgba(8,18,24,0))' }} />
      <div className="absolute inset-x-0 top-0 h-[11%] bg-black pointer-events-none" />
      {line ? (
        <div data-testid="story-line" className={`absolute ${side} ${touch ? 'bottom-[15%] gap-4' : 'bottom-[13%] gap-8'} flex items-end pointer-events-none`}>
          {face && <img key={page.who} src={face} alt="" className={`shrink-0 rounded-[10px] border-[3px] border-white ${touch ? 'w-[104px] h-[104px]' : 'w-[216px] h-[216px]'}`} />}
          <div className={`min-w-0 self-center ${touch ? 'max-w-[560px]' : 'max-w-[900px]'}`}>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className={`font-display leading-none text-road ${touch ? 'text-[28px]' : 'text-[46px]'}`}>{page.name}</span>
              {page.job && <span className={`text-mist font-semibold ${touch ? 'text-[13px]' : 'text-lg'}`}>{page.job}</span>}
            </div>
            <p key={page.at} className={`font-semibold leading-snug ${touch ? 'text-[17px] mt-1' : 'text-[28px] mt-2'}`}>
              {page.text}
            </p>
          </div>
        </div>
      ) : (
        <div data-testid="mission-opening" className={`absolute ${side} ${touch ? 'bottom-[15%]' : 'bottom-[13%]'} flex flex-col hud-shadow pointer-events-none animate-[titleIn_0.7s_ease-out]`}>
          {cine.act && <span className={`font-bold ${touch ? 'text-base' : 'text-2xl'}`}>{cine.act}</span>}
          <span className={`font-display leading-[0.86] pt-1 ${cine.act ? (touch ? 'text-[54px]' : 'text-[120px]') : touch ? 'text-[36px]' : 'text-[72px]'}`} style={{ fontWeight: 1000 }}>
            {cine.title}
          </span>
          {page ? (
            <span className={`font-semibold leading-snug max-w-[62ch] ${touch ? 'text-[15px] mt-1' : 'text-2xl mt-3'}`}>{page.text}</span>
          ) : (
            cine.place && <span className={`font-bold ${touch ? 'text-lg' : 'text-3xl'}`}>{placeName(cine.place)}</span>
          )}
        </div>
      )}
      <div className={`absolute ${side} bottom-[2.5%] flex items-center justify-between font-bold pointer-events-none ${touch ? 'text-sm' : 'text-lg'}`}>
        <span>{touch ? (page ? 'Tap to go on' : 'Tap to skip') : page ? 'Press any key to go on' : 'Press any key to skip'}</span>
        {page && (
          <button type="button" data-testid="story-skip" onPointerDown={stop} onClick={onSkip} className="pointer-events-auto min-h-11 px-3 -mr-3 underline underline-offset-4">
            {page.ending ? 'Skip to the results' : 'Skip the story'}
          </button>
        )}
      </div>
    </div>
  );
};

const Plan: React.FC<{ page: StoryPageHud; title: string; touch: boolean; onStart?: () => void }> = ({ page, title, touch, onStart }) => (
  <div data-testid="story-plan" className="absolute inset-0 z-30 bg-night/55 pointer-events-auto flex items-center justify-center p-6 short:p-2.5 text-white" onPointerDown={stop}>
    <article className="sign w-full max-w-[860px] short:max-w-[700px] max-h-full flex flex-col gap-5 short:gap-2 p-8 short:px-5 short:py-3">
      <h1 className="font-display text-[56px] short:text-[30px] leading-[0.9] pt-1">What has to be done</h1>
      <ol className="min-h-0 overflow-y-auto thin-scroll touch-pan-y flex flex-col gap-4 short:gap-2">
        {page.steps?.map((s, i) => (
          <li key={i} className="flex gap-4 short:gap-3">
            <span className="num font-display text-4xl short:text-2xl leading-none w-8 short:w-5 shrink-0 text-right">{i + 1}</span>
            <span className="min-w-0">
              <span className="block font-extrabold text-xl short:text-[15px] leading-tight">{s.label}</span>
              <span className="block text-lg short:text-[13.5px] leading-snug max-w-[70ch]">{s.why}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="shrink-0 flex items-center justify-between gap-3">
        <span className="font-bold text-lg short:text-sm">
          Pay: <span className="num font-display text-4xl short:text-2xl align-middle">{money(page.reward ?? 0)}</span>
        </span>
        <button type="button" data-testid="story-start" onClick={onStart} className="btn btn-main" aria-label={`Start ${title}`}>
          <Play className="w-4 h-4 fill-current" /> <span className="pt-0.5">{touch ? 'Start' : 'Start (Enter)'}</span>
        </button>
      </div>
    </article>
  </div>
);
