import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "@workspace/db";
import router from "./routes";
import { logger } from "./lib/logger";
import { resolveSessionCookie, SESSION_TRUST_PROXY_HOPS } from "./lib/session-cookie";
import { resolveSessionSecret } from "./lib/session-secret";

const sessionSecret = resolveSessionSecret();
const sessionCookie = resolveSessionCookie();

const PgSession = connectPgSimple(session);

const app: Express = express();

app.set("trust proxy", SESSION_TRUST_PROXY_HOPS);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use(cors({ credentials: true, origin: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "session",
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    name: "sid",
    cookie: sessionCookie,
  }),
);

app.get("/api", (_req, res) => { res.json({ status: "ok" }); });
app.use("/api", router);

export default app;
