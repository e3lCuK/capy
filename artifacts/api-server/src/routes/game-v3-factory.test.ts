import type { Router } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { fillMock, loadMock, unloadMock } = vi.hoisted(() => ({
  fillMock: vi.fn(),
  loadMock: vi.fn(),
  unloadMock: vi.fn(),
}));

vi.mock("../services/economy-v3-factory-load", () => ({
  fillFactoryApples: fillMock,
  loadFactoryApples: loadMock,
  unloadFactoryApples: unloadMock,
}));

import gameV3FactoryRouter from "./game-v3-factory";
import { EconomyV3FactoryError } from "../services/economy-v3-juice-production";

type JsonBody = Record<string, unknown>;

type TestRequest = {
  session?: { userId?: unknown };
  userId?: string;
  body?: Record<string, unknown>;
  log: { error: ReturnType<typeof vi.fn> };
};

type TestResponse = {
  statusCode: number;
  body: JsonBody | undefined;
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
};

type RouteMiddleware = (
  req: TestRequest,
  res: TestResponse,
  next: (err?: unknown) => void,
) => unknown;

function handlers(path: string): RouteMiddleware[] {
  const layer = (gameV3FactoryRouter as Router).stack.find(
    (entry: { route?: { path?: string; methods?: Record<string, boolean> } }) =>
      entry.route?.path === path && entry.route?.methods?.post,
  ) as { route: { stack: Array<{ handle: RouteMiddleware }> } } | undefined;
  if (!layer) throw new Error(`${path} not found`);
  return layer.route.stack.map((s) => s.handle);
}

async function run(path: string, req: TestRequest): Promise<TestResponse> {
  const res: TestResponse = {
    statusCode: 200,
    body: undefined,
    status: vi.fn(),
    json: vi.fn(),
  };
  let idx = 0;
  const stack = handlers(path);
  await new Promise<void>((resolve, reject) => {
    res.json.mockImplementation((payload: JsonBody) => {
      res.body = payload;
      resolve();
      return res;
    });
    res.status.mockImplementation((code: number) => {
      res.statusCode = code;
      return res;
    });
    const next = (err?: unknown) => {
      if (err) {
        reject(err);
        return;
      }
      const handler = stack[idx];
      idx += 1;
      if (!handler) {
        resolve();
        return;
      }
      Promise.resolve(handler(req, res, next)).catch(reject);
    };
    next();
  });
  return res;
}

describe("POST /game/factory/fill", () => {
  beforeEach(() => {
    fillMock.mockReset();
  });

  it("fills from the server count and returns the move", async () => {
    fillMock.mockResolvedValue({
      moved: true,
      direction: "load",
      count: 2,
      factory: { loadedApples: 2 },
      warehouse: { apples: 1 },
    });
    const res = await run("/game/factory/fill", {
      session: { userId: "7" },
      body: { count: 99 },
      log: { error: vi.fn() },
    });
    expect(res.statusCode).toBe(200);
    expect(fillMock).toHaveBeenCalledWith("7");
    expect(res.body).toMatchObject({ moved: true, count: 2 });
  });

  it("maps a full factory to its status", async () => {
    fillMock.mockRejectedValue(
      new EconomyV3FactoryError(409, "factory_full", "full"),
    );
    const res = await run("/game/factory/fill", {
      session: { userId: "7" },
      body: {},
      log: { error: vi.fn() },
    });
    expect(res.statusCode).toBe(409);
    expect(res.body).toMatchObject({ code: "factory_full" });
  });
});
