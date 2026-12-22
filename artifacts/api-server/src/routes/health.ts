import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";

const router: IRouter = Router();

type CapyBuildFile = {
  protocol?: string;
  git_sha_full?: string;
  git_sha_short?: string;
};

function loadCapyBuildMetadata(): CapyBuildFile | null {
  const metaPath = join(dirname(fileURLToPath(import.meta.url)), "capy-build.json");
  if (!existsSync(metaPath)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(metaPath, "utf8")) as CapyBuildFile;
  } catch {
    return null;
  }
}

const CAPY_BUILD = loadCapyBuildMetadata();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/version", (_req, res) => {
  const gitShaFull = CAPY_BUILD?.git_sha_full ?? null;
  const gitShaShort = CAPY_BUILD?.git_sha_short ?? null;

  res.json({
    status: "ok",
    protocol: CAPY_BUILD?.protocol ?? null,
    git_sha_full: gitShaFull,
    git_sha_short: gitShaShort,
    node: process.version,
    environment: process.env.NODE_ENV ?? "unknown",
  });
});

export default router;