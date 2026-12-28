// Reads a photo of a filled sheet: finds the squares, flattens the page and cuts
// out each letter. Works on plain grey pixels, so it needs no browser.

import { BASELINE, CHARS, CORNERS, INNER, SHEET, cellOrigin } from "./sheet";

export type Gray = { data: Uint8Array; width: number; height: number };
export type Point = [number, number];
/** One written character: its ink as coverage, placed against the writing line. */
export type Glyph = { width: number; height: number; top: number; alpha: Uint8Array };
export type SheetLetters = Record<string, Glyph>;

/** The centre of the black square at or beside a tap, or null if there is none. */
export function findSquare(photo: Gray, [tapX, tapY]: Point): Point | null {
  const radius = Math.round(Math.max(photo.width, photo.height) * 0.035);
  const left = Math.max(0, Math.round(tapX) - radius);
  const top = Math.max(0, Math.round(tapY) - radius);
  const width = Math.min(photo.width, Math.round(tapX) + radius) - left;
  const height = Math.min(photo.height, Math.round(tapY) + radius) - top;
  if (width <= 0 || height <= 0) return null;

  const window = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) window[y * width + x] = photo.data[(top + y) * photo.width + left + x];
  }

  const paper = percentile(window, 0.85);
  const darkest = percentile(window, 0.01);
  if (paper - darkest < 60) return null;
  const limit = (paper + darkest) / 2;

  const squares = components(window.map((value) => (value < limit ? 1 : 0)), width, height).filter((pixels) => {
    const box = bounds(pixels, width);
    const w = box.right - box.left + 1;
    const h = box.bottom - box.top + 1;
    // Solid and about as wide as it is tall.
    return pixels.length > radius && w / h > 0.6 && w / h < 1.7 && pixels.length / (w * h) > 0.7;
  });

  let best: Point | null = null;
  for (const pixels of squares) {
    let x = 0;
    let y = 0;
    for (const p of pixels) {
      x += p % width;
      y += Math.floor(p / width);
    }
    const centre: Point = [left + x / pixels.length, top + y / pixels.length];
    const distance = (point: Point) => Math.hypot(point[0] - tapX, point[1] - tapY);
    if (!best || distance(centre) < distance(best)) best = centre;
  }
  return best;
}

/** Puts four points, tapped in any order, into the order of CORNERS. */
export function orderCorners(points: Point[]): Point[] {
  const by = (score: (p: Point) => number) => [...points].sort((a, b) => score(a) - score(b));
  const sum = by(([x, y]) => x + y);
  const difference = by(([x, y]) => x - y);
  return [sum[0], difference[3], sum[3], difference[0]];
}

/** The page as if scanned flat, given where its squares are in the photo. */
export function flatten(photo: Gray, corners: Point[]): Gray {
  const [a, b, c, d, e, f, g, h] = homography(CORNERS, corners);
  const data = new Uint8Array(SHEET.width * SHEET.height).fill(255);

  for (let v = 0; v < SHEET.height; v++) {
    for (let u = 0; u < SHEET.width; u++) {
      const scale = g * u + h * v + 1;
      const x = (a * u + b * v + c) / scale;
      const y = (d * u + e * v + f) / scale;
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      if (x0 < 0 || y0 < 0 || x0 >= photo.width - 1 || y0 >= photo.height - 1) continue;

      const i = y0 * photo.width + x0;
      const fx = x - x0;
      const fy = y - y0;
      const above = photo.data[i] * (1 - fx) + photo.data[i + 1] * fx;
      const below = photo.data[i + photo.width] * (1 - fx) + photo.data[i + photo.width + 1] * fx;
      data[v * SHEET.width + u] = above * (1 - fy) + below * fy;
    }
  }
  return { data, width: SHEET.width, height: SHEET.height };
}

