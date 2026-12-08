/**
 * Debug HTTP routes are local/dev only.
 * - NODE_ENV=production → always off, including ENABLE_DEBUG_ROUTES=true
 * - ENABLE_DEBUG_ROUTES=false → off in development and test
 * - ENABLE_DEBUG_ROUTES=true, unset, or any other value → on in development and test
 */
export function areDebugRoutesEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.NODE_ENV === "production") return false;
  if (env.ENABLE_DEBUG_ROUTES === "false") return false;
  return true;
}
