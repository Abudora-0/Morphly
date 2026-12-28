import { useEffect, useState, useSyncExternalStore } from "react";
import { HandwritingDialog } from "@/components/workspace/HandwritingDialog";
import { HAND_IDS, type HandId } from "@/lib/exportFormat";
import { loadSaved, onSavedChange, save, savedVersion, type Saved } from "@/lib/handwriting/store";
import { HANDS } from "@/lib/notes/hands";
import { registerFont } from "@/lib/notes/pens";

const FONT_LIMIT_BYTES = 5 * 1024 * 1024;

const cell = (active: boolean) =>
  [
    "cursor-pointer px-2 py-1.5 text-left leading-tight transition-colors duration-150 focus-within:outline-2 focus-within:outline-ink",
    active ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-line/40",
  ].join(" ");

const link =
  "cursor-pointer font-mono text-[10px] uppercase tracking-wider text-ink-soft underline-offset-2 hover:text-ink hover:underline";

export default function HandPicker({ value, onChange }: { value: HandId; onChange: (hand: HandId) => void }) {
  const version = useSyncExternalStore(onSavedChange, savedVersion);
  const [saved, setSaved] = useState<Saved>({});
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadSaved().then((found) => !cancelled && setSaved(found));
    return () => {
      cancelled = true;
    };
  }, [version]);

  async function addFont(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > FONT_LIMIT_BYTES) {
      setError("That font file is over 5 MB.");
      return;
    }
    try {
      const data = await file.arrayBuffer();
      await registerFont(data);
      await save("font", { name: file.name, data });
      onChange("upload");
    } catch {
      setError(`${file.name} is not a font this browser can use.`);
    }
  }

  const fontInput = (
    <input
      type="file"
      accept=".ttf,.otf,.woff,.woff2"
      className="sr-only"
      onChange={(e) => {
        addFont(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return (
    <div role="group" aria-label="Handwriting" className="py-2">
      <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Handwriting</span>
      <div className="mt-2 grid grid-cols-3 gap-px border border-line bg-line">
        {HAND_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={id === value}
            className={`${cell(id === value)} text-[17px]`}
            style={{ fontFamily: HANDS[id].family }}
          >
            {HANDS[id].label}
          </button>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-px border border-line bg-line">
        <button
          type="button"
          onClick={() => (saved.sheets ? onChange("mine") : setIsScanning(true))}
          aria-pressed={value === "mine"}
          className={`${cell(value === "mine")} text-sm`}
        >
          {saved.sheets ? "My handwriting" : "+ My handwriting"}
        </button>
        {saved.font ? (
          <button
            type="button"
            onClick={() => onChange("upload")}
            aria-pressed={value === "upload"}
            title={saved.font.name}
            className={`${cell(value === "upload")} truncate text-sm`}
          >
            My font
          </button>
        ) : (
          <label className={`${cell(false)} text-sm`}>
            + Upload a font
            {fontInput}
          </label>
        )}
      </div>

      {(saved.sheets || saved.font) && (
        <div className="mt-1.5 flex gap-4">
          {saved.sheets && (
            <button type="button" onClick={() => setIsScanning(true)} className={link}>
              Redo handwriting
            </button>
          )}
          {saved.font && (
            <label className={link}>
              Replace font
              {fontInput}
            </label>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-1.5 font-mono text-xs text-ink">
          {error}
        </p>
      )}

      {isScanning && <HandwritingDialog onClose={() => setIsScanning(false)} onSaved={() => onChange("mine")} />}
    </div>
  );
}
