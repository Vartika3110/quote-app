import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/getmyserv_quote";

// Pool sizing differs by host. The Express server is one long-lived process, so
// a normal pool is right. On Vercel every serverless instance builds its own
// pool and instances come and go, so a big pool per instance would quickly
// exhaust the database's connection limit — keep it at one and point
// DATABASE_URL at the provider's pooled (pgbouncer) endpoint.
const isServerless = Boolean(process.env.VERCEL);

function createPool() {
  return new Pool({
    connectionString,
    max: isServerless ? 1 : 10,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

// Reuse one pool across Next.js hot reloads in dev and across warm serverless
// invocations; without this every reload would leak another pool.
const globalForDb = globalThis as unknown as { __quoteAppPool?: Pool };
export const pool = globalForDb.__quoteAppPool ?? createPool();
if (!globalForDb.__quoteAppPool) globalForDb.__quoteAppPool = pool;

export const db = drizzle(pool, { schema });
