import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  type ParagraphChild,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertInchesToTwip,
  convertMillimetersToTwip,
} from "docx";
import type { Block, InlineSpan, MorphlyDocument } from "@/lib/parser/schema";
import type { DocxOptions } from "@/lib/exportFormat";
import { DEFAULT_EXPORT_OPTIONS } from "@/lib/exportFormat";

const BULLET_LIST = "morphly-bullet";
const ORDERED_LIST = "morphly-ordered";
const CODE_FONT = "Consolas";
const CODE_SHADING = "F3F3F3";
const QUOTE_BORDER_COLOR = "BFBFBF";
const SOFT_TEXT_COLOR = "808080";
const MAX_IMAGE_WIDTH_PX = 600; // fits within Letter/A4 content width with margin to spare

const HEADING_MAP = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
} as const;

const PAGE_SIZES = {
  letter: { width: convertInchesToTwip(8.5), height: convertInchesToTwip(11) },
  a4: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
};

export async function generateDocx(
  doc: MorphlyDocument,
  options: DocxOptions = DEFAULT_EXPORT_OPTIONS.docx,
): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];

  if (doc.title) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        children: [new TextRun(doc.title)],
      }),
    );
    if (options.titlePage) {
      children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
    }
  }

  const numbering = orderedNumbering();
  for (const block of doc.blocks) {
    children.push(...blockToDocx(block, numbering.referenceFor));
  }

  const document = new Document({
    title: doc.title,
    creator: "Morphly",
    numbering: {
      config: [
        { reference: BULLET_LIST, levels: listLevels((level) => ({ format: LevelFormat.BULLET, text: level % 2 ? "◦" : "•" })) },
        ...numbering.configs(),
      ],
    },
    sections: [{ properties: { page: { size: PAGE_SIZES[options.pageSize] } }, children }],
  });

  return Packer.toBuffer(document);
}

const ORDERED_FORMATS = [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN];
const MAX_LIST_LEVEL = 8;

type ReferenceFor = (level: number, number: number) => string;

function listLevels(marker: (level: number) => { format: (typeof LevelFormat)[keyof typeof LevelFormat]; text: string; start?: number }) {
  return Array.from({ length: MAX_LIST_LEVEL + 1 }, (_, level) => ({
    level,
    ...marker(level),
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }));
}

/** One Word numbering per sublist, so each starts where its source did. */
function orderedNumbering() {
  const starts: number[] = [];
  const open: { reference: string; next: number }[] = [];

  return {
    referenceFor(level: number, number: number): string {
      let list = open[level];
      if (!list || list.next !== number) {
        starts.push(number);
        list = open[level] = { reference: `${ORDERED_LIST}-${starts.length}`, next: number };
      }
      list.next += 1;
      return list.reference;
    },
    configs: () =>
      starts.map((start, i) => ({
        reference: `${ORDERED_LIST}-${i + 1}`,
        levels: listLevels((level) => ({ format: ORDERED_FORMATS[level % 3], text: `%${level + 1}.`, start })),
      })),
  };
}

function blockToDocx(block: Block, referenceFor: ReferenceFor): (Paragraph | Table)[] {
  switch (block.type) {
    case "heading":
      return [
        new Paragraph({
          heading: HEADING_MAP[block.level],
          children: spansToRuns(block.spans),
        }),
      ];

    case "paragraph":
      return [new Paragraph({ children: spansToRuns(block.spans) })];

    case "quote":
      return [
        new Paragraph({
          indent: { left: 720 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 12, color: QUOTE_BORDER_COLOR },
          },
          children: spansToRuns(block.spans, { italics: true }),
        }),
      ];

    case "list":
      return block.items.map((item) => {
        const level = Math.min(item.level, MAX_LIST_LEVEL);
        const reference = item.number === undefined ? BULLET_LIST : referenceFor(level, item.number);
        return new Paragraph({ numbering: { reference, level }, children: spansToRuns(item.spans) });
      });

    case "code":
      return block.text.split("\n").map(
        (line) =>
          new Paragraph({
            shading: { type: ShadingType.CLEAR, fill: CODE_SHADING },
            children: [new TextRun({ text: line || " ", font: CODE_FONT, size: 20 })],
          }),
      );

    case "table":
      return [buildTable(block.headers, block.rows)];

    case "divider":
      return [
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC" } },
          children: [],
        }),
      ];

    case "image": {
      if (!block.resolved) {
        return [
          new Paragraph({
            children: [
              new TextRun({
                text: `[Image unavailable: ${block.alt || block.url}]`,
                italics: true,
                color: SOFT_TEXT_COLOR,
              }),
            ],
          }),
        ];
      }

      const { data, format, width, height } = block.resolved;
      const scale = Math.min(1, MAX_IMAGE_WIDTH_PX / width);
      return [
        new Paragraph({
          children: [
            new ImageRun({
              type: format,
              data,
              transformation: { width: Math.round(width * scale), height: Math.round(height * scale) },
              altText: {
                title: block.alt || "Image",
                description: block.alt || "Image",
                name: "Image",
              },
            }),
          ],
        }),
      ];
    }

    default:
      return [];
  }
}

function buildTable(headers: string[], rows: string[][]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (text) =>
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: "EDEDED" },
          width: { size: 100 / Math.max(headers.length, 1), type: WidthType.PERCENTAGE },
          children: [new Paragraph({ children: [new TextRun({ text, bold: true })] })],
        }),
    ),
  });

  const bodyRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (text) =>
            new TableCell({
              width: { size: 100 / Math.max(headers.length, 1), type: WidthType.PERCENTAGE },
              children: [new Paragraph({ children: [new TextRun(text)] })],
            }),
        ),
      }),
  );

  return new Table({ rows: [headerRow, ...bodyRows], width: { size: 100, type: WidthType.PERCENTAGE } });
}

function spansToRuns(spans: InlineSpan[], extra?: { italics?: boolean }): ParagraphChild[] {
  if (spans.length === 0) return [new TextRun("")];

  return spans.flatMap((span): ParagraphChild[] => {
    // Relative and anchor links have nothing to point at inside a Word file.
    const link = span.href && /^(https?:|mailto:)/i.test(span.href) ? span.href : undefined;
    const code = span.marks.includes("code");
    const runs = span.text.split("\n").map(
      (text, i) =>
        new TextRun({
          text,
          break: i > 0 ? 1 : undefined,
          bold: span.marks.includes("bold"),
          italics: extra?.italics || span.marks.includes("italic"),
          strike: span.marks.includes("strike"),
          font: code ? CODE_FONT : undefined,
          shading: code ? { type: ShadingType.CLEAR, fill: CODE_SHADING } : undefined,
          style: link ? "Hyperlink" : undefined,
        }),
    );
    return link ? [new ExternalHyperlink({ link, children: runs })] : runs;
  });
}
