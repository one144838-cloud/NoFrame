import { getCloudflareContext } from "@opennextjs/cloudflare";
import { sql, type SQL } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Client, Pool, type QueryResultRow } from "pg";

type Database = NodePgDatabase<Record<string, never>>;
type RuntimeBindings = {
  DATABASE_URL?: string;
  HYPERDRIVE?: { connectionString?: string };
};

type Connection = {
  connectionString: string;
  cloudflare: boolean;
};

const globalForDb = globalThis as typeof globalThis & {
  __concordLocalPool?: Pool;
  __concordLocalUrl?: string;
};

/** Resolve bindings lazily: never read Cloudflare context or open a socket at import/build time. */
function resolveConnection(): Connection {
  let bindings: RuntimeBindings | undefined;
  try {
    // The adapter sets this synchronously in Workers and Next dev. In a normal
    // `next start` process it is absent, so DATABASE_URL remains the fallback.
    bindings = getCloudflareContext().env as RuntimeBindings;
  } catch {
    // Not running under OpenNext/Wrangler (e.g. a standard Node deployment).
  }

  const hyperdriveUrl = bindings?.HYPERDRIVE?.connectionString;
  if (hyperdriveUrl) {
    return { connectionString: hyperdriveUrl, cloudflare: true };
  }

  const databaseUrl = bindings?.DATABASE_URL || process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required. Configure PostgreSQL or bind Hyperdrive as HYPERDRIVE.");
  }

  return { connectionString: databaseUrl, cloudflare: !!bindings };
}

function localPool(connectionString: string): Pool {
  if (globalForDb.__concordLocalPool && globalForDb.__concordLocalUrl === connectionString) {
    return globalForDb.__concordLocalPool;
  }
  globalForDb.__concordLocalPool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  globalForDb.__concordLocalUrl = connectionString;
  return globalForDb.__concordLocalPool;
}

/**
 * A short-lived Drizzle client for Workers, and a reusable pool for Node.
 * Cloudflare disallows sockets shared across request contexts; never cache a
 * Worker Client globally. Hyperdrive owns the reusable origin connection pool.
 */
export async function withDb<T>(operation: (orm: Database) => Promise<T>): Promise<T> {
  const connection = resolveConnection();
  if (!connection.cloudflare) {
    return operation(drizzle(localPool(connection.connectionString)));
  }

  const client = new Client({
    connectionString: connection.connectionString,
    connectionTimeoutMillis: 10_000,
    query_timeout: 15_000,
  });
  await client.connect();
  try {
    return await operation(drizzle(client));
  } finally {
    // Explicit cleanup also supports direct TCP fallback and local Miniflare.
    // With Hyperdrive, this releases only the Worker-side socket, not its origin pool.
    await client.end().catch(() => {});
  }
}

/**
 * Run the existing pg-style parameterized SQL through Drizzle. Parameters stay
 * bound (including arrays), so callers never interpolate user input into SQL.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<{ rows: T[] }> {
  const chunks: SQL[] = [];
  for (const part of text.split(/(\$\d+)/g)) {
    if (/^\$\d+$/.test(part)) {
      const index = Number(part.slice(1)) - 1;
      if (index < 0 || index >= params.length) {
        throw new Error(`Missing SQL parameter ${part}`);
      }
      // sql.param preserves arrays (e.g. ANY($1::int[])) as one pg parameter.
      chunks.push(sql`${sql.param(params[index])}`);
    } else if (part) {
      chunks.push(sql.raw(part));
    }
  }

  const statement = chunks.length ? sql.join(chunks, sql.raw("")) : sql.raw(text);
  return withDb(async (orm) => {
    const result = await orm.execute<T>(statement);
    return { rows: result.rows as T[] };
  });
}

/** The application's database client. All queries, including raw SQL, go through Drizzle. */
export const db = { with: withDb, query };
