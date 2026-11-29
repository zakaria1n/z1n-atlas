/** Extract only answer text from an incomplete JSON response, never tool payloads. */
export function draftText(json: string): string {
  const match = /"(?:message|text)"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(json);
  if (!match) return "";
  try {
    return String(JSON.parse(`"${match[1]}"`)).slice(0, 3000);
  } catch {
    return "";
  }
}
