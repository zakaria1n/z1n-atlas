export type AssistantIntent = "chat" | "journey" | "journey-followup";
export function classifyIntent(
  question: string,
  hasJourney: boolean,
): AssistantIntent {
  const text = question.toLowerCase();
  if (
    hasJourney &&
    /\b(?:this|that|current)\s+(?:journey|trace|path)|\b(?:explain|clarify|summarize)\s+the\s+(?:journey|trace|path)\b|\b(?:step|stage)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b|\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+(?:step|stage)\b/i.test(
      text,
    )
  )
    return "journey-followup";
  if (
    /\b(?:feature\s+journey|journey|trace|end.to.end|end to end)\b/i.test(
      text,
    ) ||
    /\b(?:follow|map|show)\b.*\b(?:flow|process|path)\b/i.test(text) ||
    /\bfrom\s+(?:the\s+)?(?:front.?end|ui|browser|client)\b.*\b(?:to|through)\b.*\b(?:back.?end|server|database|persistence)\b/i.test(
      text,
    )
  )
    return "journey";
  return "chat";
}
export function stepIndex(question: string): number | null {
  const ordinal = question
    .toLowerCase()
    .match(
      /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+(?:step|stage)\b/,
    );
  if (ordinal)
    return [
      "first",
      "second",
      "third",
      "fourth",
      "fifth",
      "sixth",
      "seventh",
      "eighth",
      "ninth",
      "tenth",
    ].indexOf(ordinal[1]!);
  const match = question
    .toLowerCase()
    .match(
      /\b(?:step|stage)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/,
    );
  if (!match) return null;
  const numbers = [
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
  ];
  const value = /^\d+$/.test(match[1]!)
    ? Number(match[1])
    : numbers.indexOf(match[1]!) + 1;
  return value > 0 ? value - 1 : null;
}
