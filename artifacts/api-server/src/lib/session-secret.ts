/**
 * Session cookie signing key.
 *
 * express-session signs the sid cookie with this value. Development and test
 * may omit it and keep the local fallback. Production must refuse to start
 * rather than sign cookies with a known or empty value.
 *
 * Diagnostic text must never include the configured value.
 */

export const DEV_SESSION_SECRET = "dev-secret-change-in-prod";

/** Cryptographically random material of at least 32 bytes, measured as UTF-8. */
export const SESSION_SECRET_MIN_BYTES = 32;

const KNOWN_UNSAFE_SECRETS = new Set([
  DEV_SESSION_SECRET,
  "replace-with-a-long-random-string",
  "change-me",
  "changeme",
  "secret",
  "password",
  "session-secret",
  "session_secret",
]);

export class SessionSecretConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionSecretConfigError";
  }
}

export function resolveSessionSecret(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw = env.SESSION_SECRET;
  const trimmed = typeof raw === "string" ? raw.trim() : "";

  if (env.NODE_ENV !== "production") {
    return trimmed.length > 0 ? trimmed : DEV_SESSION_SECRET;
  }

  if (typeof raw !== "string" || trimmed.length === 0) {
    throw new SessionSecretConfigError(
      "SESSION_SECRET is required in production and must not be empty.",
    );
  }

  if (trimmed.toLowerCase() === DEV_SESSION_SECRET) {
    throw new SessionSecretConfigError(
      "SESSION_SECRET must not use the development fallback in production.",
    );
  }

  if (Buffer.byteLength(trimmed, "utf8") < SESSION_SECRET_MIN_BYTES) {
    throw new SessionSecretConfigError(
      "SESSION_SECRET is too short for production. Use a cryptographically random value of at least 32 bytes.",
    );
  }

  if (isObviouslyUnsafeSessionSecret(trimmed)) {
    throw new SessionSecretConfigError(
      "SESSION_SECRET is not safe for production. Use a cryptographically random value of at least 32 bytes.",
    );
  }

  return trimmed;
}

export function isObviouslyUnsafeSessionSecret(secret: string): boolean {
  const folded = secret.trim().toLowerCase();
  if (KNOWN_UNSAFE_SECRETS.has(folded)) return true;
  if (folded.includes(DEV_SESSION_SECRET)) return true;
  if (/^(.)\1+$/u.test(secret.trim())) return true;
  return false;
}
