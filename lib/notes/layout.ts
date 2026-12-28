import { INK_NAMES, type InkName } from "@/lib/exportFormat";
import type { Block, InlineSpan, MorphlyDocument } from "@/lib/parser/schema";

// Page sizes in pixels at 150 dpi, with their size in PDF points.
export const PAGE_SIZES = {
  a4: { width: 1240, height: 1754, points: [595, 842] },
  letter: { width: 1275, height: 1650, points: [612, 792] },
} as const;

/** A page in drawing units. Larger writing is laid out on a smaller page and scaled up. */
export type PageSize = { width: number; height: number };

/** Distance between ruled lines. Text always sits on one. */
export const LINE = 56;
export const MARGIN = { top: 168, bottom: 112, left: 160, right: 90 };

export type TextStyle = { size: number; bold?: boolean; italic?: boolean };
type Pen = { strike?: boolean; underline?: boolean; highlight?: boolean; ink?: InkName };
export type Segment = TextStyle & Pen & { text: string; x: number; width: number };
export type Mark =
  | { kind: "text"; y: number; segments: Segment[] }
  | { kind: "stroke"; from: [number, number]; to: [number, number]; accent?: boolean };
export type Page = Mark[];
export type Measure = (text: string, style: TextStyle) => number;

const BASE = 34;
const BASELINE_LIFT = 12;
const INDENT = 48;
const BIG = 1.25;

type Token = TextStyle & Pen & { text: string };

type ParagraphOptions = {
  style?: TextStyle;
  indent?: number;
  marker?: string;
  center?: boolean;
};

export function layoutNotes(doc: MorphlyDocument, size: PageSize, measure: Measure): Page[] {
  const writer = new Writer(size, measure);

  if (doc.title) {
    writer.paragraph([{ text: doc.title, marks: [] }], { style: { size: 48, bold: true }, center: true });
    writer.underlineLast();
    writer.gap();
  }

  for (const block of doc.blocks) writer.block(block);

  return writer.pages;
}

class Writer {
  pages: Page[] = [[]];
  private row = 0;
  private readonly rows: number;
  private readonly width: number;
  private last: { y: number; x: number; width: number } | null = null;

  constructor(
    private readonly size: PageSize,
    private readonly measure: Measure,
  ) {
    this.rows = Math.floor((size.height - MARGIN.top - MARGIN.bottom) / LINE) + 1;
    this.width = size.width - MARGIN.left - MARGIN.right;
  }

  private get page() {
    return this.pages[this.pages.length - 1];
  }

  private reserve(count: number): number {
    if (this.row > 0 && this.row + count > this.rows) {
      this.pages.push([]);
      this.row = 0;
    }
    const start = this.row;
    this.row += count;
    return start;
  }

  private baseline(row: number) {
    return MARGIN.top + row * LINE - BASELINE_LIFT;
  }

  gap() {
    if (this.row > 0) this.row += 1;
  }

  underlineLast() {
    if (!this.last) return;
    const y = this.last.y + 10;
    this.page.push({ kind: "stroke", from: [this.last.x, y], to: [this.last.x + this.last.width, y], accent: true });
  }

  paragraph(spans: InlineSpan[], options: ParagraphOptions = {}) {
    const style = options.style ?? { size: BASE };
    const indent = options.indent ?? 0;
    const maxWidth = this.width - indent;

    this.wrap(spans, style, maxWidth).forEach((tokens, i) => {
      const y = this.baseline(this.reserve(1));
      const segments = merge(tokens).map((token) => ({ ...token, x: 0, width: this.measure(token.text, token) }));
      const total = segments.reduce((sum, segment) => sum + segment.width, 0);
      const start = MARGIN.left + indent + (options.center ? (maxWidth - total) / 2 : 0);

      let x = start;
      for (const segment of segments) {
        segment.x = x;
        x += segment.width;
      }

      if (i === 0 && options.marker) {
        const width = this.measure(options.marker, style);
        const marker = { ...style, text: options.marker, x: MARGIN.left + indent - width - 12, width };
        this.page.push({ kind: "text", y, segments: [marker] });
      }

      this.page.push({ kind: "text", y, segments });
      this.last = { y, x: start, width: total };
    });
  }

