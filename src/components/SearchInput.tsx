import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Delete } from 'lucide-react';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/**
 * A search box that suits a game played sideways.
 *
 * A phone's own keyboard opens along the bottom of the phone, not of the game, and covers half of
 * it. On touch screens this field keeps that keyboard shut and shows the game's own keys instead,
 * on the right-hand side, so the results stay in view on the left.
 */
export const SearchInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  onFocus?: () => void;
}> = ({ value, onChange, placeholder, onFocus }) => {
  const ref = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const touch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches ?? false);
  const keys = open && touch;

  useEffect(() => {
    if (!keys) return;
    const html = document.documentElement;
    html.classList.add('kb-open');
    return () => html.classList.remove('kb-open');
  }, [keys]);

  const root = keys ? ref.current?.closest('[data-game-root]') : null;
  const key = (label: React.ReactNode, act: () => void, className = '', aria?: string) => (
    <button
      key={aria ?? String(label)}
      type="button"
      tabIndex={-1}
      aria-label={aria}
      // keeps the field focused, so the keys stay open
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        act();
      }}
      onMouseDown={(e) => e.preventDefault()}
      className={`h-full flex-1 min-w-0 rounded-[7px] bg-raised active:bg-paper active:text-ink font-bold text-[19px] flex items-center justify-center ${className}`}
    >
      {label}
    </button>
  );

  return (
    <>
      <input
        ref={ref}
        type="text"
        value={value}
        inputMode={touch ? 'none' : 'search'}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          setOpen(true);
          onFocus?.();
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter' || e.key === 'Escape') ref.current?.blur();
        }}
      />
      {keys &&
        root &&
        createPortal(
          <div
            data-testid="game-keyboard"
            className="absolute z-[70] right-[max(8px,env(safe-area-inset-right))] bottom-[max(8px,env(safe-area-inset-bottom))] w-[56%] max-w-[480px] h-[min(62%,250px)] rounded-[12px] bg-night p-2 flex flex-col gap-1.5 text-white shadow-[0_8px_30px_rgba(4,14,19,0.6)] pointer-events-auto touch-none select-none"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {ROWS.map((row, i) => (
              <div key={row} className={`flex-1 min-h-0 flex gap-1 ${i === 1 ? 'px-[4%]' : ''}`}>
                {[...row].map((c) => key(c, () => onChange(value + (value ? c.toLowerCase() : c))))}
                {i === 2 && key(<Delete className="w-6 h-6" />, () => onChange(value.slice(0, -1)), '!flex-[1.7]', 'Delete a letter')}
              </div>
            ))}
            <div className="flex-1 min-h-0 flex gap-1">
              {key('Clear', () => onChange(''), '!text-[15px]')}
              {key('Space', () => onChange(value + ' '), '!flex-[3] !text-[15px]')}
              {key('Done', () => ref.current?.blur(), '!bg-sign !text-[15px]')}
            </div>
          </div>,
          root,
        )}
    </>
  );
};
