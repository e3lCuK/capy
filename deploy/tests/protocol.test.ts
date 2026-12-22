import { describe, expect, it } from "vitest";
import {
  formatDeployHeaderBlock,
  parseDeployHeaderBlock,
  ProtocolError,
} from "../src/protocol.js";
import { CAPY_DEPLOY_PROTOCOL } from "../src/constants.js";

const sampleHeader = {
  protocol: CAPY_DEPLOY_PROTOCOL,
  target: "staging" as const,
  gitSha: "abc1234def567890",
  sha256: "a".repeat(64),
  sizeBytes: 1024,
};

describe("deploy protocol", () => {
  it("round-trips a valid header", () => {
    const block = formatDeployHeaderBlock(sampleHeader);
    const parsed = parseDeployHeaderBlock(block, "staging");
    expect(parsed).toEqual(sampleHeader);
  });

  it("rejects wrong SHA", () => {
    const block = formatDeployHeaderBlock({
      ...sampleHeader,
      sha256: "deadbeef",
    });
    expect(() => parseDeployHeaderBlock(block, "staging")).toThrow(
      ProtocolError,
    );
  });

  it("rejects target/env mismatch (staging key vs production header)", () => {
    const block = formatDeployHeaderBlock({
      ...sampleHeader,
      target: "production",
    });
    expect(() => parseDeployHeaderBlock(block, "staging")).toThrow(
      /does not match entry role/,
    );
  });
});