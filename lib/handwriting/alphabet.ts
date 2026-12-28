// Turns the letters read from one or more sheets into something to write with.

import type { Glyph, SheetLetters } from "./scan";

export type Alphabet = {
  /** Every way each character was written, placed against the line. */
  letters: Map<string, Glyph[]>;
  /** Height of the small letters, in sheet pixels. */
  xHeight: number;
};

const SMALL = "acemnorsuvwxz";
// Characters that rest on the line, so their bottom can be put there.
const SITTING = /^[abcdehiklmnorstuvwxzA-IK-PR-Z0-9]$/;
const HANGING = /^[gpqy]$/;

// Typographic characters that can borrow a written one.
const STAND_INS: Record<string, string> = { "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "\u2014": "-" };

export const standIn = (char: string) => STAND_INS[char] ?? char;

export function buildAlphabet(sheets: SheetLetters[]): Alphabet {
  const all = sheets.flatMap((sheet) => Object.entries(sheet));
  const small = all.filter(([char]) => SMALL.includes(char)).map(([, glyph]) => glyph);
  const xHeight = median(small.map((glyph) => glyph.height), 40);
  // How far above or below the printed line this person tends to write.
  const drift = median(small.map((glyph) => glyph.top + glyph.height), 0);

  const letters = new Map<string, Glyph[]>();
  for (const [char, glyph] of all) {
    const top = SITTING.test(char) ? -glyph.height : HANGING.test(char) ? -xHeight : glyph.top - drift;
    letters.set(char, [...(letters.get(char) ?? []), { ...glyph, top }]);
  }
  return { letters, xHeight };
}

function median(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}
