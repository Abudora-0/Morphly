// Browser only: picks what to write with, and loads whatever it needs first.

import { buildAlphabet } from "@/lib/handwriting/alphabet";
import { alphabetPen } from "@/lib/handwriting/alphabetPen";
import { loadSaved, type UploadedFont } from "@/lib/handwriting/store";
import type { BuiltInHand, HandId } from "@/lib/exportFormat";
import { HANDS } from "./hands";
import { fontPen, type Pen } from "./pen";

const uploaded = new WeakMap<ArrayBuffer, string>();
let uploads = 0;

export async function preparePen(hand: HandId, characters: string): Promise<Pen> {
  if (hand === "mine") {
    const { sheets } = await loadSaved();
    const fallback = await builtInPen("nothing", characters);
    return sheets?.length ? alphabetPen(buildAlphabet(sheets), fallback) : fallback;
  }
  if (hand === "upload") {
    const { font } = await loadSaved();
    return font ? uploadedPen(font) : builtInPen("nothing", characters);
  }
  return builtInPen(hand, characters);
}

async function builtInPen(hand: BuiltInHand, characters: string): Promise<Pen> {
  const { family, scale, joined } = HANDS[hand];
  // Canvas does not wait for web fonts.
  await Promise.all([
    document.fonts.load(`32px ${family}`, characters),
    document.fonts.load(`700 32px ${family}`, characters),
  ]);
  return fontPen(family, scale, joined);
}

/** Registers a font file with the page, or says why it cannot be used. */
export async function registerFont(data: ArrayBuffer): Promise<string> {
  let family = uploaded.get(data);
  if (!family) {
    family = `morphly-upload-${++uploads}`;
    const face = new FontFace(family, data);
    await face.load();
    document.fonts.add(face);
    uploaded.set(data, family);
  }
  return family;
}

async function uploadedPen(font: UploadedFont): Promise<Pen> {
  const family = await registerFont(font.data);
  // Sized by its small letters, to match the built in hands.
  const context = document.createElement("canvas").getContext("2d")!;
  context.font = `100px ${family}`;
  const xHeight = context.measureText("x").actualBoundingBoxAscent || 48;
  return fontPen(family, Math.min(1.8, Math.max(0.6, 48 / xHeight)), true);
}
