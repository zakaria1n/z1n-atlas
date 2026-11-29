import { expect, it } from "vitest";
import { boundedHistory, type HistoryTurn } from "./history";

it("retains recent conversation and bounded excerpts of earlier questions", () => {
  const input: HistoryTurn[] = Array.from({ length: 60 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    text: `${i}: ${"x".repeat(1000)}`,
  }));
  const result = boundedHistory(input);
  expect(result.length).toBeLessThanOrEqual(40);
  expect(
    result.reduce((total, turn) => total + turn.text.length, 0),
  ).toBeLessThanOrEqual(24000);
  expect(result[0]?.text).toContain("partial excerpts");
  expect(result.at(-1)?.text).toBe(input.at(-1)?.text);
});
