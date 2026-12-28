import type { InkName, NotesOptions } from "@/lib/exportFormat";
import { LINE, MARGIN, type Page, type PageSize } from "./layout";
import type { Pen } from "./pen";

export const INKS: Record<InkName, string> = {
  blue: "#1f3a8a",
  black: "#1d1c1a",
  red: "#b3261e",
  green: "#1e6b3a",
  purple: "#5b3a8e",
};

export const PAPER_COLORS: Record<NotesOptions["paper"], string> = {
  white: "#ffffff",
  cream: "#fdfaf0",
  yellow: "#fbf1a9",
};

const RULE = "#bcccdf";
const GRID = "#d9e1ea";
const MARGIN_RULE = "#e2a3a3";
const ACCENT = "#b23b2f";
const HIGHLIGHT = "rgba(255, 214, 10, 0.45)";
const HIGHLIGHT_ON_YELLOW = "rgba(255, 140, 0, 0.35)";

export type DrawOptions = {
  size: PageSize;
  ruling: NotesOptions["ruling"];
  paper: NotesOptions["paper"];
  ink: InkName;
  pen: Pen;
};

export function drawPage(ctx: CanvasRenderingContext2D, page: Page, options: DrawOptions, seed: number) {
  const random = seededRandom(seed);
  const wobble = (amount: number) => (random() - 0.5) * 2 * amount;

  drawPaper(ctx, options);

  for (const mark of page) {
    if (mark.kind === "stroke") {
      const [x1, y1] = mark.from;
      const [x2, y2] = mark.to;
      ctx.strokeStyle = mark.accent ? ACCENT : INKS[options.ink];
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1 + wobble(2), y1 + wobble(2));
      ctx.quadraticCurveTo((x1 + x2) / 2 + wobble(3), (y1 + y2) / 2 + wobble(3), x2 + wobble(2), y2 + wobble(2));
      ctx.stroke();
      continue;
    }

    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";

    // No hand keeps a line quite level, or starts each at the same spot.
    const shift = wobble(4);
    const slope = wobble(0.0035);
    const start = mark.segments[0]?.x ?? 0;

    for (const segment of mark.segments) {
      const left = segment.x + shift;
      const baseline = mark.y + slope * (segment.x - start);
      const ink = INKS[segment.ink ?? options.ink];

      if (segment.highlight) {
        ctx.fillStyle = options.paper === "yellow" ? HIGHLIGHT_ON_YELLOW : HIGHLIGHT;
        ctx.fillRect(
          left - 4 + wobble(2),
          baseline - segment.size * 0.75 + wobble(2),
          segment.width + 8 + wobble(3),
          segment.size + wobble(3),
        );
      }

      let x = left;
      for (const word of segment.text.split(/(?<=\s)/)) {
        ctx.save();
        ctx.translate(x, baseline + slope * (x - left) + wobble(1.8));
        ctx.rotate(wobble(0.012));
        ctx.globalAlpha = 0.86 + random() * 0.14;
        options.pen.write(ctx, word, segment, ink, random);
        ctx.restore();
        x += options.pen.measure(ctx, word, segment);
      }

      if (segment.strike || segment.underline) {
        const y = segment.strike ? baseline - segment.size * 0.28 : baseline + 7;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(left, y + wobble(1.5));
        ctx.lineTo(left + segment.width, y + slope * segment.width + wobble(1.5));
        ctx.stroke();
      }
    }
  }
}

function drawPaper(ctx: CanvasRenderingContext2D, { size, ruling, paper }: DrawOptions) {
  ctx.fillStyle = PAPER_COLORS[paper];
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.lineWidth = 1.5;

  const line = (x1: number, y1: number, x2: number, y2: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const cell = LINE / 2;

  if (ruling === "ruled") {
    for (let y = MARGIN.top; y <= size.height - MARGIN.bottom; y += LINE) line(0, y, size.width, y, RULE);
    line(MARGIN.left - 36, 0, MARGIN.left - 36, size.height, MARGIN_RULE);
  }

  if (ruling === "grid") {
    for (let y = MARGIN.top % cell; y < size.height; y += cell) line(0, y, size.width, y, GRID);
    for (let x = MARGIN.left % cell; x < size.width; x += cell) line(x, 0, x, size.height, GRID);
  }

  if (ruling === "dotted") {
    ctx.fillStyle = RULE;
    for (let y = MARGIN.top % cell; y < size.height; y += cell) {
      for (let x = MARGIN.left % cell; x < size.width; x += cell) ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }
}

// Mulberry32: the same page always wobbles the same way.
export function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
