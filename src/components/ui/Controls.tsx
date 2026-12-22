import React from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  description,
}) => (
  <div className="flex items-center justify-between gap-3 py-1">
    <div className="min-w-0">
      <div className="text-xs font-medium text-foreground">{label}</div>
      {description && (
        <div className="text-[11px] text-muted-foreground leading-tight mt-0.5">
          {description}
        </div>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
        checked
          ? 'bg-primary border-primary'
          : 'bg-zinc-800 border-zinc-700 hover:border-zinc-600'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
          checked ? 'translate-x-[18px] bg-zinc-950' : 'translate-x-0.5 bg-zinc-300'
        }`}
      />
    </button>
  </div>
);

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  helper?: string;
  onChange: (value: number) => void;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  helper,
  onChange,
}) => {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {displayValue ?? value}
        </span>
      </div>
      <input
        type="range"
        className="amber-slider w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{
          background: `linear-gradient(to right, #f59e0b 0%, #f59e0b ${pct}%, #27272a ${pct}%, #27272a 100%)`,
        }}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {helper && (
        <div className="text-[10px] text-muted-foreground">{helper}</div>
      )}
    </div>
  );
};

interface ColorInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export const ColorInput: React.FC<ColorInputProps> = ({
  label,
  value,
  onChange,
}) => (
  <div className="space-y-1.5">
    <span className="block text-xs font-medium text-foreground">{label}</span>
    <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1.5">
      <label className="relative h-5 w-7 shrink-0 cursor-pointer overflow-hidden rounded border border-zinc-700">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#ffffff'}
          onChange={(e) => onChange(e.target.value)}
          className="absolute -inset-2 h-10 w-12 cursor-pointer border-0 bg-transparent p-0"
        />
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent font-mono text-xs text-foreground outline-none"
        spellCheck={false}
      />
    </div>
  </div>
);
