// The printed sheet: one box per character between four black squares. The same
// numbers are used to print it and to cut the letters out of a photo of it.

export const CHARS = Array.from(
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?'\":;-()&@#%+=/*",
);

/** A4 at 150 dpi. */
export const SHEET = { width: 1240, height: 1754 } as const;
export const MARKER = 36;
/** Centres of the squares: top left, top right, bottom right, bottom left. */
export const CORNERS: readonly [number, number][] = [
  [80, 200],
  [1160, 200],
  [1160, 1674],
  [80, 1674],
];

export const COLUMNS = 9;
export const CELL = { width: 112, height: 157 };
export const GRID = { left: 116, top: 230 };
/** Where the writing line sits, measured from the top of a box. */
export const BASELINE = 112;
/** The part of a box that is read, clear of its border and printed label. */
export const INNER = { left: 8, top: 30, right: 104, bottom: 150 };

export function cellOrigin(index: number): [number, number] {
  return [GRID.left + (index % COLUMNS) * CELL.width, GRID.top + Math.floor(index / COLUMNS) * CELL.height];
}

export function drawSheet(ctx: CanvasRenderingContext2D, page: number, pages: number) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);

  ctx.fillStyle = "#000000";
  for (const [x, y] of CORNERS) ctx.fillRect(x - MARKER / 2, y - MARKER / 2, MARKER, MARKER);

  ctx.textBaseline = "alphabetic";
  ctx.font = "700 34px sans-serif";
  ctx.fillText(`Morphly handwriting sheet ${page} of ${pages}`, 62, 80);
  ctx.font = "22px sans-serif";
  ctx.fillText("Write each character in its box with a dark pen, sitting on the solid line.", 62, 122);
  ctx.fillText("Then photograph the whole page flat, in good light, with all four squares showing.", 62, 152);

  // The guides are pale enough to vanish when the photo is read.
  CHARS.forEach((char, i) => {
    const [x, y] = cellOrigin(i);
    ctx.strokeStyle = "#d4dce6";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, CELL.width, CELL.height);

    ctx.beginPath();
    ctx.moveTo(x + 8, y + BASELINE);
    ctx.lineTo(x + CELL.width - 8, y + BASELINE);
    ctx.stroke();
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(x + 8, y + BASELINE - 42);
    ctx.lineTo(x + CELL.width - 8, y + BASELINE - 42);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#8a94a3";
    ctx.font = "20px sans-serif";
    ctx.fillText(char, x + 7, y + 22);
  });
}
