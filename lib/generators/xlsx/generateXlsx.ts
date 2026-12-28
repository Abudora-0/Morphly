import ExcelJS from "exceljs";
import type { Block, MorphlyDocument } from "@/lib/parser/schema";
import { plainText } from "@/lib/parser/schema";
import type { XlsxOptions } from "@/lib/exportFormat";
import { DEFAULT_EXPORT_OPTIONS } from "@/lib/exportFormat";

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E5DE" } };
const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  bottom: { style: "thin", color: { argb: "FF141414" } },
};
const OVERVIEW_WIDTH = 110;
const MIN_COL_WIDTH = 10;
const MAX_COL_WIDTH = 42;
const MAX_IMAGE_WIDTH_PX = 700; // roughly matches the Overview column's width
const EXCEL_ROW_HEIGHT_PX = 20; // default row height, used to reserve space under an anchored image

type TableSheet = {
  name: string;
  headers: string[];
  rows: string[][];
};

export async function generateXlsx(
  doc: MorphlyDocument,
  options: XlsxOptions = DEFAULT_EXPORT_OPTIONS.xlsx,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Morphly";
  workbook.created = new Date();

  const { overviewBlocks, tables } = splitBlocks(doc);
  const usedNames = new Set<string>();

  const hasNonTableContent = overviewBlocks.some((entry) => entry.block.type !== "table");
  const shouldRenderOverview =
    options.includeOverview && (Boolean(doc.title) || hasNonTableContent || tables.length > 1);

  // Settle every name before the Overview refers to them.
  const overviewName = shouldRenderOverview ? reserveName("Overview", usedNames) : "";
  for (const table of tables) table.name = reserveName(table.name, usedNames);

  if (shouldRenderOverview) {
    buildOverviewSheet(workbook, workbook.addWorksheet(overviewName), doc.title, overviewBlocks, tables);
  }

  for (const table of tables) {
    buildTableSheet(workbook.addWorksheet(table.name), table.headers, table.rows, options.freezeHeader);
  }

  if (workbook.worksheets.length === 0) {
    workbook.addWorksheet("Sheet1");
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

// --- Block partitioning -----------------------------------------------

type OverviewEntry = { block: Block; table?: TableSheet };

function splitBlocks(doc: MorphlyDocument): { overviewBlocks: OverviewEntry[]; tables: TableSheet[] } {
  const overviewBlocks: OverviewEntry[] = [];
  const tables: TableSheet[] = [];
  let lastHeading = "";
  let tableCount = 0;

  for (const block of doc.blocks) {
    if (block.type === "heading") {
      lastHeading = plainText(block.spans);
      overviewBlocks.push({ block });
      continue;
    }

    if (block.type === "table") {
      tableCount += 1;
      const table = { name: lastHeading || `Table ${tableCount}`, headers: block.headers, rows: block.rows };
      tables.push(table);
      overviewBlocks.push({ block, table });
      continue;
    }

    overviewBlocks.push({ block });
  }

  return { overviewBlocks, tables };
}

// --- Overview sheet -----------------------------------------------------

function buildOverviewSheet(
  workbook: ExcelJS.Workbook,
  sheet: ExcelJS.Worksheet,
  title: string | undefined,
  entries: OverviewEntry[],
  tables: TableSheet[],
) {
  sheet.columns = [{ width: OVERVIEW_WIDTH }];
  sheet.views = [{ state: "frozen", ySplit: title ? 2 : 0 }];

  if (title) {
    const row = sheet.addRow([title]);
    row.font = { bold: true, size: 16 };
    sheet.addRow([]);
  }

  for (const entry of entries) {
    addOverviewRow(workbook, sheet, entry);
  }

  if (tables.length > 0 && entries.some((e) => e.block.type !== "table")) {
    sheet.addRow([]);
  }
}

function addOverviewRow(workbook: ExcelJS.Workbook, sheet: ExcelJS.Worksheet, entry: OverviewEntry) {
  const { block } = entry;

  switch (block.type) {
    case "heading": {
      const row = sheet.addRow([plainText(block.spans)]);
      row.font = { bold: true, size: 14 - block.level };
      row.alignment = { indent: block.level - 1 };
      return;
    }

    case "paragraph": {
      const row = sheet.addRow([plainText(block.spans)]);
      row.alignment = { wrapText: true, vertical: "top" };
      return;
    }

    case "list": {
      for (const item of block.items) {
        const prefix = item.number === undefined ? "•" : `${item.number}.`;
        const row = sheet.addRow([`${prefix} ${plainText(item.spans)}`]);
        row.alignment = { indent: item.level + 1, wrapText: true };
      }
      return;
    }

    case "quote": {
      const row = sheet.addRow([plainText(block.spans)]);
      row.font = { italic: true, color: { argb: "FF55534D" } };
      row.alignment = { indent: 1, wrapText: true };
      return;
    }

    case "code": {
      const row = sheet.addRow([block.text]);
      row.font = { name: "Consolas", size: 10 };
      row.alignment = { wrapText: true };
      return;
    }

    case "table": {
      const row = sheet.addRow([`→ See sheet: ${entry.table?.name}`]);
      row.font = { italic: true, color: { argb: "FF2B579A" } };
      return;
    }

    case "divider":
      sheet.addRow([]);
      return;

    case "image": {
      if (!block.resolved) {
        const row = sheet.addRow([`[Image unavailable: ${block.alt || block.url}]`]);
        row.font = { italic: true, color: { argb: "FF808080" } };
        return;
      }

      const { data, format, width, height } = block.resolved;
      const scale = Math.min(1, MAX_IMAGE_WIDTH_PX / width);
      const w = Math.round(width * scale);
      const h = Math.round(height * scale);

      // exceljs's own .d.ts declares an ambient `Buffer` interface that
      // collides with (and structurally disagrees with) Node's real Buffer
      // type, the same upstream quirk worked around in generateXlsx's own
      // writeBuffer() call. The value is a genuine Node Buffer either way.
      const imageId = workbook.addImage({
        buffer: data as unknown as ExcelJS.Buffer,
        extension: format === "jpg" ? "jpeg" : format,
      });
      sheet.addImage(imageId, { tl: { col: 0, row: sheet.rowCount }, ext: { width: w, height: h } });

      const rowsNeeded = Math.max(1, Math.ceil(h / EXCEL_ROW_HEIGHT_PX));
      for (let i = 0; i < rowsNeeded; i++) sheet.addRow([]);
      return;
    }
  }
}

// --- Table sheets ---------------------------------------------------------

function buildTableSheet(
  sheet: ExcelJS.Worksheet,
  headers: string[],
  rows: string[][],
  freezeHeader: boolean,
) {
  sheet.columns = headers.map((header, i) => ({ width: columnWidth(header, rows, i) }));

  const headerRow = sheet.addRow(headers);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = HEADER_FILL;
    cell.border = HEADER_BORDER;
  });

  for (const row of rows) {
    const added = sheet.addRow([]);
    row.forEach((text, i) => {
      const { value, numFmt } = cellValue(text);
      const cell = added.getCell(i + 1);
      cell.value = value;
      if (numFmt) cell.numFmt = numFmt;
    });
  }

  if (freezeHeader) {
    sheet.views = [{ state: "frozen", ySplit: 1 }];
  }
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: Math.max(headers.length, 1) },
  };
}

