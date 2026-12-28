import JSZip from "jszip";
import PptxGenJS from "pptxgenjs";
import type { Block, InlineSpan, MorphlyDocument } from "@/lib/parser/schema";
import { plainText } from "@/lib/parser/schema";
import type { PptxOptions } from "@/lib/exportFormat";
import { DEFAULT_EXPORT_OPTIONS } from "@/lib/exportFormat";

// Layout constants anchored near the top of the slide, valid regardless of
// slide height, since both supported layouts share the same 10in width.
const MARGIN_X = 0.5;
const CONTENT_W = 9;
const TITLE_Y = 0.35;
const TITLE_H = 0.7;
const RULE_Y = 1.12;
const CONTENT_Y = 1.3;
const BOTTOM_MARGIN = 0.4;
const GAP = 0.12;
const TITLE_SLIDE_BOX_H = 1.4;
const PX_PER_INCH = 96; // image-size reports pixels; pptxgenjs positions in inches

const ACCENT = "C8410C"; // PowerPoint orange, used only as a title underline
const INK = "141414";
const INK_SOFT = "55534D";
const HEADER_FILL = "EDE9E2";
const CODE_FILL = "F3F3F1";

const SLIDE_LAYOUTS = {
  "16:9": { name: "LAYOUT_16x9", height: 5.625 },
  "4:3": { name: "LAYOUT_4x3", height: 7.5 },
} as const;

export async function generatePptx(
  doc: MorphlyDocument,
  options: PptxOptions = DEFAULT_EXPORT_OPTIONS.pptx,
): Promise<Buffer> {
  const layout = SLIDE_LAYOUTS[options.slideSize];
  const contentBottom = layout.height - BOTTOM_MARGIN;

  const pptx = new PptxGenJS();
  pptx.author = "Morphly";
  pptx.title = doc.title || "Morphly Export";
  pptx.layout = layout.name;

  const builder = new SlideBuilder(pptx, contentBottom);

  if (doc.title && options.titleSlide) {
    builder.addTitleSlide(doc.title, layout.height);
  }

  let lastHeading = doc.title ?? "";
  let tableCount = 0;
  let imageCount = 0;

  for (const block of doc.blocks) {
    if (block.type === "heading" && block.level <= 2) {
      lastHeading = plainText(block.spans);
      builder.startContentSlide(lastHeading);
      continue;
    }

    if (block.type === "table") {
      tableCount += 1;
      builder.addTableSlide(lastHeading || `Table ${tableCount}`, block.headers, block.rows);
      continue;
    }

    if (block.type === "image") {
      imageCount += 1;
      builder.addImageSlide(lastHeading || `Image ${imageCount}`, block);
      continue;
    }

    if (block.type === "divider") {
      builder.breakSlide();
      continue;
    }

    builder.addBlock(block, lastHeading);
  }

  builder.flushHeading();

  const result = await pptx.write({ outputType: "nodebuffer" });
  return removeRepeatedProperties(result as Buffer);
}

