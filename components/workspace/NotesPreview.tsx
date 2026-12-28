"use client";

import { useDeferredValue, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { NotesOptions } from "@/lib/exportFormat";
import { onSavedChange, savedVersion } from "@/lib/handwriting/store";
import { prepareNotes, type Notes } from "@/lib/notes/notes";
import type { MorphlyDocument } from "@/lib/parser/schema";

const PREVIEW_PAGES = 4;
// Any letter that is not Latin.
const OTHER_SCRIPT = /(?!\p{Script=Latin})\p{L}/u;

export default function NotesPreview({ doc, options }: { doc: MorphlyDocument; options: NotesOptions }) {
  const [notes, setNotes] = useState<Notes | null>(null);
  const [failed, setFailed] = useState(false);
  const latestDoc = useDeferredValue(doc);
  // Redraws when the user's own handwriting or font changes.
  const saved = useSyncExternalStore(onSavedChange, savedVersion);

  useEffect(() => {
    let cancelled = false;
    prepareNotes(latestDoc, options).then(
      (result) => {
        if (cancelled) return;
        setNotes(result);
        setFailed(false);
      },
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [latestDoc, options, saved]);

  if (failed) return <p className="px-4 py-4 text-sm text-ink-soft">The preview could not be drawn.</p>;
  if (!notes) return <p className="px-4 py-4 font-mono text-xs text-ink-soft">Picking up the pen…</p>;

  const shown = Math.min(notes.pageCount, PREVIEW_PAGES);
  return (
    <div className="space-y-3 px-4 py-3">
      {OTHER_SCRIPT.test(JSON.stringify(latestDoc)) && (
        <p className="text-xs leading-relaxed text-ink-soft">
          Handwritten notes are made for English. Letters from other scripts will look typed.
        </p>
      )}
      {Array.from({ length: shown }, (_, i) => (
        <PageCanvas key={i} notes={notes} index={i} />
      ))}
      <p className="text-center font-mono text-[10px] uppercase tracking-wider text-ink-soft">
        {notes.pageCount} {notes.pageCount === 1 ? "page" : "pages"}
        {notes.pageCount > shown && `, first ${shown} shown`}
      </p>
    </div>
  );
}

function PageCanvas({ notes, index }: { notes: Notes; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current) notes.draw(ref.current, index, 0.5);
  }, [notes, index]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`Handwritten page ${index + 1}`}
      className="block w-full border border-line"
      style={{ aspectRatio: `${notes.width} / ${notes.height}` }}
    />
  );
}
