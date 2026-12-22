#!/usr/bin/env node
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(
  join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"),
);
const pg = require("pg");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL required");
  process.exit(1);
}

const sql = `
CREATE TABLE IF NOT EXISTS game_state (
  user_id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  username varchar(50) NOT NULL UNIQUE,
  nickname varchar(100) NOT NULL,
  password_hash varchar(255) NOT NULL,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS accounts (
  id serial PRIMARY KEY,
  user_id integer NOT NULL,
  balance numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  starting_capital numeric(15,2) NOT NULL DEFAULT 0,
  standard_balance numeric(15,2) NOT NULL DEFAULT 0,
  gamified_balance numeric(15,2) NOT NULL DEFAULT 0,
  active_balance numeric(15,2) NOT NULL DEFAULT 0,
  vault_balance numeric(15,2) NOT NULL DEFAULT 0,
  standard_earned numeric(15,2) NOT NULL DEFAULT 0,
  gamified_earned numeric(15,2) NOT NULL DEFAULT 0,
  active_earned numeric(15,2) NOT NULL DEFAULT 0,
  total_days_earned integer NOT NULL DEFAULT 0,
  start_date text
);
`;

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(sql);
await client.end();
console.log("ci_postgres_init_ok=1");