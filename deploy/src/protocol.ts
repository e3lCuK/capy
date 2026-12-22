import {
  CAPY_DEPLOY_PROTOCOL,
  MAX_ARCHIVE_BYTES,
  type DeployTarget,
} from "./constants.js";

export type DeployHeader = {
  protocol: typeof CAPY_DEPLOY_PROTOCOL;
  target: DeployTarget;
  gitSha: string;
  sha256: string;
  sizeBytes: number;
};

const SHA256_RE = /^[a-f0-9]{64}$/;
const GIT_SHA_RE = /^[a-f0-9]{7,40}$/;

export class ProtocolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProtocolError";
  }
}

export function parseDeployHeaderBlock(
  block: string,
  allowedTarget: DeployTarget,
): DeployHeader {
  const lines = block
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length !== 5) {
    throw new ProtocolError(`expected 5 header lines, got ${lines.length}`);
  }

  const [protocol, targetLine, gitLine, shaLine, sizeLine] = lines;

  if (protocol !== CAPY_DEPLOY_PROTOCOL) {
    throw new ProtocolError(`unsupported protocol: ${protocol}`);
  }

  const target = targetLine.split("=")[1] as DeployTarget | undefined;
  if (target !== "staging" && target !== "production") {
    throw new ProtocolError(`invalid target: ${targetLine}`);
  }
  if (target !== allowedTarget) {
    throw new ProtocolError(
      `target ${target} does not match entry role ${allowedTarget}`,
    );
  }

  const gitSha = gitLine.startsWith("git_sha=")
    ? gitLine.slice("git_sha=".length)
    : "";
  if (!GIT_SHA_RE.test(gitSha)) {
    throw new ProtocolError(`invalid git_sha: ${gitSha}`);
  }

  const sha256 = shaLine.startsWith("sha256=")
    ? shaLine.slice("sha256=".length).toLowerCase()
    : "";
  if (!SHA256_RE.test(sha256)) {
    throw new ProtocolError("invalid sha256");
  }

  const sizeRaw = sizeLine.startsWith("size=")
    ? sizeLine.slice("size=".length)
    : "";
  const sizeBytes = Number.parseInt(sizeRaw, 10);
  if (
    !Number.isSafeInteger(sizeBytes) ||
    sizeBytes <= 0 ||
    sizeBytes > MAX_ARCHIVE_BYTES
  ) {
    throw new ProtocolError(`invalid size: ${sizeRaw}`);
  }

  return {
    protocol: CAPY_DEPLOY_PROTOCOL,
    target,
    gitSha,
    sha256,
    sizeBytes,
  };
}

export function formatDeployHeaderBlock(header: DeployHeader): string {
  return [
    header.protocol,
    `target=${header.target}`,
    `git_sha=${header.gitSha}`,
    `sha256=${header.sha256}`,
    `size=${header.sizeBytes}`,
    "",
  ].join("\n");
}