type StepperProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (value: number) => void;
};

export function Stepper({ label, value, min, max, step, suffix = "", onChange }: StepperProps) {
  const button =
    "w-8 py-1 font-mono text-[13px] text-ink transition-colors duration-150 hover:bg-line/40 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div role="group" aria-label={label} className="group flex items-center justify-between gap-3 py-1.5">
      <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft transition-colors duration-150 group-hover:text-ink">
        {label}
      </span>
      <div className="flex items-center border border-line">
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
          className={button}
        >
          −
        </button>
        <output className="w-14 text-center font-mono text-[11px] tabular-nums text-ink">
          {value}
          {suffix}
        </output>
        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          className={button}
        >
          +
        </button>
      </div>
    </div>
  );
}
