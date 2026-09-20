import type { Router } from "express";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { mutateMock, EconomyV3EnergyOriginDebugError } = vi.hoisted(() => {
  class EconomyV3EnergyOriginDebugError extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }
  return { mutateMock: vi.fn(), EconomyV3EnergyOriginDebugError };
});

vi.mock("../services/economy-v3-energy-origin-debug", () => ({
  debugMutateEconomyV3EnergyOrigin: mutateMock,
  EconomyV3EnergyOriginDebugError,
  parseDebugV3EnergyOriginBody: (
    body: unknown,
  ):
    | {
        action: "addFreeEnergy" | "addBackedEnergy";
        kind: "water" | "sun" | "fertilizer";
        seconds: number;
      }
    | { error: string } => {
    if (body == null || typeof body !== "object") {
      return { error: "Expected JSON body" };
    }
    const o = body as {
      action?: unknown;
      kind?: unknown;
      seconds?: unknown;
    };
    if (o.action !== "addFreeEnergy" && o.action !== "addBackedEnergy") {
      return { error: 'action must be "addFreeEnergy" or "addBackedEnergy"' };
    }
    if (o.kind !== "water" && o.kind !== "sun" && o.kind !== "fertilizer") {
      return { error: 'kind must be "water", "sun", or "fertilizer"' };
    }
    return { action: o.action, kind: o.kind, seconds: 1 };
  },
}));

type JsonBody = Record<string, unknown>;

type TestRequest = {
  session?: { userId?: unknown };
  userId?: number;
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
  next: () => void,
) => unknown;

function createResponse(): TestResponse {
  const res: TestResponse = {
    statusCode: 200,
    body: undefined,
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockImplementation((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.json.mockImplementation((payload: JsonBody) => {
    res.body = payload;
    return res;
  });
  return res;
}

function createRouterCapture() {
  const routes: { path: string; handlers: RouteMiddleware[] }[] = [];
  const router = {
    post(path: string, ...handlers: RouteMiddleware[]) {
      routes.push({ path, handlers });
    },
  } as unknown as Router;
  return { router, routes };
}

describe("registerDebugEconomyV3EnergyOriginRoute", () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    mutateMock.mockReset();
    process.env.ENABLE_DEBUG_ROUTES = "true";
    process.env.NODE_ENV = "development";
  });

  afterEach(() => {
    process.env.ENABLE_DEBUG_ROUTES = prevEnv.ENABLE_DEBUG_ROUTES;
    process.env.NODE_ENV = prevEnv.NODE_ENV;
    vi.resetModules();
  });

  it("does not register when debug routes disabled", async () => {
    process.env.ENABLE_DEBUG_ROUTES = "false";
    vi.resetModules();
    const { registerDebugEconomyV3EnergyOriginRoute } = await import(
      "./debug-economy-v3-energy-origin"
    );
    const { router, routes } = createRouterCapture();
    registerDebugEconomyV3EnergyOriginRoute(router);
    expect(routes).toHaveLength(0);
  });

  it("registers POST /game/debug/economy-v3/energy-origin", async () => {
    vi.resetModules();
    const { registerDebugEconomyV3EnergyOriginRoute } = await import(
      "./debug-economy-v3-energy-origin"
    );
    const { router, routes } = createRouterCapture();
    registerDebugEconomyV3EnergyOriginRoute(router);
    expect(routes.map((r) => r.path)).toContain(
      "/game/debug/economy-v3/energy-origin",
    );
  });

  it("addFreeEnergy returns origin snapshot", async () => {
    vi.resetModules();
    mutateMock.mockResolvedValue({
      v3Roots: { enabled: true, roots: { water: { seconds: 1 } } },
      kind: "water",
      action: "addFreeEnergy",
      sourceK: 0,
      requestedSeconds: 1,
      appliedSeconds: 1,
      origin: {
        freeSeconds: 1,
        backedSeconds: 0,
        portions: [{ seconds: 1, sourceK: 0 }],
      },
      farmK: { water: 0, sun: 0, fertilizer: 0 },
      clamp: { appliedAddition: 1 },
    });
    const { registerDebugEconomyV3EnergyOriginRoute } = await import(
      "./debug-economy-v3-energy-origin"
    );
    const { router, routes } = createRouterCapture();
    registerDebugEconomyV3EnergyOriginRoute(router);
    const handlers = routes[0]!.handlers;
    const req: TestRequest = {
      session: { userId: 3 },
      body: { action: "addFreeEnergy", kind: "water" },
      log: { error: vi.fn() },
    };
    const res = createResponse();
    await handlers[0]!(req, res, () => {});
    await handlers[1]!(req, res, () => {});
    expect(mutateMock).toHaveBeenCalledWith(3, {
      action: "addFreeEnergy",
      kind: "water",
      seconds: 1,
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      sourceK: 0,
      origin: { freeSeconds: 1, backedSeconds: 0 },
      game: { v3Roots: { enabled: true } },
    });
  });

  it("zero_capital → 409", async () => {
    vi.resetModules();
    mutateMock.mockRejectedValue(
      new EconomyV3EnergyOriginDebugError(
        409,
        "zero_capital",
        "Cannot add capital-backed energy: K_tree is 0",
      ),
    );
    const { registerDebugEconomyV3EnergyOriginRoute } = await import(
      "./debug-economy-v3-energy-origin"
    );
    const { router, routes } = createRouterCapture();
    registerDebugEconomyV3EnergyOriginRoute(router);
    const handlers = routes[0]!.handlers;
    const req: TestRequest = {
      session: { userId: 3 },
      body: { action: "addBackedEnergy", kind: "sun" },
      log: { error: vi.fn() },
    };
    const res = createResponse();
    await handlers[0]!(req, res, () => {});
    await handlers[1]!(req, res, () => {});
    expect(res.statusCode).toBe(409);
    expect(res.body).toMatchObject({ code: "zero_capital" });
  });

  it("invalid body → 400 without service call", async () => {
    vi.resetModules();
    const { registerDebugEconomyV3EnergyOriginRoute } = await import(
      "./debug-economy-v3-energy-origin"
    );
    const { router, routes } = createRouterCapture();
    registerDebugEconomyV3EnergyOriginRoute(router);
    const handlers = routes[0]!.handlers;
    const req: TestRequest = {
      session: { userId: 3 },
      body: { action: "addFreeEnergy" },
      log: { error: vi.fn() },
    };
    const res = createResponse();
    await handlers[0]!(req, res, () => {});
    await handlers[1]!(req, res, () => {});
    expect(mutateMock).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(400);
  });
});
