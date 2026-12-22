#!/usr/bin/env node
/**
 * Validates CAPY_DEPLOY_V1 header for forced-command entry role.
 * Installed to /usr/local/libexec/capy/lib/validate-header.mjs
 */
const CAPY_DEPLOY_PROTOCOL = "CAPY_DEPLOY_V1";
const MAX_ARCHIVE_BYTES = 256 * 1024 * 1024;
const SHA256_RE = /^[a-f0-9]{64}$/;
const GIT_SHA_RE = /^[a-f0-9]{7,40}$/;

function fail(msg) {
  console.error(`protocol_error: ${msg}`);
  process.exit(1);
}

function parse(role, block) {
  const lines = block
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length !== 5) fail(`expected 5 lines, got ${lines.length}`);

  const [protocol, targetLine, gitLine, shaLine, sizeLine] = lines;
  if (protocol !== CAPY_DEPLOY_PROTOCOL) fail(`protocol ${protocol}`);

  const target = targetLine.split("=")[1];
  if (target !== "staging" && target !== "production") fail("bad target");
  if (target !== role) fail(`target ${target} vs role ${role}`);

  const gitSha = gitLine.startsWith("git_sha=")
    ? gitLine.slice("git_sha=".length)
    : "";
  if (!GIT_SHA_RE.test(gitSha)) fail("bad git_sha");

  const sha256 = shaLine.startsWith("sha256=")
    ? shaLine.slice("sha256=".length).toLowerCase()
    : "";
  if (!SHA256_RE.test(sha256)) fail("bad sha256");

  const sizeBytes = Number.parseInt(
    sizeLine.startsWith("size=") ? sizeLine.slice("size=".length) : "",
    10,
  );
  if (
    !Number.isSafeInteger(sizeBytes) ||
    sizeBytes <= 0 ||
    sizeBytes > MAX_ARCHIVE_BYTES
  ) {
    fail("bad size");
  }

  return { target, gitSha, sha256, sizeBytes };
}

import fs from "node:fs";

const role = process.argv[2];
if (role !== "staging" && role !== "production") fail("missing role argv");
const block = fs.readFileSync(0, "utf8");
const header = parse(role, block);
process.stdout.write(JSON.stringify(header));