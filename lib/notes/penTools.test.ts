import { describe, expect, it } from "vitest";
import { applyPenTool, applyShortcut, type PenTool } from "./penTools";

function run(value: string, selected: string, tool: PenTool) {
  const start = value.indexOf(selected);
  const edit = applyPenTool(value, start, start + selected.length, tool)!;
  return value.slice(0, edit.from) + edit.insert + value.slice(edit.to);
}

describe("applyPenTool", () => {
  it("wraps the selected words and leaves the spaces outside", () => {
    expect(run("a big deal here", "big deal ", "bold")).toBe("a **big deal** here");
  });

  it("removes the tool when the words already have it, even under another one", () => {
    expect(run("a **big** deal", "big", "bold")).toBe("a big deal");
    expect(run("a {red}**big**{/red} deal", "big", "bold")).toBe("a {red}big{/red} deal");
  });

  it("swaps one ink for another", () => {
    expect(run("a {red}big{/red} deal", "big", "green")).toBe("a {green}big{/green} deal");
  });

  it("keeps list markers outside and leaves table rows alone", () => {
    expect(run("- one\n- [ ] two", "- one\n- [ ] two", "highlight")).toBe(
      "- {highlight}one{/highlight}\n- [ ] {highlight}two{/highlight}",
    );
    expect(run("| a |", "| a |", "big")).toBe("| a |");
  });

  it("does nothing without a selection", () => {
    expect(applyPenTool("abc", 1, 1, "bold")).toBeNull();
  });
});

describe("italic", () => {
  it("toggles without touching bold tags or underscores inside words", () => {
    expect(run("a **big** deal", "big", "italic")).toBe("a _**big**_ deal");
    expect(run("a _**big**_ deal", "big", "italic")).toBe("a **big** deal");
    expect(run("see my_file now", "my_file", "italic")).toBe("see _my_file_ now");
    expect(run("see _my_file_ now", "my_file", "italic")).toBe("see my_file now");
  });
});

describe("applyShortcut", () => {
  // "|" marks the caret.
  function press(text: string, tool: PenTool) {
    const caret = text.indexOf("|");
    const value = text.replace("|", "");
    const { edit, select } = applyShortcut(value, caret, caret, tool);
    const next = edit ? value.slice(0, edit.from) + edit.insert + value.slice(edit.to) : value;
    return select[0] === select[1] ? `${next.slice(0, select[0])}|${next.slice(select[0])}` : next;
  }

  it("styles the word at the caret", () => {
    expect(press("a bi|g deal", "bold")).toBe("a **big** deal");
  });

  it("opens a pair to type into, then steps out of it", () => {
    expect(press("a |", "bold")).toBe("a **|**");
    expect(press("a **word|**", "bold")).toBe("a **word**|");
    expect(press("a _word|_", "italic")).toBe("a _word_|");
    expect(press("a {underline}word|{/underline}", "underline")).toBe("a {underline}word{/underline}|");
  });

  it("removes an empty pair", () => {
    expect(press("a **|**", "bold")).toBe("a |");
  });
});
