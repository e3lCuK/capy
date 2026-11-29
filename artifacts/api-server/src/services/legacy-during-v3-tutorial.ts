import { isEconomyV3RootsEnabled } from "./economy-v3-feature";

/**
 * Active v3 tutorial, decided only on the server.
 * Economy v3 is the process flag (the client copy of `v3Roots.enabled` is ignored).
 * The account is still in the tutorial only when `tutorial_done` is exactly false.
 * The same false flag under a v2 process is the allowed legacy tutorial.
 * A finished account (`tutorial_done` true or null) keeps the legacy routes.
 */
export function legacySessionBlockedDuringV3Tutorial(
  tutorialDone: unknown,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return isEconomyV3RootsEnabled(env) && tutorialDone === false;
}
