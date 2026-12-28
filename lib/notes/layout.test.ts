import { describe, expect, it } from "vitest";
import { markdownToSchema } from "@/lib/parser/markdownToSchema";
import { layoutNotes, LINE, MARGIN, PAGE_SIZES, type Page } from "./layout";
import { buildPdf } from "./pdf";

// Every character is half as wide as the text is tall, near enough to a real hand.
const measure = (text: string, style: { size: number }) => text.length * style.size * 0.5;
const layout = (markdown: string) => layoutNotes(markdownToSchema(markdown), PAGE_SIZES.a4, measure);
const texts = (page: Page) => page.flatMap((mark) => (mark.kind === "text" ? [mark] : []));

describe("layoutNotes", () => {
  it("wraps long text inside the margins, one ruled line at a time", () => {
    const [page] = layout("word ".repeat(100));
    const lines = texts(page);

    expect(lines.length).toBeGreaterThan(1);
    expect(lines[1].y - lines[0].y).toBe(LINE);
    for (const segment of lines.flatMap((line) => line.segments)) {
      expect(segment.x + segment.width).toBeLessThanOrEqual(PAGE_SIZES.a4.width - MARGIN.right + LINE);
    }
  });

  it("continues onto further pages without running off the bottom", () => {
    const pages = layout(Array.from({ length: 80 }, (_, i) => `- point ${i}`).join("\n"));

    expect(pages.length).toBeGreaterThan(1);
    for (const line of pages.flatMap(texts)) {
      expect(line.y).toBeLessThanOrEqual(PAGE_SIZES.a4.height - MARGIN.bottom);
    }
  });

  it("keeps the ink, highlight and size chosen for single words", () => {
    const [page] = layout("plain {red}{highlight}loud{/highlight}{/red} {big}large{/big}");
    const [line] = texts(page);
    const segment = (text: string) => line.segments.find((s) => s.text === text);

    expect(segment("loud")).toMatchObject({ ink: "red", highlight: true });
    expect(segment("large")!.size).toBeGreaterThan(segment("loud")!.size);
    expect(segment("plain ")?.ink).toBeUndefined();
  });
});

describe("buildPdf", () => {
  it("points every cross reference at its object", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const file = buildPdf([{ jpeg, width: 1, height: 1 }, { jpeg, width: 1, height: 1 }], [595, 842]);
    const text = Array.from(file, (byte) => String.fromCharCode(byte)).join("");
    const offsets = [...text.matchAll(/(\d{10}) 00000 n/g)].map((match) => Number(match[1]));

    expect(offsets).toHaveLength(8);
    offsets.forEach((offset, i) => expect(text.slice(offset)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
    expect(text.slice(Number(/startxref\n(\d+)/.exec(text)![1]))).toMatch(/^xref/);
  });
});
