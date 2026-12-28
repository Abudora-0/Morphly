import { INK_NAMES } from "@/lib/exportFormat";
import { PEN_MARKS, type PenMark } from "@/lib/parser/notesMarks";

export type PenTool = "bold" | PenMark;

export type Edit = { from: number; to: number; insert: string };

const TOOLS: readonly PenTool[] = ["bold", ...PEN_MARKS];
// Heading, list, quote and task markers stay outside the tags.
const LINE = /^(\s*(?:(?:#{1,6}|[-*+]|\d+\.|>)\s+)?(?:\[[ xX]\]\s+)?)(.*?)(\s*)$/;

function tags(tool: PenTool): [string, string] {
  return tool === "bold" ? ["**", "**"] : [`{${tool}}`, `{/${tool}}`];
}

function strip(text: string, tools: readonly PenTool[]): string {
  return tools.flatMap(tags).reduce((result, tag) => result.replaceAll(tag, ""), text);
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
