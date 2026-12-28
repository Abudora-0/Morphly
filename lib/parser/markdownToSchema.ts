import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import type { Definition, FootnoteDefinition, List, Root, RootContent, PhrasingContent } from "mdast";
import type { Block, InlineMark, InlineSpan, ListItem, MorphlyDocument } from "./schema";
import { plainText } from "./schema";
import { applyPenMarks, stripPenMarks } from "./notesMarks";

const processor = unified().use(remarkParse).use(remarkGfm);

type References = {
  links: Map<string, Definition>;
  footnotes: FootnoteDefinition[];
};

export function markdownToSchema(source: string): MorphlyDocument {
  // Control characters would make the generated Office XML unreadable.
  const tree = processor.parse(source.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")) as Root;
  const refs = collectReferences(tree);
  const blocks: Block[] = [];
  let title: string | undefined;

  for (const block of tree.children.flatMap((node) => convertBlock(node, refs))) {
    // The first top-level H1 becomes the document title rather than a
    // repeated heading block, matching how a pasted "# Title" is meant to read.
    if (!title && block.type === "heading" && block.level === 1 && blocks.length === 0) {
      title = plainText(block.spans);
      continue;
    }

    blocks.push(block);
  }

  refs.footnotes.forEach((footnote, i) => {
    const text = footnote.children.flatMap((child) => convertBlock(child, refs)).flatMap(toSpans);
    blocks.push({ type: "paragraph", spans: [{ text: `[${i + 1}] `, marks: [] }, ...text] });
  });

  return {
    title: title === undefined ? undefined : stripPenMarks(title),
    blocks: blocks.map(applyBlockPenMarks),
  };
}

function applyBlockPenMarks(block: Block): Block {
  switch (block.type) {
    case "heading":
    case "paragraph":
    case "quote":
      return { ...block, spans: applyPenMarks(block.spans) };
    case "list":
      return { ...block, items: block.items.map((item) => ({ ...item, spans: applyPenMarks(item.spans) })) };
    case "table":
      return { ...block, headers: block.headers.map(stripPenMarks), rows: block.rows.map((row) => row.map(stripPenMarks)) };
    default:
      return block;
  }
}

function collectReferences(tree: Root): References {
  const refs: References = { links: new Map(), footnotes: [] };
  for (const node of tree.children) {
    if (node.type === "definition") refs.links.set(node.identifier, node);
    if (node.type === "footnoteDefinition") refs.footnotes.push(node);
  }
  return refs;
}

function convertBlock(node: RootContent, refs: References): Block[] {
  switch (node.type) {
    case "heading":
      return [
        {
          type: "heading",
          level: Math.min(node.depth, 4) as 1 | 2 | 3 | 4,
          spans: convertInline(node.children, refs),
        },
      ];

    case "paragraph": {
      // Images standing on their own become image blocks, since the generators
      // need a block to size the picture against. One mixed into a sentence is
      // dropped from it (see convertInline).
      const content = node.children.filter((child) => !(child.type === "text" && !child.value.trim()));
      const images = content.flatMap((child): Block[] => {
        if (child.type === "image") return [{ type: "image", url: child.url, alt: child.alt ?? "" }];
        if (child.type === "imageReference") {
          const target = refs.links.get(child.identifier);
          if (target) return [{ type: "image", url: target.url, alt: child.alt ?? "" }];
        }
        return [];
      });
      if (images.length > 0 && images.length === content.filter((child) => child.type !== "break").length) {
        return images;
      }
      return [{ type: "paragraph", spans: convertInline(node.children, refs) }];
    }

    case "blockquote": {
      const lines = node.children.flatMap((child) => convertBlock(child, refs)).map(toSpans);
      return [{ type: "quote", spans: joinLines(lines) }];
    }

    case "list":
      return convertList(node, refs);

    case "table": {
      const [headerRow, ...bodyRows] = node.children;
      const cellText = (cells: PhrasingContent[]) => plainText(convertInline(cells, refs));
      const headers = headerRow?.children.map((cell) => cellText(cell.children)) ?? [];
      const rows = bodyRows.map((row) => row.children.map((cell) => cellText(cell.children)));
      return [{ type: "table", headers, rows }];
    }

    case "code":
      return [{ type: "code", text: node.value, language: node.lang ?? undefined }];

    case "thematicBreak":
      return [{ type: "divider" }];

    case "html": {
      const text = node.value
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<[^>]*>/g, "")
        .trim();
      return text ? [{ type: "paragraph", spans: [{ text, marks: [] }] }] : [];
    }

    default:
      return [];
  }
}

