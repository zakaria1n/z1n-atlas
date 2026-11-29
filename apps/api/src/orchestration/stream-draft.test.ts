import { describe, expect, it } from "vitest";
import { draftText } from "./stream-draft";

describe("streamed answer drafts", () => {
  it("extracts growing answer text but does not render raw JSON", () => {
    expect(draftText('{"message":"Hel')).toBe("Hel");
    expect(draftText('{"claims":[{"text":"Hello\\nworld"')).toBe(
      "Hello\nworld",
    );
    expect(draftText('{"claims":[{"evidenceIds":["source:private"]}]}')).toBe(
      "",
    );
  });
  it("does not expose an incomplete escape sequence", () => {
    expect(draftText('{"message":"abc\\u12')).toBe("");
  });
});
