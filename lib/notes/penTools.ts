import { INK_NAMES } from "@/lib/exportFormat";
import { PEN_MARKS, type PenMark } from "@/lib/parser/notesMarks";

export type PenTool = "bold" | "italic" | PenMark;

export type Edit = { from: number; to: number; insert: string };

const TOOLS: readonly PenTool[] = ["bold", "italic", ...PEN_MARKS];
// Heading, list, quote and task markers stay outside the tags.
const LINE = /^(\s*(?:(?:#{1,6}|[-*+]|\d+\.|>)\s+)?(?:\[[ xX]\]\s+)?)(.*?)(\s*)$/;

// Underscores inside a word, as in snake_case, are not italics.
const ITALIC_TAG = /(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu;
const WORD_BEFORE = /[\p{L}\p{N}'’]*$/u;
const WORD_AFTER = /^[\p{L}\p{N}'’]*/u;

function tags(tool: PenTool): [string, string] {
  // Underscores for italic, so it cannot be mistaken for half of a bold tag.
  if (tool === "italic") return ["_", "_"];
  return tool === "bold" ? ["**", "**"] : [`{${tool}}`, `{/${tool}}`];
}

function strip(text: string, tools: readonly PenTool[]): string {
  return tools.reduce((result, tool) => {
    if (tool === "italic") return result.replace(ITALIC_TAG, "");
    return tags(tool).reduce((left, tag) => left.replaceAll(tag, ""), result);
  }, text);
}

/**
 * The change that applies a tool to the selection, or removes it when the
 * selection already has it. Returns null when nothing is selected.
 */
export function applyPenTool(value: string, start: number, end: number, tool: PenTool): Edit | null {
  while (start < end && /\s/.test(value[start])) start++;
  while (end > start && /\s/.test(value[end - 1])) end--;
  if (start === end) return null;

  // Take in the tags that sit just outside the selection, so they can change.
  for (let grew = true; grew; ) {
    grew = false;
    for (const [open, close] of TOOLS.map(tags)) {
      if (value.slice(start - open.length, start) === open && value.slice(end, end + close.length) === close) {
        start -= open.length;
        end += close.length;
        grew = true;
      }
    }
  }

  const [open, close] = tags(tool);
  const others = TOOLS.filter((other) => other !== tool);
  const has = (body: string) => {
    const bare = strip(body, others);
    return bare.startsWith(open) && bare.endsWith(close) && bare.length > open.length + close.length;
  };
  // One ink at a time: a new colour replaces the old one.
  const replaced: readonly PenTool[] = (INK_NAMES as readonly string[]).includes(tool) ? INK_NAMES : [tool];

  // Table rows are left alone: a tag around a row would break the table.
  const lines = value
    .slice(start, end)
    .split("\n")
    .map((line) => (line.trimStart().startsWith("|") ? [line, "", ""] : LINE.exec(line)!.slice(1)));
  const remove = lines.every(([, body]) => !body || has(body));

  const insert = lines
    .map(([prefix, body, suffix]) => {
      if (!body) return prefix + suffix;
      const next = remove ? strip(body, [tool]) : open + strip(body, replaced) + close;
      return prefix + next + suffix;
    })
    .join("\n");

  return { from: start, to: end, insert };
}

export type ShortcutResult = { edit: Edit | null; select: [number, number] };

/**
 * A keyboard shortcut. With a selection it works like the buttons. Without one
 * it styles the word at the caret, or opens a pair of tags to type into, and a
 * second press steps out of the pair.
 */
export function applyShortcut(value: string, start: number, end: number, tool: PenTool): ShortcutResult {
  if (start === end) {
    const [open, close] = tags(tool);
    const before = value.slice(0, start);
    const symmetric = open === close;
    const isOpen = symmetric ? before.split(open).length % 2 === 0 : before.lastIndexOf(open) > before.lastIndexOf(close);

    if (isOpen && value.startsWith(close, start)) {
      if (!before.endsWith(open)) return { edit: null, select: [start + close.length, start + close.length] };
      const from = start - open.length;
      return { edit: { from, to: start + close.length, insert: "" }, select: [from, from] };
    }

    const from = start - WORD_BEFORE.exec(before)![0].length;
    const to = start + WORD_AFTER.exec(value.slice(start))![0].length;
    if (from === to) {
      const caret = start + open.length;
      return { edit: { from: start, to: start, insert: open + close }, select: [caret, caret] };
    }
    [start, end] = [from, to];
  }

  const edit = applyPenTool(value, start, end, tool);
  return { edit, select: edit ? [edit.from, edit.from + edit.insert.length] : [start, end] };
}
