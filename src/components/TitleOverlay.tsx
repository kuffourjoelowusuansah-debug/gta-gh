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
      className="fixed inset-0 z-20 flex flex-col h-[100dvh] pointer-events-auto"
      style={{
        background:
          'linear-gradient(100deg, rgba(7,11,20,0.94) 0%, rgba(7,11,20,0.78) 58%, rgba(7,11,20,0.34) 100%)',
      }}
    >
      {/* Scrollable Character & Story Content */}
      <div
        className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-4 sm:p-7 md:p-10 pb-4"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div className="max-w-2xl pt-0.5 md:pt-2">
          {/* Black Star Ghana Emblem + Wordmark */}
          <svg
            viewBox="0 0 560 124"
            className="w-60 sm:w-88 md:w-[460px] h-auto mb-2.5 sm:mb-4"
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
          <div className="px-3.5 py-2.5 rounded-lg bg-[#0b1220]/84 border border-white/12 max-w-xl">
            <div className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
              {lifeCfg.title} — {lifeCfg.subtitle}
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-200 leading-relaxed">
              {lifeCfg.summary}
            </p>
          </div>
        </div>
      </div>

      {/* Pinned Bottom Action Bar — Always Visible & Tappable on Mobile */}
      <div className="shrink-0 px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] sm:px-7 md:px-10 bg-[#070b14]/92 border-t border-white/12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart(selectedCharacter);
          }}
          className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-md bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-sm sm:text-base tracking-wide shadow-lg transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
        >
          Play as {char.alias} ({lifeCfg.startingDistrict})
        </button>

        <div className="text-[11px] sm:text-xs md:text-sm text-slate-300/95 tracking-wide font-medium leading-snug text-center sm:text-right">
          <span className="md:hidden">
            Stick Move · FIRE Shoot · USE Enter / Trade · F Steal Car (Kill Driver First!)
          </span>
          <span className="hidden md:inline">
            WASD Move · G / Click Fire · E Enter Building / Market Trade · F Yank &amp; Steal Car · V Dodge · N Radio · M Map
          </span>
        </div>
      </div>
    </div>
  );
};