  private wrap(spans: InlineSpan[], style: TextStyle, maxWidth: number): Token[][] {
    const lines: Token[][] = [[]];
    let used = 0;
    const newLine = () => {
      lines.push([]);
      used = 0;
    };
    const add = (token: Token) => {
      const width = this.measure(token.text, token);
      const blank = !token.text.trim();
      if (used + width > maxWidth && used > 0 && !blank) newLine();
      if (blank && used === 0) return;

      if (width > maxWidth && token.text.length > 1) {
        for (const char of token.text) add({ ...token, text: char });
        return;
      }
      lines[lines.length - 1].push(token);
      used += width;
    };

    for (const span of spans) {
      span.text.split("\n").forEach((part, i) => {
        if (i > 0) newLine();
        for (const text of part.match(/\s+|\S+/g) ?? []) {
          add({
            text,
            size: span.marks.includes("big") ? Math.round(style.size * BIG) : style.size,
            bold: style.bold || span.marks.includes("bold"),
            italic: style.italic || span.marks.includes("italic"),
            strike: span.marks.includes("strike"),
            underline: Boolean(span.href) || span.marks.includes("underline"),
            highlight: span.marks.includes("highlight"),
            ink: INK_NAMES.find((ink) => span.marks.includes(ink)),
          });
        }
      });
    }

    return lines.filter((line) => line.length > 0);
  }

  block(block: Block) {
    switch (block.type) {
      case "heading": {
        this.gap();
        const large = block.level <= 2;
        this.paragraph(block.spans, { style: { size: large ? 42 : 36, bold: true } });
        if (large) this.underlineLast();
        return;
      }

      case "paragraph":
        this.paragraph(block.spans);
        this.gap();
        return;

      case "list":
        for (const item of block.items) {
          this.paragraph(item.spans, {
            indent: INDENT * (item.level + 1),
            marker: item.number === undefined ? (item.level % 2 ? "–" : "•") : `${item.number}.`,
          });
        }
        this.gap();
        return;

      case "quote": {
        const startPage = this.pages.length;
        const startRow = this.row;
        this.paragraph(block.spans, { indent: INDENT, style: { size: BASE, italic: true } });
        const top = this.pages.length === startPage ? this.baseline(startRow) : this.baseline(0);
        const x = MARGIN.left + 16;
        this.page.push({ kind: "stroke", from: [x, top - 30], to: [x, this.baseline(this.row - 1) + 8], accent: true });
        this.gap();
        return;
      }

      case "code":
        for (const line of block.text.split("\n")) {
          if (line.trim()) this.paragraph([{ text: line, marks: [] }], { indent: INDENT, style: { size: 30 } });
          else this.gap();
        }
        this.gap();
        return;

      case "table":
        this.table(block.headers, block.rows);
        this.gap();
        return;

      case "divider":
        this.gap();
        {
          const y = this.baseline(this.reserve(1)) - 10;
          this.page.push({
            kind: "stroke",
            from: [MARGIN.left + this.width * 0.3, y],
            to: [MARGIN.left + this.width * 0.7, y],
          });
        }
        this.gap();
        return;

      case "image":
        this.paragraph([{ text: `[picture: ${block.alt || block.url}]`, marks: [] }], {
          style: { size: BASE, italic: true },
        });
        this.gap();
    }
  }

  private table(headers: string[], rows: string[][]) {
    if (headers.length === 0) return;
    const column = this.width / headers.length;
    const size = headers.length > 4 ? 26 : 30;
    const pad = 12;

    [headers, ...rows].forEach((cells, rowIndex) => {
      const style = { size, bold: rowIndex === 0 };
      const wrapped = headers.map((_, i) => this.wrap([{ text: cells[i] ?? "", marks: [] }], style, column - pad * 2));
      const height = Math.min(this.rows, Math.max(1, ...wrapped.map((lines) => lines.length)));
      const pageCount = this.pages.length;
      const start = this.reserve(height);
      const top = this.baseline(start) + BASELINE_LIFT - LINE;
      const bottom = top + height * LINE;

      wrapped.forEach((lines, i) => {
        lines.slice(0, height).forEach((tokens, line) => {
          let x = MARGIN.left + i * column + pad;
          const segments = merge(tokens).map((token) => {
            const segment = { ...token, x, width: this.measure(token.text, token) };
            x += segment.width;
            return segment;
          });
          this.page.push({ kind: "text", y: this.baseline(start + line), segments });
        });
      });

      const right = MARGIN.left + this.width;
      if (rowIndex === 0 || this.pages.length !== pageCount) {
        this.page.push({ kind: "stroke", from: [MARGIN.left, top], to: [right, top] });
      }
      this.page.push({ kind: "stroke", from: [MARGIN.left, bottom], to: [right, bottom] });
      for (let i = 0; i <= headers.length; i++) {
        const x = MARGIN.left + i * column;
        this.page.push({ kind: "stroke", from: [x, top], to: [x, bottom] });
      }
    });
  }
}

// Neighbouring words in the same style are drawn and measured as one run.
function merge(tokens: Token[]): Token[] {
  const merged: Token[] = [];
  for (const token of tokens) {
    const last = merged[merged.length - 1];
    if (last && STYLE_KEYS.every((key) => last[key] === token[key])) {
      last.text += token.text;
    } else {
      merged.push({ ...token });
    }
  }
  return merged;
}

const STYLE_KEYS = ["size", "bold", "italic", "strike", "underline", "highlight", "ink"] as const;
