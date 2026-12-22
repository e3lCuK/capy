import { describe, expect, it } from "vitest";
import {
  assertSafeTarManifest,
  ArchiveSecurityError,
  type TarEntryMeta,
} from "../src/archive-validate.js";

function file(path: string, size = 1): TarEntryMeta {
  return { path, type: "file", size };
}

describe("archive validation", () => {
  it("accepts a minimal valid release layout", () => {
    expect(() =>
      assertSafeTarManifest([
        file("capy-manifest.json", 80),
        file("artifacts/api-server/dist/index.mjs", 10),
        file("artifacts/bank-game/dist/public/index.html", 5),
      ]),
    ).not.toThrow();
  });

  it("rejects path traversal", () => {
    expect(() =>
      assertSafeTarManifest([file("artifacts/../etc/passwd")]),
    ).toThrow(ArchiveSecurityError);
  });

  it("rejects symlinks and hardlinks", () => {
    expect(() =>
      assertSafeTarManifest([
        {
          path: "artifacts/api-server/dist/link.mjs",
          type: "symlink",
          size: 0,
          linkname: "/etc/passwd",
        },
      ]),
    ).toThrow(/links forbidden/);
  });

  it("rejects paths outside artifacts/", () => {
    expect(() => assertSafeTarManifest([file("package.json")])).toThrow(
      /outside allowed release tree/,
    );
  });
});