import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeSourceNewlines, readSource } from "./readSource";

describe("readSource", () => {
  it("treats CRLF and LF as the same text", () => {
    expect(normalizeSourceNewlines("a\r\nb\nc\r")).toBe("a\nb\nc\n");
  });

  it("reads a checkout file without carriage returns", () => {
    const filePath = resolve(__dirname, "../pages/GamePage.tsx");
    const raw = readFileSync(filePath, "utf8");
    expect(readSource(filePath)).toBe(normalizeSourceNewlines(raw));
    expect(readSource(filePath)).not.toContain("\r");
  });
});
