import { NextRequest, NextResponse } from "next/server";
import { markdownToSchema } from "@/lib/parser/markdownToSchema";
import { generateDocx } from "@/lib/generators/docx/generateDocx";
import { generateXlsx } from "@/lib/generators/xlsx/generateXlsx";
import { generatePptx } from "@/lib/generators/pptx/generatePptx";
import type { DocxOptions, PptxOptions, XlsxOptions } from "@/lib/exportFormat";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { CONVERT_RATE_LIMIT, MAX_TEXT_LENGTH } from "@/lib/limits";
import { resolveDocumentImages } from "@/lib/images/resolveDocumentImages";
import type { MorphlyDocument } from "@/lib/parser/schema";

const CONTENT_TYPES = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;

type SupportedFormat = keyof typeof CONTENT_TYPES;

function isSupportedFormat(value: unknown): value is SupportedFormat {
  return typeof value === "string" && value in CONTENT_TYPES;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseDocxOptions(raw: unknown): DocxOptions {
  const o = isRecord(raw) ? raw : {};
  return {
    pageSize: o.pageSize === "a4" ? "a4" : "letter",
    titlePage: o.titlePage === true,
  };
}

function parseXlsxOptions(raw: unknown): XlsxOptions {
  const o = isRecord(raw) ? raw : {};
  return {
    includeOverview: o.includeOverview !== false,
    freezeHeader: o.freezeHeader !== false,
  };
}

function parsePptxOptions(raw: unknown): PptxOptions {
  const o = isRecord(raw) ? raw : {};
  return {
    slideSize: o.slideSize === "4:3" ? "4:3" : "16:9",
    titleSlide: o.titleSlide !== false,
  };
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(
    `convert:${getClientIp(request)}`,
    CONVERT_RATE_LIMIT.limit,
    CONVERT_RATE_LIMIT.windowMs,
  );
  if (!rateLimit.ok) {
    return NextResponse.json(
      { error: "Too many conversions. Please wait a bit before trying again." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  const body = await request.json().catch(() => null);
  const text = body?.text;
  const format = body?.format;

  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json({ error: "Missing text to convert." }, { status: 400 });
  }

  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `Text is too long (max ${MAX_TEXT_LENGTH.toLocaleString()} characters).` },
      { status: 413 },
    );
  }

  if (!isSupportedFormat(format)) {
    return NextResponse.json(
      { error: `Unsupported format "${format}". Supported: ${Object.keys(CONTENT_TYPES).join(", ")}.` },
      { status: 400 },
    );
  }

  let buffer: Buffer;
  let filename: string;
  try {
    const doc = await resolveDocumentImages(markdownToSchema(text));
    filename = `${slugify(doc.title) || "morphly-export"}.${format}`;
    buffer = await generate(format, doc, body?.options);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not build that file from this text." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": CONTENT_TYPES[format],
      // filename* carries titles in other scripts; the plain one must be ASCII.
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}

function generate(format: SupportedFormat, doc: MorphlyDocument, options: unknown): Promise<Buffer> {
  switch (format) {
    case "docx":
      return generateDocx(doc, parseDocxOptions(options));
    case "xlsx":
      return generateXlsx(doc, parseXlsxOptions(options));
    case "pptx":
      return generatePptx(doc, parsePptxOptions(options));
  }
}

function slugify(title?: string): string {
  if (!title) return "";
  return title
    .toLowerCase()
    // Letters, digits and combining marks in any script.
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}
