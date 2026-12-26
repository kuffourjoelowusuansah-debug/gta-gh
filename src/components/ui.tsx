import React, { useEffect, useRef } from 'react';
import { uiSound } from '../uiSound';
import { Bomb, HandFist } from 'lucide-react';
import type { WeaponId } from '../game/types';

export const money = (n: number) => `₵${Math.round(n).toLocaleString()}`;
/** The game names places "Osu Oxford St · Accra"; read it the way an address is written. */
/** The game shouts its alerts in capitals; say them like a person. */
export const plainCaps = (s: string) =>
  s === s.toUpperCase()
    ? s
        .toLowerCase()
        .replace(/(^|[\s(,:+-])([a-zà-ÿ])/g, (_, a: string, b: string) => a + b.toUpperCase())
        .replace(/ (Of|The|To|In|On|And|A|For|At|By) /g, (w) => w.toLowerCase())
        .replace(/\b(Gps|Iss|Usa|Uk|Uae|Suv|Ufo)\b/g, (w) => w.toUpperCase())
    : s;

export const placeName = (s: string) => s.replace(/\s*·\s*/g, ', ');
export const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);

/** The straight-on arrow used on direction signs. */
export const SignArrow: React.FC<{ deg?: number; className?: string }> = ({ deg = 0, className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} style={{ transform: `rotate(${deg}deg)` }} aria-hidden="true">
    <path d="M12 1.5 21 11h-5.6v11.5H8.6V11H3z" fill="currentColor" />
  </svg>
);

const STAR = '12 1.8 15.1 8.3 22.2 9.2 17 14.2 18.3 21.3 12 17.8 5.7 21.3 7 14.2 1.8 9.2 8.9 8.3';

export const WantedStars: React.FC<{ level: number; className?: string }> = ({ level, className = 'w-6 h-6' }) => (
  <div className="flex items-center gap-0.5" role="img" aria-label={`Wanted level ${level} of 5`}>
    {[1, 2, 3, 4, 5].map((s) => (
      <svg key={s} viewBox="0 0 24 24" className={className}>
        <polygon
          points={STAR}
          fill={s <= level ? '#ffc928' : 'rgba(11,23,29,0.55)'}
          stroke={s <= level ? '#0b171d' : 'rgba(255,255,255,0.4)'}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ))}
  </div>
);

export const Meter: React.FC<{ label: string; value: number; max?: number; color?: string; unit?: string }> = ({
  label,
  value,
  max = 100,
  color = '#f5f8f4',
  unit = '',
}) => (
  <div>
    <div className="flex items-baseline justify-between gap-2 text-sm leading-none mb-1.5">
      <span className="text-mist">{label}</span>
      <span className="num font-bold">
        {Math.round(value)}
        {unit}
      </span>
    </div>
    <div className="h-2 rounded-[3px] bg-ink/60 overflow-hidden">
      <div
        className="h-full transition-[width] duration-200"
        style={{ width: `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%`, background: color }}
      />
    </div>
  </div>
);

/** Side-on silhouettes, muzzle to the right. */
export const WeaponIcon: React.FC<{ id: WeaponId; className?: string }> = ({ id, className = 'w-10 h-5' }) => {
  if (id === 'fists') return <HandFist className={className} aria-hidden="true" />;
  if (id === 'bomb') return <Bomb className={className} aria-hidden="true" />;
  const d: Record<string, string> = {
    pistol: 'M12 5h25v6H26l-1 3.4h-4.6L18.6 21h-7.4l2.2-9.4L12 10z',
    smg: 'M4 7h6V5h22v2h8v3h-8v2h-4v8h-5v-8h-3l-1.6 6h-5l1.5-6H10l-6 4z',
    shotgun: 'M1 9l11-2h34v2H31v1h13v2H31v1.6H20V12h-3l-1.4 3H11l.7-2.6L1 16z',
    rifle: 'M1 8l9-1.4V6h7V3.6h9V6h9v1.4h12v2H35v2h-9.4l2 6.4-4.6 1.4L20.4 12H18l-1.5 5.4h-4.6l1.4-5.4H10L1 14z',
  };
  return (
    <svg viewBox="0 0 48 22" className={className} aria-hidden="true">
      <path d={d[id] ?? d.rifle} fill="currentColor" strokeLinejoin="round" />
    </svg>
  );
};

