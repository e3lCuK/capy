import { readFileSync } from "node:fs";

/** Source snapshots are stored as LF. A Windows checkout may be CRLF. */
export function normalizeSourceNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function readSource(filePath: string): string {
  return normalizeSourceNewlines(readFileSync(filePath, "utf8"));
}
