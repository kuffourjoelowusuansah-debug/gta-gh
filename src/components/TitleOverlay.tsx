import React from 'react';
import { Briefcase, Compass, Flame, ShieldAlert, Skull, UserCheck } from 'lucide-react';
import { CHARACTER_ORDER, CHARACTER_PROFILES, LIFE_PATHS } from '../game/storyData';
import type { CharacterId, LifePathId } from '../game/types';

interface TitleOverlayProps {
  selectedCharacter: CharacterId;
  onSelectCharacter: (id: CharacterId) => void;
  onStart: (charId: CharacterId) => void;
}

const LIFE_ICONS: Record<LifePathId, React.ReactNode> = {
  racer: <Flame className="w-4 h-4 text-rose-400 shrink-0" />,
  mogul: <Briefcase className="w-4 h-4 text-amber-300 shrink-0" />,
  enforcer: <ShieldAlert className="w-4 h-4 text-cyan-300 shrink-0" />,
  outlaw: <Skull className="w-4 h-4 text-orange-400 shrink-0" />,
  freeroam: <Compass className="w-4 h-4 text-emerald-300 shrink-0" />,
};

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  selectedCharacter,
  onSelectCharacter,
  onStart,
}) => {
  const char = CHARACTER_PROFILES[selectedCharacter];
  const lifeCfg = LIFE_PATHS[char.lifePathId];

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-7 md:p-10 pointer-events-none overflow-y-auto"
      style={{
        background:
          'linear-gradient(100deg, rgba(7,11,20,0.94) 0%, rgba(7,11,20,0.74) 56%, rgba(7,11,20,0.22) 100%)',
      }}
    >
      <div className="max-w-2xl pt-1 md:pt-2 pointer-events-auto">
        {/* Black Star Ghana Emblem + Wordmark */}
        <svg
          viewBox="0 0 560 124"
          className="w-64 sm:w-88 md:w-[470px] h-auto mb-3 sm:mb-4"
          aria-label="Black Star: Ghana Open World"
          role="img"
        >
          {/* Ghana Tricolor Shield */}
          <rect x="10" y="16" width="84" height="28" rx="4" fill="#dc2626" />
          <rect x="10" y="44" width="84" height="28" fill="#facc15" />
          <rect x="10" y="72" width="84" height="28" rx="4" fill="#16a34a" />
          {/* Centered Black Star */}
          <polygon
            points="52,45 55.2,54.2 65,54.2 57.1,59.9 60.1,69.1 52,63.5 43.9,69.1 46.9,59.9 39,54.2 48.8,54.2"
            fill="#0b1120"
          />
          <text
            x="112"
            y="60"
            fill="#ffffff"
            fontFamily="Bebas Neue, sans-serif"
            fontSize="54"
            letterSpacing="3.5"
          >
            BLACK STAR: GHANA
          </text>
          <text
            x="114"
            y="86"
            fill="#facc15"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="13.5"
            fontWeight="700"
            letterSpacing="3.8"
          >
            ACCRA · KUMASI · TAMALE · TAKORADI · TEMA · ABURI
          </text>
        </svg>

        {/* Character Selection Grid */}
        <div className="mb-3 sm:mb-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-300 uppercase mb-2">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Choose Your Character · 5 Playable Leads</span>
          </div>
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
            role="radiogroup"
            aria-label="Choose playable character"
          >
            {CHARACTER_ORDER.map((id) => {
              const item = CHARACTER_PROFILES[id];
              const isSelected = selectedCharacter === id;
              const swatchHex = `#${item.shirtColor.toString(16).padStart(6, '0')}`;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectCharacter(id)}
                  className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    isSelected
                      ? 'bg-[#132036] border-amber-400 text-white shadow-lg'
                      : 'bg-[#0b1220]/85 border-white/15 text-slate-200 hover:bg-[#111c32] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-sm border border-white/40 shrink-0"
                        style={{ backgroundColor: swatchHex }}
                      />
                      {LIFE_ICONS[item.lifePathId]}
                      <span className="font-semibold text-xs sm:text-sm truncate">{item.name}</span>
                    </div>
                    <span className="font-mono-tabular text-[11px] font-bold text-emerald-400 shrink-0">
                      ₵{item.startingCash.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-amber-200/90 font-medium truncate">
                    {item.role} · {item.hometown}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-300 truncate">
                    {item.perkSummary}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Character & Story Summary */}
        <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#0b1220]/82 border border-white/12 max-w-xl">
          <div className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
            {lifeCfg.title} — {lifeCfg.subtitle}
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-200 leading-relaxed">
            {lifeCfg.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart(selectedCharacter);
            }}
            className="min-h-[48px] px-7 py-3 rounded-md bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-sm sm:text-base tracking-wide shadow-lg transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
          >
            Play as {char.alias} ({lifeCfg.startingDistrict})
          </button>
        </div>
      </div>

      {/* Bottom Controls Hint */}
      <div className="pt-4 text-[11px] sm:text-xs md:text-sm text-slate-300/95 tracking-wide font-medium leading-relaxed">
        <span className="md:hidden">
          Stick Move · FIRE Shoot · USE Enter Buildings / Trade · F Steal Car (Kill Driver First!)
        </span>
        <span className="hidden md:inline">
          WASD Move · G / Click Fire · E Enter Building / Market Trade · F Yank &amp; Steal Car · V Dodge · N Radio Station · M Ghana Map
        </span>
      </div>
    </div>
  );
};
