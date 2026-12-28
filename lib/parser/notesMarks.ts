import type { InlineMark, InlineSpan } from "./schema";

// Pen effects for handwritten notes, written as {red}words{/red} because
// Markdown has nothing for them. Office exports ignore the extra marks.
export const PEN_MARKS = ["red", "green", "blue", "black", "purple", "underline", "highlight", "big"] as const;

export type PenMark = (typeof PEN_MARKS)[number];

const TAG = new RegExp(`(\\{/?(?:${PEN_MARKS.join("|")})\\})`);

/**
 * Turns matching tag pairs into marks. It works across spans, so a pair can
 * surround bold or italic text. A tag without a partner stays as written.
 */
export function applyPenMarks(spans: InlineSpan[]): InlineSpan[] {
  const pieces = spans.flatMap((span) =>
    span.marks.includes("code")
      ? [{ span, tag: "" }]
      : span.text
          .split(TAG)
          .map((text, i) => ({ span: { ...span, text }, tag: i % 2 ? text : "" })),
  );

  const paired = new Set<number>();
  const open = new Map<string, number>();
  pieces.forEach(({ tag }, i) => {
    if (!tag) return;
    const name = tag.replace(/[{}/]/g, "");
    if (!tag.startsWith("{/")) {
      open.set(name, i);
      return;
    }
    const start = open.get(name);
    if (start === undefined) return;
    paired.add(start).add(i);
    open.delete(name);
  });

  const active = new Set<InlineMark>();
  return pieces.flatMap(({ span, tag }, i) => {
    if (paired.has(i)) {
      const name = tag.replace(/[{}/]/g, "") as PenMark;
      if (tag.startsWith("{/")) active.delete(name);
      else active.add(name);
      return [];
    }
    if (!span.text) return [];
    return [active.size > 0 ? { ...span, marks: [...span.marks, ...active] } : span];
  });
}

/** For places that only take plain text, such as table cells. */
export function stripPenMarks(text: string): string {
  return applyPenMarks([{ text, marks: [] }])
    .map((span) => span.text)
    .join("");
}
