import { describe, expect, it } from "vitest";
import { getTaskSnippet } from "@/features/tasks/utils/taskText";

describe("getTaskSnippet", () => {
  it("keeps plain text and normalizes whitespace", () => {
    expect(getTaskSnippet("  one\n  two  ")).toBe("one two");
  });
  it("strips common markdown markers and keeps link labels", () => {
    expect(
      getTaskSnippet("# **Plan** `today` [docs](https://example.com) > done"),
    ).toBe("Plan today docs done");
  });
  it("returns an empty snippet for empty input", () => {
    expect(getTaskSnippet()).toBe("");
    expect(getTaskSnippet("  \n ")).toBe("");
  });
  it("truncates to the requested length and adds an ellipsis", () => {
    expect(getTaskSnippet("abcdefghij", 5)).toBe("abcde…");
  });
});
