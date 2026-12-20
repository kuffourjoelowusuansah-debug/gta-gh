import React from 'react';

/**
 * OPEN WORLD emblem: a globe crossed by a highway, in a gold hex badge with a single star.
 * Pure SVG, so it stays sharp at any size and needs no image download.
 */
export const GameEmblem: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Open World emblem">
    <defs>
      <linearGradient id="ow-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffe08a" />
        <stop offset="0.45" stopColor="#f5b301" />
        <stop offset="1" stopColor="#b86e00" />
      </linearGradient>
      <linearGradient id="ow-night" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1b2333" />
        <stop offset="1" stopColor="#07090e" />
      </linearGradient>
      <linearGradient id="ow-sea" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#1e6fa8" />
        <stop offset="1" stopColor="#0b2f4f" />
      </linearGradient>
      <clipPath id="ow-globe">
        <circle cx="32" cy="33" r="17" />
      </clipPath>
    </defs>
    {/* Hex badge */}
    <path d="M32 2 L58 17 L58 47 L32 62 L6 47 L6 17 Z" fill="url(#ow-night)" stroke="url(#ow-gold)" strokeWidth="3" strokeLinejoin="round" />
    <path d="M32 7.5 L53.5 20 L53.5 44 L32 56.5 L10.5 44 L10.5 20 Z" fill="none" stroke="#f5b301" strokeOpacity="0.25" strokeWidth="1" />
    {/* Globe */}
    <circle cx="32" cy="33" r="17" fill="url(#ow-sea)" />
    <g clipPath="url(#ow-globe)">
      {/* Africa & Europe silhouettes, simplified */}
      <path
        d="M27 20 C30 18 35 18 37 20 C39 22 38 24 41 25 C44 27 45 31 43 34 C41 37 41 41 38 44 C36 47 34 50 32 50 C31 47 31 44 29 41 C27 38 24 37 23 34 C22 31 24 28 23 25 C23 23 25 21 27 20 Z"
        fill="#4f8a3a"
      />
      <path d="M24 14 C27 12 31 13 33 15 C32 17 29 17 27 18 C25 18 23 16 24 14 Z" fill="#6a9a4a" />
      <g fill="none" stroke="#ffe08a" strokeOpacity="0.35" strokeWidth="0.8">
        <ellipse cx="32" cy="33" rx="7" ry="17" />
        <ellipse cx="32" cy="33" rx="13" ry="17" />
        <path d="M15 27 H49 M15 39 H49 M17 33 H47" />
      </g>
    </g>
    <circle cx="32" cy="33" r="17" fill="none" stroke="url(#ow-gold)" strokeWidth="2" />
    {/* Highway sweeping across the globe */}
    <path d="M8 52 C22 46 30 36 38 26 C43 20 49 16 57 14" fill="none" stroke="#0b0d12" strokeWidth="8" strokeLinecap="round" />
    <path d="M8 52 C22 46 30 36 38 26 C43 20 49 16 57 14" fill="none" stroke="#2b2f37" strokeWidth="6" strokeLinecap="round" />
    <path
      d="M8 52 C22 46 30 36 38 26 C43 20 49 16 57 14"
      fill="none"
      stroke="#ffd34d"
      strokeWidth="1.1"
      strokeDasharray="3 2.4"
      strokeLinecap="round"
    />
    {/* Star */}
    <path d="M32 6.5 L33.6 10.6 L38 10.8 L34.6 13.5 L35.8 17.8 L32 15.3 L28.2 17.8 L29.4 13.5 L26 10.8 L30.4 10.6 Z" fill="url(#ow-gold)" stroke="#07090e" strokeWidth="0.6" />
  </svg>
);

/** Wordmark: heavy condensed italic in gold, with the emblem. */
export const GameLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; tagline?: string; className?: string }> = ({
  size = 'lg',
  tagline = 'The whole Earth · One map',
  className = '',
}) => {
  const emblem = size === 'lg' ? 'w-20 h-20 sm:w-24 sm:h-24 [@media(max-height:520px)]:w-12 [@media(max-height:520px)]:h-12' : size === 'md' ? 'w-14 h-14' : 'w-10 h-10';
  const word = size === 'lg' ? 'text-6xl sm:text-7xl [@media(max-height:520px)]:text-4xl' : size === 'md' ? 'text-4xl' : 'text-2xl';
  return (
    <div className={`flex items-center gap-3 sm:gap-4 select-none ${className}`}>
      <GameEmblem className={`${emblem} shrink-0 drop-shadow-[0_6px_18px_rgba(245,179,1,0.25)]`} />
      <div className="leading-none min-w-0">
        <div
          className={`font-game font-extrabold uppercase ${word} logo-wordmark`}
          style={{ transform: 'skewX(-8deg)', transformOrigin: 'left bottom' }}
        >
          Open World
        </div>
        {tagline && size !== 'sm' && (
          <div className="mt-1.5 font-game font-medium uppercase text-[11px] sm:text-xs tracking-[0.42em] text-amber-100/75 whitespace-nowrap">
            {tagline}
          </div>
        )}
      </div>
    </div>
  );
};
