import type { TextStyle } from "./layout";

/** Something that can write: a font, or letters cut from the user's own sheet. */
export type Pen = {
  measure(ctx: CanvasRenderingContext2D, text: string, style: TextStyle): number;
  /** Writes one word, starting at the origin on its baseline. */
  write(ctx: CanvasRenderingContext2D, word: string, style: TextStyle, ink: string, random: () => number): void;
};

export function fontString(style: TextStyle, family: string, scale: number): string {
  return `${style.italic ? "italic " : ""}${style.bold ? "700 " : ""}${Math.round(style.size * scale)}px ${family}`;
}

export function fontPen(family: string, scale: number, joined?: boolean): Pen {
  const measure: Pen["measure"] = (ctx, text, style) => {
    ctx.font = fontString(style, family, scale);
    return ctx.measureText(text).width;
  };

  return {
    measure,
    write(ctx, word, style, ink, random) {
      ctx.font = fontString(style, family, scale);
      ctx.fillStyle = ink;
      if (joined) {
        ctx.fillText(word, 0, 0);
        return;
      }
      // Letter by letter, so the same letter never comes out twice the same.
      const wobble = (amount: number) => (random() - 0.5) * 2 * amount;
      let before = "";
      for (const letter of word) {
        ctx.save();
        ctx.translate(ctx.measureText(before).width, wobble(0.9));
        ctx.rotate(wobble(0.035));
        const size = 1 + wobble(0.045);
        ctx.scale(size, size);
        ctx.fillText(letter, 0, 0);
        ctx.restore();
        before += letter;
      }
    },
  };
}
