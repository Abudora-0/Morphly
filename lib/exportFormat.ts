export const EXPORT_FORMATS = ["docx", "xlsx", "pptx", "notes"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export type DocxOptions = {
  pageSize: "letter" | "a4";
  titlePage: boolean;
};

export type XlsxOptions = {
  includeOverview: boolean;
  freezeHeader: boolean;
};

export type PptxOptions = {
  slideSize: "16:9" | "4:3";
  titleSlide: boolean;
};

export const HAND_IDS = [
  "nothing",
  "reenie",
  "zeyada",
  "cedarville",
  "aurore",
  "sunrise",
  "mynerve",
  "rainbow",
  "kalam",
  "caveat",
  "patrick",
  "indie",
  "shadows",
  "handlee",
  "architect",
  "gochi",
  "dancing",
  "apple",
] as const;
/** The user's own sheet of letters, and their own font file. */
export const OWN_HANDS = ["mine", "upload"] as const;
export const RULINGS = ["ruled", "grid", "dotted", "plain"] as const;
export const PAPERS = ["white", "cream", "yellow"] as const;
export const INK_NAMES = ["blue", "black", "red", "green", "purple"] as const;
/** A flat page, or one that looks photographed. */
export const FINISHES = ["clean", "photo"] as const;
export const TEXT_SIZE = { min: 70, max: 150, step: 10 };

export type BuiltInHand = (typeof HAND_IDS)[number];
export type HandId = BuiltInHand | (typeof OWN_HANDS)[number];
export type InkName = (typeof INK_NAMES)[number];

// Handwritten pages, drawn and saved in the browser.
export type NotesOptions = {
  hand: HandId;
  ruling: (typeof RULINGS)[number];
  paper: (typeof PAPERS)[number];
  ink: InkName;
  /** Percent of the normal writing size. */
  textSize: number;
  finish: (typeof FINISHES)[number];
  pageSize: "letter" | "a4";
};

export type ExportOptions = {
  docx: DocxOptions;
  xlsx: XlsxOptions;
  pptx: PptxOptions;
  notes: NotesOptions;
};

// Every default below preserves the generators' pre-existing behavior
// exactly, since these options are purely additive, not a behavior change.
export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  docx: { pageSize: "letter", titlePage: false },
  xlsx: { includeOverview: true, freezeHeader: true },
  pptx: { slideSize: "16:9", titleSlide: true },
  notes: { hand: "nothing", ruling: "ruled", paper: "cream", ink: "blue", textSize: 100, finish: "clean", pageSize: "a4" },
};
