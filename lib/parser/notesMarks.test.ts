import { describe, expect, it } from "vitest";
import { markdownToSchema } from "./markdownToSchema";
import { plainText, type Block } from "./schema";

const spans = (markdown: string) => (markdownToSchema(markdown).blocks[0] as Extract<Block, { type: "paragraph" }>).spans;

describe("pen marks", () => {
  it("marks the words between a pair of tags, even around bold", () => {
    const result = spans("one {red}two **three**{/red} four");

    expect(plainText(result)).toBe("one two three four");
    expect(result.find((span) => span.text === "three")?.marks).toEqual(["bold", "red"]);
    expect(result.find((span) => span.text === " four")?.marks).toEqual([]);
  });

  it("leaves unpaired tags and code alone", () => {
    expect(plainText(spans("a {red} b {/blue}"))).toBe("a {red} b {/blue}");
    expect(plainText(spans("`{big}x{/big}`"))).toBe("{big}x{/big}");
  });

  it("removes them from titles and table cells", () => {
    const doc = markdownToSchema("# {blue}Title{/blue}\n\n| {red}A{/red} |\n| --- |\n| {big}b{/big} |");

    expect(doc.title).toBe("Title");
    expect(doc.blocks[0]).toEqual({ type: "table", headers: ["A"], rows: [["b"]] });
  });
});
