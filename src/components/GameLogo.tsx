import React from 'react';

/**
 * Open World emblem: a green highway sign. The road on it runs straight to the horizon,
 * and the horizon is the curve of the Earth. Plain SVG, sharp at any size.
 */
export const GameEmblem: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Open World emblem">
    <rect x="1" y="1" width="62" height="62" rx="13" fill="#006b4d" />
    <clipPath id="ow-in"><rect x="6.5" y="6.5" width="51" height="51" rx="8" /></clipPath>
    <g clipPath="url(#ow-in)">
      <circle cx="32" cy="68" r="38" fill="#fff" />
      <path d="M30.3 30 33.7 30 45 60 19 60z" fill="#006b4d" />
      <path d="M31.4 34h1.2l.6 5h-2.4zM30.6 42.5h2.8l.7 6.5h-4.2zM29.5 52.500h5l1 7.500h-7z" fill="#ffc928" />
      <path d="M32 10.500 34.200 16.200 40.200 16.500 35.500 20.300 37.100 26.200 32 22.900 26.900 26.200 28.500 20.300 23.800 16.500 29.800 16.200z" fill="#ffc928" />
    </g>
    <rect x="5" y="5" width="54" height="54" rx="9.500" fill="none" stroke="#fff" strokeWidth="2.600" />
  </svg>
);

/** Emblem and name, stacked like the two lines of a road sign. */
export const GameLogo: React.FC<{ size?: 'sm' | 'lg'; className?: string }> = ({ size = 'lg', className = '' }) => (
  <div className={`flex items-center select-none text-white ${size === 'lg' ? 'gap-4 short:gap-3' : 'gap-2.5'} ${className}`}>
    <GameEmblem className={`shrink-0 ${size === 'lg' ? 'w-28 h-28 short:w-16 short:h-16' : 'w-10 h-10'}`} />
    <div
      className={`font-display uppercase ${size === 'lg' ? 'text-[72px] short:text-[42px] leading-[0.82]' : 'text-[25px] leading-[0.82]'}`}
      style={{ fontWeight: 1000 }}
    >
      <div>Open</div>
      <div>World</div>
    </div>
  </div>
);