function columnWidth(header: string, rows: string[][], columnIndex: number): number {
  const longest = rows.reduce((max, row) => Math.max(max, row[columnIndex]?.length ?? 0), header.length);
  return Math.min(Math.max(longest + 2, MIN_COL_WIDTH), MAX_COL_WIDTH);
}

// Plain figures become real numbers so they can be summed and sorted. Anything
// that would lose information (leading zeros, long ids, currencies) stays text.
function cellValue(text: string): { value: string | number; numFmt?: string } {
  const match = /^(-?(?:0|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*))(\.\d+)?(%)?$/.exec(text.trim());
  if (!match || text.replace(/\D/g, "").length > 15) return { value: text };

  const [, whole, fraction = "", percent] = match;
  const number = Number(whole.replace(/,/g, "") + fraction);
  const decimals = fraction ? `.${"0".repeat(fraction.length - 1)}` : "";
  if (percent) return { value: number / 100, numFmt: `0${decimals}%` };
  return { value: number, numFmt: whole.includes(",") ? `#,##0${decimals}` : undefined };
}

// --- Sheet naming ---------------------------------------------------------

function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[\\/*?[\]:]/g, "-").trim().slice(0, 31).replace(/^'+|'+$/g, "");
  // Excel keeps "History" for itself.
  if (cleaned.toLowerCase() === "history") return "History sheet";
  return cleaned || "Sheet";
}

function reserveName(base: string, used: Set<string>): string {
  let candidate = sanitizeSheetName(base);
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) {
    const marker = ` (${suffix})`;
    candidate = sanitizeSheetName(base).slice(0, 31 - marker.length) + marker;
    suffix += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}