/** The mapping from four points to four others, as the eight homography terms. */
export function homography(from: readonly Point[], to: readonly Point[]): number[] {
  const rows = from.flatMap(([u, v], i) => {
    const [x, y] = to[i];
    return [
      [u, v, 1, 0, 0, 0, -u * x, -v * x, x],
      [0, 0, 0, u, v, 1, -u * y, -v * y, y],
    ];
  });

  // Gaussian elimination with partial pivoting.
  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let row = col + 1; row < 8; row++) {
      if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
    }
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    if (Math.abs(rows[col][col]) < 1e-9) throw new Error("Those four points do not make a page.");
    for (let row = 0; row < 8; row++) {
      if (row === col) continue;
      const factor = rows[row][col] / rows[col][col];
      for (let k = col; k < 9; k++) rows[row][k] -= factor * rows[col][k];
    }
  }
  return rows.map((row, i) => row[8] / row[i]);
}

export function readLetters(page: Gray): SheetLetters {
  const letters: SheetLetters = {};
  CHARS.forEach((char, i) => {
    const glyph = readBox(page, cellOrigin(i));
    if (glyph) letters[char] = glyph;
  });
  return letters;
}

function readBox(page: Gray, [cellX, cellY]: [number, number]): Glyph | null {
  const width = INNER.right - INNER.left;
  const height = INNER.bottom - INNER.top;
  const box = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      box[y * width + x] = page.data[(cellY + INNER.top + y) * page.width + cellX + INNER.left + x];
    }
  }

  // Ink is judged against this box's own paper, so uneven light does not matter.
  const paper = percentile(box, 0.8);
  if (paper < 80) return null;
  const clear = paper * 0.78;
  const solid = paper * 0.55;
  const alpha = box.map((value) => Math.round(Math.min(1, Math.max(0, (clear - value) / (clear - solid))) * 255));

  const ink = components(alpha.map((value) => (value > 100 ? 1 : 0)), width, height).filter((pixels) => {
    const area = bounds(pixels, width);
    const w = area.right - area.left + 1;
    const h = area.bottom - area.top + 1;
    // Dust, or a piece of the printed border caught by a crooked photo.
    const border = (w > width * 0.9 && h < 6) || (h > height * 0.9 && w < 6);
    return pixels.length >= 8 && !border;
  });
  if (ink.reduce((sum, pixels) => sum + pixels.length, 0) < 14) return null;

  const area = bounds(ink.flat(), width);
  // One pixel of margin keeps the soft edges.
  const left = Math.max(0, area.left - 1);
  const top = Math.max(0, area.top - 1);
  const glyphWidth = Math.min(width - 1, area.right + 1) - left + 1;
  const glyphHeight = Math.min(height - 1, area.bottom + 1) - top + 1;

  const keep = new Set<number>();
  for (const p of ink.flat()) {
    for (const dy of [-width, 0, width]) for (const dx of [-1, 0, 1]) keep.add(p + dy + dx);
  }

  const cropped = new Uint8Array(glyphWidth * glyphHeight);
  for (let y = 0; y < glyphHeight; y++) {
    for (let x = 0; x < glyphWidth; x++) {
      const p = (top + y) * width + left + x;
      if (keep.has(p)) cropped[y * glyphWidth + x] = alpha[p];
    }
  }
  return { width: glyphWidth, height: glyphHeight, top: INNER.top + top - BASELINE, alpha: cropped };
}

function percentile(values: Uint8Array, share: number): number {
  const counts = new Array<number>(256).fill(0);
  for (const value of values) counts[value]++;
  let seen = 0;
  return counts.findIndex((count) => (seen += count) >= values.length * share);
}

// Groups of touching pixels, each as a list of indexes.
function components(mask: Uint8Array, width: number, height: number): number[][] {
  const seen = new Uint8Array(mask.length);
  const groups: number[][] = [];

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const pixels = [start];
    seen[start] = 1;
    for (let i = 0; i < pixels.length; i++) {
      const x = pixels[i] % width;
      const y = Math.floor(pixels[i] / width);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const next = ny * width + nx;
          if (mask[next] && !seen[next]) {
            seen[next] = 1;
            pixels.push(next);
          }
        }
      }
    }
    groups.push(pixels);
  }
  return groups;
}

function bounds(pixels: number[], width: number) {
  let left = width;
  let right = 0;
  let top = Infinity;
  let bottom = 0;
  for (const p of pixels) {
    const x = p % width;
    const y = Math.floor(p / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { left, right, top, bottom };
}
