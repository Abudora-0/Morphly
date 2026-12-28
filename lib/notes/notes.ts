// Browser only: fonts and canvas. Imported on demand so the rest of the app
// never downloads any of it.
import type { NotesOptions } from "@/lib/exportFormat";
import type { MorphlyDocument } from "@/lib/parser/schema";
import { drawPage, fontString } from "./draw";
import { HANDS } from "./hands";
import { layoutNotes, PAGE_SIZES, type Page } from "./layout";
import { buildPdf, type PdfImage } from "./pdf";
import { photograph } from "./photo";

export type Notes = {
  pageCount: number;
  width: number;
  height: number;
  draw(canvas: HTMLCanvasElement, index: number, zoom: number): void;
};

export async function prepareNotes(doc: MorphlyDocument, options: NotesOptions): Promise<Notes> {
  const { family, scale, joined } = HANDS[options.hand];
  await loadFont(doc, family);

  const paper = PAGE_SIZES[options.pageSize];
  const writing = options.textSize / 100;
  const size = { width: paper.width / writing, height: paper.height / writing };

  const context = document.createElement("canvas").getContext("2d")!;
  const pages: Page[] = layoutNotes(doc, size, (text, style) => {
    context.font = fontString(style, family, scale);
    return context.measureText(text).width;
  });
  const settings = { size, ruling: options.ruling, paper: options.paper, ink: options.ink, family, scale, joined };
  const flat = document.createElement("canvas");

  return {
    pageCount: pages.length,
    width: paper.width,
    height: paper.height,
    draw(canvas, index, zoom) {
      const sheet = options.finish === "photo" ? flat : canvas;
      for (const target of [canvas, sheet]) {
        target.width = Math.round(paper.width * zoom);
        target.height = Math.round(paper.height * zoom);
      }
      const ctx = sheet.getContext("2d")!;
      ctx.scale(zoom * writing, zoom * writing);
      drawPage(ctx, pages[index], settings, index + 1);
      if (sheet !== canvas) photograph(canvas.getContext("2d")!, sheet, index + 1);
    },
  };
}

export async function notesToPdf(doc: MorphlyDocument, options: NotesOptions): Promise<Blob> {
  const notes = await prepareNotes(doc, options);
  const canvas = document.createElement("canvas");
  const images: PdfImage[] = [];

  for (let i = 0; i < notes.pageCount; i++) {
    notes.draw(canvas, i, 1);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("Your browser could not render the pages.");
    images.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
  }

  return new Blob([buildPdf(images, PAGE_SIZES[options.pageSize].points)], { type: "application/pdf" });
}

// Canvas does not wait for web fonts, so load the one in use first.
async function loadFont(doc: MorphlyDocument, family: string) {
  const characters = Array.from(new Set(JSON.stringify(doc))).join("");
  await Promise.all([
    document.fonts.load(`32px ${family}`, characters),
    document.fonts.load(`700 32px ${family}`, characters),
  ]);
}