/** One choice out of a few; the picked one is white. */
export function Choice<T extends string>({
  value,
  options,
  onPick,
  testPrefix,
  className = '',
}: {
  value: T;
  options: ReadonlyArray<{ id: T; label: string; note?: string }>;
  onPick: (id: T) => void;
  testPrefix?: string;
  className?: string;
}) {
  return (
    <div className={`grid gap-1.5 ${className}`} role="group">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className="opt"
          data-on={value === o.id}
          aria-pressed={value === o.id}
          data-testid={testPrefix ? `${testPrefix}-${o.id}` : undefined}
          onClick={() => onPick(o.id)}
        >
          {o.label}
          {o.note && <span className="sub">{o.note}</span>}
        </button>
      ))}
    </div>
  );
}

export const Switch: React.FC<{ on: boolean; onChange: () => void; label: string }> = ({ on, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={onChange}
    className={`relative w-16 h-9 rounded-[7px] shrink-0 transition-colors border-2 ${on ? 'bg-sign border-white/80' : 'bg-ink border-white/25'}`}
  >
    <span
      className={`absolute top-[3px] w-[26px] h-[26px] rounded-[5px] transition-[left,background-color] duration-150 ${on ? 'left-[31px] bg-paper' : 'left-[3px] bg-mist'}`}
      aria-hidden="true"
    />
  </button>
);

/** Asks before doing something that cannot be undone. Enter does it, Escape does not. */
export const Confirm: React.FC<{ title: string; note: string; yes: string; no?: string; onYes: () => void; onNo: () => void }> = ({
  title,
  note,
  yes,
  no = 'Cancel',
  onYes,
  onNo,
}) => {
  const first = useRef<HTMLButtonElement | null>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') return;
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        uiSound('back');
        onNo();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  return (
    <div className="absolute inset-0 z-40 bg-ink/75 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-label={title} data-testid="confirm">
      <div className="panel w-[min(480px,100%)] p-7 short:p-5 animate-[cardIn_0.16s_ease-out]">
        <h2 className="font-display text-4xl short:text-3xl leading-none">{title}</h2>
        <p className="mt-3 short:mt-2 text-base leading-snug text-[#dbe7ea]">{note}</p>
        <div className="mt-6 short:mt-4 grid grid-cols-2 gap-2">
          <button ref={first} type="button" data-ui="back" className="btn btn-white" onClick={onNo}>
            {no}
          </button>
          <button type="button" data-testid="confirm-yes" className="btn btn-main" onClick={onYes}>
            {yes}
          </button>
        </div>
      </div>
    </div>
  );
};

/** 1 bronze, 2 silver, 3 gold. */
export const Medal: React.FC<{ medal: number; className?: string }> = ({ medal, className = 'w-6 h-6' }) => {
  const [face, rim] = [['#c98d5a', '#7a4a24'], ['#c98d5a', '#7a4a24'], ['#dfe7ea', '#75878f'], ['#ffc928', '#a87400']][medal] ?? ['#dfe7ea', '#75878f'];
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label={['', 'Bronze medal', 'Silver medal', 'Gold medal'][medal]}>
      <path d="M12 2h9l5 14h-9zM36 2h-9l-5 14h9z" fill="#ff5f42" />
      <circle cx="24" cy="30" r="16" fill={face} stroke={rim} strokeWidth="2.5" />
      <path d="M24 19.500l3.200 6.600 7.200 1-5.200 5.100 1.200 7.200-6.400-3.400-6.400 3.400 1.200-7.200-5.200-5.100 7.200-1z" fill={rim} />
    </svg>
  );
};
