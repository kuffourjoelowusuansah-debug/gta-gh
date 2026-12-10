import React from 'react';
import { Briefcase, Compass, Flame, ShieldAlert } from 'lucide-react';
import { LIFE_PATHS } from '../game/storyData';
import type { LifePathId } from '../game/types';

interface TitleOverlayProps {
  selectedLife: LifePathId;
  onSelectLife: (id: LifePathId) => void;
  onStart: (lifeId: LifePathId) => void;
}

const LIFE_ORDER: LifePathId[] = ['racer', 'mogul', 'enforcer', 'freeroam'];

const LIFE_ICONS: Record<LifePathId, React.ReactNode> = {
  racer: <Flame className="w-4 h-4 text-rose-400 shrink-0" />,
  mogul: <Briefcase className="w-4 h-4 text-amber-300 shrink-0" />,
  enforcer: <ShieldAlert className="w-4 h-4 text-cyan-300 shrink-0" />,
  freeroam: <Compass className="w-4 h-4 text-emerald-300 shrink-0" />,
};

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  selectedLife,
  onSelectLife,
  onStart,
}) => {
  const activeCfg = LIFE_PATHS[selectedLife];

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 md:p-12 pointer-events-none overflow-y-auto"
      style={{
        background:
          'linear-gradient(100deg, rgba(7,11,22,0.92) 0%, rgba(7,11,22,0.68) 54%, rgba(7,11,22,0.18) 100%)',
      }}
    >
      {/* Top Left Lockup + Life Path Selector */}
      <div className="max-w-xl pt-1 md:pt-4 pointer-events-auto">
        <svg
          viewBox="0 0 510 132"
          className="w-60 sm:w-80 md:w-[430px] h-auto mb-3 sm:mb-5"
          aria-label="Solara Coast — Open World Odyssey"
          role="img"
        >
          <defs>
            <linearGradient id="solaraSun" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#e11d48" />
            </linearGradient>
          </defs>
          <circle cx="54" cy="62" r="40" fill="url(#solaraSun)" opacity="0.95" />
          <rect x="12" y="70" width="84" height="4" fill="#0b1120" opacity="0.7" />
          <rect x="12" y="80" width="84" height="5" fill="#0b1120" opacity="0.8" />
          <rect x="12" y="91" width="84" height="6" fill="#0b1120" opacity="0.9" />
          <path d="M43 104 Q49 72 46 44 L51 44 Q55 72 50 104 Z" fill="#0b1120" />
          <path
            d="M48 45 Q29 36 17 48 Q31 43 47 49 Q29 54 21 68 Q35 56 48 51 Q65 34 81 44 Q66 43 50 48 Q67 55 75 68 Q61 56 49 51 Z"
            fill="#0b1120"
          />
          <text
            x="110"
            y="64"
            fill="#ffffff"
            fontFamily="Bebas Neue, sans-serif"
            fontSize="54"
            letterSpacing="4"
          >
            SOLARA COAST
          </text>
          <text
            x="112"
            y="90"
            fill="#2dd4bf"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="14"
            fontWeight="700"
            letterSpacing="4.6"
          >
            CITIES · CANYONS · HIGHLANDS · BAY
          </text>
        </svg>

        <div className="mb-3 sm:mb-4">
          <div className="text-xs font-semibold tracking-wider text-slate-300 uppercase mb-2">
            Story Mode · Select Life Path
          </div>
          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            role="radiogroup"
            aria-label="Choose life path"
          >
            {LIFE_ORDER.map((id) => {
              const item = LIFE_PATHS[id];
              const isSelected = selectedLife === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectLife(id)}
                  className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    isSelected
                      ? 'bg-[#131f38] border-rose-400 text-white shadow-lg'
                      : 'bg-[#0b1220]/82 border-white/15 text-slate-200 hover:bg-[#111b30] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {LIFE_ICONS[id]}
                      <span className="font-semibold text-sm truncate">{item.title}</span>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-emerald-400 shrink-0">
                      ${item.startingCash.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-300 truncate">
                    {item.startingDistrict} · {item.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed mb-4 max-w-lg">
          {activeCfg.summary}
        </p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart(selectedLife);
            }}
            className="min-h-[48px] px-7 py-3 rounded-md bg-rose-500 hover:bg-rose-400 active:scale-[0.98] text-white font-semibold text-sm sm:text-base tracking-wide shadow-lg transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
          >
            {selectedLife === 'freeroam' ? 'Explore Solara Coast' : `Begin ${activeCfg.title}`}
          </button>
        </div>
      </div>

      {/* Responsive Control Hint in Bottom Safe Margin */}
      <div className="pt-4 text-[11px] sm:text-xs md:text-sm text-slate-300/90 tracking-wide font-medium leading-relaxed">
        <span className="md:hidden">Touch Joystick Move · Drag Screen Look · FIRE Shoot · Drive to Enter Cars</span>
        <span className="hidden md:inline">
          WASD Move · G / Click Fire · V Dodge · 1-5 Weapons · F Enter Car · M Map · Drag Mouse Look · Esc Pause
        </span>
      </div>
    </div>
  );
};
