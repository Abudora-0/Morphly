import { HAND_IDS, type HandId } from "@/lib/exportFormat";
import { HANDS } from "@/lib/notes/hands";

export default function HandPicker({ value, onChange }: { value: HandId; onChange: (hand: HandId) => void }) {
  return (
    <div role="group" aria-label="Handwriting" className="py-2">
      <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Handwriting</span>
      <div className="mt-2 grid grid-cols-2 gap-px border border-line bg-line">
        {HAND_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={id === value}
            className={[
              "px-2 py-1.5 text-left text-[17px] leading-tight transition-colors duration-150",
              id === value ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-line/40",
            ].join(" ")}
            style={{ fontFamily: HANDS[id].family }}
          >
            {HANDS[id].label}
          </button>
        ))}
      </div>
    </div>
  );
}
