import React, { useId, useRef } from 'react';

export interface Option<T extends string> {
  value: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface OptionGroupProps<T extends string> {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A radio group: one Tab stop, with arrow keys moving the selection. */
export default function OptionGroup<T extends string>({ label, options, value, onChange }: OptionGroupProps<T>) {
  const labelId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    buttons.current[next]?.focus();
  };

  return (
    <div className="space-y-1.5">
      <span id={labelId} className="text-slate-950 uppercase tracking-wider text-[10px] font-black block">{label}</span>
      <div className={`grid gap-2 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-4'}`} role="radiogroup" aria-labelledby={labelId}>
        {options.map(({ value: optionValue, label: optionLabel, icon: Icon }, index) => {
          const isSelected = value === optionValue;
          return (
            <button
              key={optionValue}
              ref={(el) => {
                buttons.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onChange(optionValue)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`p-2 border-2 border-black rounded-xl flex flex-col items-center justify-center gap-1 transition-all outline-none focus-visible:ring-3 focus-visible:ring-black ${
                isSelected ? 'bg-[#FFD53D] shadow-none translate-y-[1px]' : 'bg-white hover:bg-slate-50 shadow-[1.5px_1.5px_0px_0px_#000000]'
              }`}
            >
              <Icon className="h-4 w-4 text-slate-950" />
              <span className="text-[9px] font-black">{optionLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
