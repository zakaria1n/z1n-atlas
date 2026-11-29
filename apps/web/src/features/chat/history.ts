export type HistoryTurn = { role: "user" | "assistant"; text: string };

export function boundedHistory(history: HistoryTurn[]): HistoryTurn[] {
  let remaining = 21000;
  const selected: HistoryTurn[] = [];
  for (const turn of history.slice(-39).reverse()) {
    if (remaining <= 0) break;
    const text = turn.text.slice(0, Math.min(3000, remaining));
    if (text) selected.unshift({ role: turn.role, text });
    remaining -= text.length;
  }
  const older = history.slice(0, history.length - selected.length);
  const excerpts = older
    .filter((turn) => turn.role === "user")
    .slice(-8)
    .map((turn) => turn.text.slice(0, 300));
  if (excerpts.length)
    selected.unshift({
      role: "user",
      text: `Earlier messages (partial excerpts; details may be missing):\n${excerpts.map((text) => `- ${text}`).join("\n")}`,
    });
  return selected;
}
