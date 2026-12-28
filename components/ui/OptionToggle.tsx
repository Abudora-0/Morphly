type Option<T> = { value: T; label: string };

type OptionToggleProps<T> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

const COLUMNS: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };

export function OptionToggle<T>({ label, options, value, onChange }: OptionToggleProps<T>) {
  const activeIndex = options.findIndex((o) => o.value === value);

  return (
    <div className="group flex items-center justify-between gap-3 py-1.5">
      <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft transition-colors duration-150 group-hover:text-ink">
        {label}
      </span>
      {/* Equal-width columns, so the travelling indicator below can be a plain
          fraction of the width that lands exactly on any option regardless of
          label length ("Letter" vs "A4"). */}
      <div className={`relative grid border border-line ${COLUMNS[options.length]}`}>
        {/* One travelling block behind the labels, so switching reads as the
            selection moving rather than two independent backgrounds. */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 bg-ink transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ width: `${100 / options.length}%`, transform: `translateX(${activeIndex * 100}%)` }}
        />
        {options.map((opt, i) => {
          const active = i === activeIndex;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={active}
              className={[
                "relative z-10 px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors duration-200 active:scale-[0.97]",
                active ? "text-paper" : "text-ink hover:text-ink-soft",
              ].join(" ")}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
