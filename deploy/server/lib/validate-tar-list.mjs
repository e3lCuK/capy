#!/usr/bin/env node
/** Validate tar member list (one path per line) before extraction on server. */
const MAX_TAR_ENTRIES = 50_000;
const MAX_UNPACKED_BYTES = 512 * 1024 * 1024;

function fail(msg) {
  console.error(`archive_error: ${msg}`);
  process.exit(1);
}

import fs from "node:fs";

const raw = fs.readFileSync(0, "utf8");
const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
if (lines.length > MAX_TAR_ENTRIES) fail("too many entries");

let unpacked = 0;
for (const line of lines) {
  const [path, type = "file", sizeRaw = "0"] = line.split("\t");
  if (!path || path.startsWith("/") || path.includes("\0")) fail(`bad path ${path}`);
  const normalized = path.replace(/^\.\//, "");
  const segments = normalized.split("/");
  if (segments.some((s) => s === ".." || s === "")) fail(`traversal ${path}`);
  if (!normalized.startsWith("artifacts/")) fail(`outside root ${path}`);
  if (type === "symlink" || type === "hardlink" || type === "other") {
    fail(`forbidden type ${type} ${path}`);
  }
  const size = Number.parseInt(sizeRaw, 10) || 0;
  if (type === "file") {
    unpacked += size;
    if (unpacked > MAX_UNPACKED_BYTES) fail("unpacked budget");
  }
}
console.log("tar_list_ok");