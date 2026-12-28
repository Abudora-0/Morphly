import type { TextStyle } from "@/lib/notes/layout";
import type { Pen } from "@/lib/notes/pen";
import { standIn, type Alphabet } from "./alphabet";
import type { Glyph } from "./scan";

/**
 * Writes with the user's own letters. Characters that are not on their sheet
 * come from the fallback pen.
 */
export function alphabetPen({ letters, xHeight }: Alphabet, fallback: Pen): Pen {
  const tinted = new WeakMap<Glyph, Map<string, HTMLCanvasElement>>();
  const unit = (style: TextStyle) => (style.size * 0.48) / xHeight;

  // The same for every version of a letter, so measuring and writing agree.
  const advance = (versions: Glyph[], style: TextStyle) =>
    (versions.reduce((sum, glyph) => sum + glyph.width, 0) / versions.length) * unit(style) +
    style.size * (style.bold ? 0.05 : 0.02);

  const measure: Pen["measure"] = (ctx, text, style) => {
    let width = 0;
    for (const char of text) {
      const versions = letters.get(standIn(char));
      if (versions) width += advance(versions, style);
      else width += char === " " ? style.size * 0.32 : fallback.measure(ctx, char, style);
    }
    return width;
  };

  function inked(glyph: Glyph, ink: string): HTMLCanvasElement {
    const colours = tinted.get(glyph) ?? new Map<string, HTMLCanvasElement>();
    tinted.set(glyph, colours);
    let canvas = colours.get(ink);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = glyph.width;
      canvas.height = glyph.height;
      const context = canvas.getContext("2d")!;
      const image = context.createImageData(glyph.width, glyph.height);
      glyph.alpha.forEach((alpha, i) => (image.data[i * 4 + 3] = alpha));
      context.putImageData(image, 0, 0);
      context.globalCompositeOperation = "source-in";
      context.fillStyle = ink;
      context.fillRect(0, 0, glyph.width, glyph.height);
      colours.set(ink, canvas);
    }
    return canvas;
  }

  return {
    measure,
    write(ctx, word, style, ink, random) {
      const wobble = (amount: number) => (random() - 0.5) * 2 * amount;
      const size = unit(style);
      // Leans around the baseline.
      if (style.italic) ctx.transform(1, 0, -0.2, 1, 0, 0);

      let x = 0;
      for (const char of word) {
        const versions = letters.get(standIn(char));
        const step = measure(ctx, char, style);
        ctx.save();
        ctx.translate(x, wobble(0.8));
        if (versions) {
          const glyph = versions[Math.floor(random() * versions.length)];
          ctx.rotate(wobble(0.025));
          const left = (step - glyph.width * size) / 2;
          // Pen lines thin out when shrunk, so each is laid twice, a hair apart.
          // Bold adds a third further off.
          for (const offset of style.bold ? [0, 0.6, style.size * 0.045] : [0, 0.6]) {
            ctx.drawImage(inked(glyph, ink), left + offset, glyph.top * size, glyph.width * size, glyph.height * size);
          }
        } else if (char.trim()) {
          fallback.write(ctx, char, style, ink, random);
        }
        ctx.restore();
        x += step;
      }
    },
  };
}
