import {
  MAX_TAR_ENTRIES,
  MAX_UNPACKED_BYTES,
} from "./constants.js";

export type TarEntryMeta = {
  path: string;
  type: "file" | "directory" | "symlink" | "hardlink" | "other";
  size: number;
  linkname?: string;
};

export class ArchiveSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ArchiveSecurityError";
  }
}

/** Reject traversal, absolute paths, and unexpected member types. */
export function assertSafeTarEntry(entry: TarEntryMeta): void {
  if (entry.path.startsWith("/") || entry.path.includes("\0")) {
    throw new ArchiveSecurityError(`absolute or invalid path: ${entry.path}`);
  }

  const normalized = entry.path.replace(/^\.\//, "");
  const segments = normalized.split("/");
  if (segments.some((s) => s === ".." || s === "")) {
    throw new ArchiveSecurityError(`path traversal in: ${entry.path}`);
  }

  if (
    normalized !== "capy-manifest.json" &&
    !normalized.startsWith("artifacts/")
  ) {
    throw new ArchiveSecurityError(
      `path outside allowed release tree: ${entry.path}`,
    );
  }

  if (entry.type === "symlink" || entry.type === "hardlink") {
    throw new ArchiveSecurityError(
      `links forbidden: ${entry.path} -> ${entry.linkname ?? "?"}`,
    );
  }

  if (entry.type === "other") {
    throw new ArchiveSecurityError(`special file forbidden: ${entry.path}`);
  }

  if (entry.type === "file" && entry.size < 0) {
    throw new ArchiveSecurityError(`negative file size: ${entry.path}`);
  }
}

export function assertSafeTarManifest(entries: TarEntryMeta[]): void {
  if (entries.length > MAX_TAR_ENTRIES) {
    throw new ArchiveSecurityError(`too many tar entries: ${entries.length}`);
  }

  let unpacked = 0;
  for (const entry of entries) {
    assertSafeTarEntry(entry);
    if (entry.type === "file") {
      unpacked += entry.size;
      if (unpacked > MAX_UNPACKED_BYTES) {
        throw new ArchiveSecurityError("unpacked size budget exceeded");
      }
    }
  }
}