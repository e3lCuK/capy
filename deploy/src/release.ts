export type ReleaseLayout = {
  releasesDir: string;
  currentLink: string;
  previousLink: string;
};

export type ReleasePaths = {
  releaseDir: string;
  apiEntry: string;
  webRoot: string;
};

export function releasePathsForSha(
  layout: ReleaseLayout,
  gitSha: string,
): ReleasePaths {
  const safeSha = gitSha.toLowerCase();
  const releaseDir = `${layout.releasesDir}/${safeSha}`;
  return {
    releaseDir,
    apiEntry: `${releaseDir}/artifacts/api-server/dist/index.mjs`,
    webRoot: `${releaseDir}/artifacts/bank-game/dist/public`,
  };
}

export type PointerSwitch = {
  previousTarget: string | null;
  nextTarget: string;
};

/** Decide atomic pointer move for audit/tests (no I/O). */
export function planPointerSwitch(
  currentTarget: string | null,
  nextTarget: string,
): PointerSwitch {
  if (currentTarget === nextTarget) {
    throw new Error("release already active");
  }
  return {
    previousTarget: currentTarget,
    nextTarget,
  };
}

export function rollbackTarget(plan: PointerSwitch): string | null {
  return plan.previousTarget;
}