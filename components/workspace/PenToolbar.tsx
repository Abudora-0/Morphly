import type { RefObject } from "react";
import { INK_NAMES } from "@/lib/exportFormat";
import { INKS } from "@/lib/notes/draw";
import { applyPenTool, type PenTool } from "@/lib/notes/penTools";

const STYLES: { tool: PenTool; label: string; className?: string }[] = [
  { tool: "bold", label: "Bold", className: "font-bold" },
  { tool: "underline", label: "Underline", className: "underline underline-offset-2" },
  { tool: "highlight", label: "Highlight", className: "bg-[#ffd60a]/50 px-1" },
  { tool: "big", label: "Bigger" },
];

type PenToolbarProps = {
  textarea: RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
};

export function PenToolbar({ textarea, onChange }: PenToolbarProps) {
  function apply(tool: PenTool) {
    const field = textarea.current;
    if (!field) return;
    const edit = applyPenTool(field.value, field.selectionStart, field.selectionEnd, tool);
    if (!edit) return;

    field.focus();
    field.setSelectionRange(edit.from, edit.to);
    // insertText keeps Ctrl+Z working; setting the value would not.
    if (!document.execCommand?.("insertText", false, edit.insert)) {
      onChange(field.value.slice(0, edit.from) + edit.insert + field.value.slice(edit.to));
    }
    requestAnimationFrame(() => field.setSelectionRange(edit.from, edit.from + edit.insert.length));
  }

  const button =
    "font-mono text-[11px] uppercase tracking-wider text-ink transition-colors duration-150 hover:text-ink-soft active:scale-[0.97]";

  return (
    <div
      role="toolbar"
      aria-label="Style the selected words"
      // Keeps the selection in the text while a button is pressed.
      onMouseDown={(e) => e.preventDefault()}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2"
    >
      {STYLES.map(({ tool, label, className }) => (
        <button key={tool} type="button" onClick={() => apply(tool)} className={button}>
          <span className={className}>{label}</span>
        </button>
      ))}
      <span aria-hidden className="h-3 w-px bg-line" />
      <span className="flex items-center gap-2">
        {INK_NAMES.map((ink) => (
          <button
            key={ink}
            type="button"
            onClick={() => apply(ink)}
            aria-label={`${ink} ink`}
            title={`${ink} ink`}
            className="h-4 w-4 transition-transform duration-150 hover:scale-110 active:scale-95"
            style={{ background: INKS[ink] }}
          />
        ))}
      </span>
      <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-wider text-ink-soft/70 xl:block">
        Select words, then pick a style
      </span>
    </div>
  );
}