/**
 * Flattens nested lists into items carrying their depth and number. Anything an
 * item holds besides text (code, tables, images) has to sit between list
 * blocks, so the list is split around it and numbering carries on.
 */
function convertList(root: List, refs: References): Block[] {
  const blocks: Block[] = [];
  let items: ListItem[] = [];

  const flush = () => {
    if (items.length > 0) blocks.push({ type: "list", ordered: Boolean(root.ordered), items });
    items = [];
  };

  const walk = (list: List, level: number) => {
    let number = list.start ?? 1;
    for (const node of list.children) {
      const [first, ...rest] = node.children;
      const spans = first?.type === "paragraph" ? convertInline(first.children, refs) : [];
      if (typeof node.checked === "boolean") spans.unshift({ text: node.checked ? "☑ " : "☐ ", marks: [] });

      const item: ListItem = { spans, level, number: list.ordered ? number++ : undefined };
      items.push(item);

      for (const child of first?.type === "paragraph" ? rest : node.children) {
        if (child.type === "list") {
          walk(child, level + 1);
        } else if (child.type === "paragraph") {
          item.spans.push({ text: "\n", marks: [] }, ...convertInline(child.children, refs));
        } else {
          flush();
          blocks.push(...convertBlock(child, refs));
        }
      }
    }
  };

  walk(root, 0);
  flush();
  return blocks;
}

/** A block reduced to inline text, for places that cannot nest blocks. */
function toSpans(block: Block): InlineSpan[] {
  switch (block.type) {
    case "heading":
    case "paragraph":
    case "quote":
      return block.spans;
    case "list":
      return joinLines(
        block.items.map((item) => [
          { text: `${"  ".repeat(item.level)}${item.number ? `${item.number}.` : "•"} `, marks: [] },
          ...item.spans,
        ]),
      );
    case "code":
      return [{ text: block.text, marks: ["code"] }];
    case "table":
      return joinLines([block.headers, ...block.rows].map((row) => [{ text: row.join(" | "), marks: [] }]));
    case "image":
      return [{ text: block.alt || block.url, marks: [], href: block.url }];
    case "divider":
      return [];
  }
}

function joinLines(lines: InlineSpan[][]): InlineSpan[] {
  return lines
    .filter((line) => line.length > 0)
    .flatMap((line, i) => (i === 0 ? line : [{ text: "\n", marks: [] }, ...line]));
}

function convertInline(nodes: PhrasingContent[], refs: References, marks: InlineMark[] = []): InlineSpan[] {
  return nodes.flatMap((node): InlineSpan[] => {
    switch (node.type) {
      case "text":
        // A single newline inside a paragraph is a space in Markdown.
        return [{ text: node.value.replace(/\r?\n/g, " "), marks }];
      case "strong":
        return convertInline(node.children, refs, [...marks, "bold"]);
      case "emphasis":
        return convertInline(node.children, refs, [...marks, "italic"]);
      case "delete":
        return convertInline(node.children, refs, [...marks, "strike"]);
      case "inlineCode":
        return [{ text: node.value, marks: [...marks, "code"] }];
      case "link":
        return withHref(convertInline(node.children, refs, marks), node.url);
      case "linkReference":
        return withHref(convertInline(node.children, refs, marks), refs.links.get(node.identifier)?.url);
      case "footnoteReference": {
        const index = refs.footnotes.findIndex((f) => f.identifier === node.identifier);
        return [{ text: `[${index + 1}]`, marks }];
      }
      case "break":
        return [{ text: "\n", marks }];
      case "html":
        return /^<br\s*\/?>$/i.test(node.value) ? [{ text: "\n", marks }] : [];
      default:
        return [];
    }
  });
}

function withHref(spans: InlineSpan[], href: string | undefined): InlineSpan[] {
  return href ? spans.map((span) => ({ ...span, href })) : spans;
}
