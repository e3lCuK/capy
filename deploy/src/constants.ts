/** Wire protocol version for SSH forced-command deploy. */
export const CAPY_DEPLOY_PROTOCOL = "CAPY_DEPLOY_V1" as const;

/** Maximum deploy archive payload (compressed stream), bytes. */
export const MAX_ARCHIVE_BYTES = 256 * 1024 * 1024;

/** Maximum total unpacked bytes inside a release archive. */
export const MAX_UNPACKED_BYTES = 512 * 1024 * 1024;

/** Maximum number of tar members. */
export const MAX_TAR_ENTRIES = 50_000;

export type DeployTarget = "staging" | "production";

export const HEALTH_PORTS: Record<DeployTarget, number> = {
  staging: 8082,
  production: 8081,
};