// pptxgenjs repeats the paragraph properties before every styled run, which the
// file format forbids and PowerPoint may refuse to open.
async function removeRepeatedProperties(file: Buffer): Promise<Buffer> {
  const zip = await JSZip.loadAsync(file);
  for (const name of Object.keys(zip.files)) {
    if (!/^ppt\/slides\/slide\d+\.xml$/.test(name)) continue;
    const xml = await zip.file(name)!.async("string");
    zip.file(name, xml.replace(/<\/a:r><a:pPr\b[^>]*?(?:\/>|>.*?<\/a:pPr>)/g, "</a:r>"));
  }
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

// `first` carries paragraph settings such as the bullet.
type Paragraph = { spans: InlineSpan[]; first?: PptxGenJS.TextPropsOptions };

class SlideBuilder {
  private pptx: PptxGenJS;
  private contentBottom: number;
  private slide: PptxGenJS.Slide | null = null;
  private y: number;
  private pendingBreak = false;
  private pendingHeading = "";

  constructor(pptx: PptxGenJS, contentBottom: number) {
    this.pptx = pptx;
    this.contentBottom = contentBottom;
    this.y = CONTENT_Y;
  }

  addTitleSlide(title: string, slideHeight: number) {
    const slide = this.pptx.addSlide();
    slide.addText(title, {
      x: MARGIN_X,
      y: slideHeight / 2 - TITLE_SLIDE_BOX_H / 2,
      w: CONTENT_W,
      h: TITLE_SLIDE_BOX_H,
      align: "center",
      valign: "middle",
      fontSize: 36,
      bold: true,
      color: INK,
    });
  }

  /**
   * A new heading always starts a fresh slide, created lazily: a heading that
   * leads straight into a table or image becomes that slide's title instead.
   */
  startContentSlide(heading: string) {
    this.flushHeading();
    this.pendingHeading = heading;
    this.slide = null;
    this.pendingBreak = false;
    this.y = CONTENT_Y;
  }

  /** A heading nothing followed still gets its slide. */
  flushHeading() {
    if (this.pendingHeading) this.addSlide(this.pendingHeading);
    this.pendingHeading = "";
  }

  addTableSlide(title: string, headers: string[], rows: string[][]) {
    this.pendingHeading = "";
    const slide = this.addSlide(title);

    const headerRow: PptxGenJS.TableRow = headers.map((text) => ({
      text,
      options: { bold: true, fill: { color: HEADER_FILL }, color: INK, fontSize: 12 },
    }));
    const bodyRows: PptxGenJS.TableRow[] = rows.map((row) =>
      row.map((text) => ({ text, options: { fontSize: 11, color: INK } })),
    );

    slide.addTable([headerRow, ...bodyRows], {
      x: MARGIN_X,
      y: CONTENT_Y,
      w: CONTENT_W,
      h: this.contentBottom - CONTENT_Y,
      autoPage: true,
      autoPageCharWeight: 0.2,
      border: { type: "solid", color: "D8D5CC", pt: 0.75 },
    });

    // The next non-heading block should not append to a table slide.
    this.slide = null;
    this.pendingBreak = false;
  }

  addImageSlide(title: string, block: Extract<Block, { type: "image" }>) {
    this.pendingHeading = "";
    const slide = this.addSlide(title);

    const availW = CONTENT_W;
    const availH = this.contentBottom - CONTENT_Y;

    if (!block.resolved) {
      slide.addText(`[Image unavailable: ${block.alt || block.url}]`, {
        x: MARGIN_X,
        y: CONTENT_Y,
        w: availW,
        h: availH,
        align: "center",
        valign: "middle",
        italic: true,
        color: INK_SOFT,
        fontSize: 14,
      });
    } else {
      const { data, format, width, height } = block.resolved;
      // pptxgenjs's w/h are in inches, but width/height here are pixels
      // (from image-size), so convert at 96dpi before fitting, otherwise a
      // small source image (e.g. a 72px icon) gets scaled up to fill the
      // whole content box and comes out blurry.
      const nativeW = width / PX_PER_INCH;
      const nativeH = height / PX_PER_INCH;
      const scale = Math.min(1, availW / nativeW, availH / nativeH);
      const w = nativeW * scale;
      const h = nativeH * scale;
      const mime = format === "jpg" ? "jpeg" : format;

      slide.addImage({
        data: `data:image/${mime};base64,${data.toString("base64")}`,
        x: MARGIN_X + (availW - w) / 2,
        y: CONTENT_Y + (availH - h) / 2,
        w,
        h,
        altText: block.alt || undefined,
      });
    }

    // The next non-heading block should not append to an image slide.
    this.slide = null;
    this.pendingBreak = false;
  }

  breakSlide() {
    this.pendingBreak = true;
  }

  addBlock(block: Block, headingContext: string) {
    this.pendingHeading = "";

    switch (block.type) {
      case "heading":
        // level 3/4: rendered inline as a sub-heading rather than a new slide
        this.ensureRoom(0.4, headingContext);
        this.slide!.addText(plainText(block.spans), {
          x: MARGIN_X,
          y: this.y,
          w: CONTENT_W,
          h: 0.35,
          fontSize: 16,
          bold: true,
          color: INK,
        });
        this.y += 0.4 + GAP;
        return;

      case "paragraph":
        this.flow([{ spans: block.spans }], { fontSize: 14 }, headingContext);
        return;

      case "quote":
        this.flow([{ spans: block.spans }], { fontSize: 14, italic: true, color: INK_SOFT }, headingContext, 0.2);
        return;

      case "list":
        this.flow(
          block.items.map((item) => ({
            spans: item.spans,
            first: {
              bullet: item.number === undefined ? true : { type: "number" as const, numberStartAt: item.number },
              indentLevel: item.level || undefined,
            },
          })),
          { fontSize: 14 },
          headingContext,
        );
        return;

      case "code":
        this.flow(
          block.text.split("\n").map((text) => ({ spans: [{ text, marks: [] }] })),
          { fontSize: 11, fontFace: "Consolas", fill: { color: CODE_FILL } },
          headingContext,
        );
    }
  }

  /** Fills slides paragraph by paragraph, so long content continues instead of running off the page. */
  private flow(
    paragraphs: Paragraph[],
    style: PptxGenJS.TextPropsOptions & { fontSize: number },
    headingContext: string,
    inset = 0,
  ) {
    const width = CONTENT_W - inset;
    const rowHeight = (style.fontSize / 72) * 1.7;
    const charsPerRow = Math.floor((width * 72) / (style.fontSize * 0.53));
    const rowsPerSlide = Math.floor((this.contentBottom - CONTENT_Y) / rowHeight);
    const rows = (p: Paragraph) => Math.max(1, Math.ceil(plainText(p.spans).length / charsPerRow));
    const pieces = paragraphs.flatMap((p) => splitParagraph(p, charsPerRow * rowsPerSlide));

    let index = 0;
    while (index < pieces.length) {
      let used = rows(pieces[index]);
      this.ensureRoom(used * rowHeight, headingContext);

      let end = index + 1;
      while (end < pieces.length && this.y + (used + rows(pieces[end])) * rowHeight <= this.contentBottom) {
        used += rows(pieces[end]);
        end += 1;
      }

      const height = Math.max(0.3, used * rowHeight);
      this.slide!.addText(toRuns(pieces.slice(index, end)), {
        ...style,
        x: MARGIN_X + inset,
        y: this.y,
        w: width,
        h: height,
        color: style.color ?? INK,
        valign: "top",
      });
      this.y += height + GAP;
      index = end;
    }
  }

  private addSlide(title: string) {
    const slide = this.pptx.addSlide();
    if (!title) return slide;

    slide.addText(title, {
      x: MARGIN_X,
      y: TITLE_Y,
      w: CONTENT_W,
      h: TITLE_H,
      fontSize: title.length > 55 ? 20 : 26,
      bold: true,
      color: INK,
    });
    slide.addShape(this.pptx.ShapeType.rect, {
      x: MARGIN_X,
      y: RULE_Y,
      w: CONTENT_W,
      h: 0.03,
      fill: { color: ACCENT },
      line: { color: ACCENT },
    });
    return slide;
  }

  private ensureRoom(height: number, headingContext: string) {
    const isOverflow = Boolean(this.slide) && !this.pendingBreak && this.y + height > this.contentBottom;
    const needsNewSlide = !this.slide || this.pendingBreak || isOverflow;
    if (!needsNewSlide) return;

    const title = isOverflow && headingContext ? `${headingContext} (cont.)` : headingContext;

    this.slide = this.addSlide(title);
    this.pendingBreak = false;
    this.y = CONTENT_Y;
  }
}

// One paragraph per line, with anything longer than a slide broken at spaces.
function splitParagraph({ spans, first }: Paragraph, maxLength: number): Paragraph[] {
  const lines: InlineSpan[][] = [[]];
  let length = 0;

  for (const span of spans) {
    span.text.split("\n").forEach((part, i) => {
      if (i > 0) {
        lines.push([]);
        length = 0;
      }
      for (const word of part.split(/(?<=[\s。、，])/)) {
        if (length > 0 && length + word.length > maxLength) {
          lines.push([]);
          length = 0;
        }
        lines[lines.length - 1].push({ ...span, text: word });
        length += word.length;
      }
    });
  }

  return lines.map((line, i) => ({ spans: mergeSpans(line), first: i === 0 ? first : undefined }));
}

function mergeSpans(spans: InlineSpan[]): InlineSpan[] {
  const merged: InlineSpan[] = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && last.marks === span.marks && last.href === span.href) last.text += span.text;
    else merged.push({ ...span });
  }
  return merged;
}

function toRuns(paragraphs: Paragraph[]): PptxGenJS.TextProps[] {
  return paragraphs.flatMap(({ spans, first }, i) => {
    // A blank line still needs a run, or it disappears.
    const runs = spans.some((span) => span.text) ? spans.filter((span) => span.text) : [{ text: " ", marks: [] }];
    return runs.map((span: InlineSpan, j) => ({
      text: span.text,
      options: {
        // Paragraph settings belong to the first run only, or PowerPoint rejects the file.
        ...(j === 0 ? first : undefined),
        bold: span.marks.includes("bold") || undefined,
        italic: span.marks.includes("italic") || undefined,
        strike: span.marks.includes("strike") ? ("sngStrike" as const) : undefined,
        fontFace: span.marks.includes("code") ? "Consolas" : undefined,
        hyperlink: span.href && /^(https?:|mailto:)/i.test(span.href) ? { url: span.href } : undefined,
        breakLine: j === runs.length - 1 && i < paragraphs.length - 1,
      },
    }));
  });
}
