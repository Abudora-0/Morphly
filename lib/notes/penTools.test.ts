import { describe, expect, it } from "vitest";
import { applyPenTool, type PenTool } from "./penTools";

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
