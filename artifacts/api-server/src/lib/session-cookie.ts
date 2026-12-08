/**
 * Session cookie and the single proxy hop in front of the process.
 *
 * Production always marks the cookie Secure. Development and test stay on
 * plain HTTP unless SESSION_COOKIE_SECURE=true.
 *
 * Express trusts one reverse proxy, not every proxy on a longer path. The
 * repository does not describe a public proxy chain, so the hop count is not
 * read from the environment.
 */

export const SESSION_COOKIE_NAME = "sid";
export const SESSION_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_TRUST_PROXY_HOPS = 1;

export type SessionCookieSettings = {
  httpOnly: true;
  sameSite: "lax";
  maxAge: number;
  secure: boolean;
};

export function resolveSessionCookie(
  env: Record<string, string | undefined> = process.env,
): SessionCookieSettings {
  return {
    httpOnly: true,
    sameSite: "lax",
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
    secure: env.NODE_ENV === "production" ? true : env.SESSION_COOKIE_SECURE === "true",
  };
}
