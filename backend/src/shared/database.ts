import { Pool } from "pg";

export type { Pool };

// Smallest thing the health check needs. A real Pool satisfies it, and
// tests can pass a fake without a database.
export interface Db {
  query(text: string): Promise<unknown>;
}

export function createPool(databaseUrl: string): Pool {
  const pool = new Pool({ connectionString: databaseUrl });
  // An idle client can fail (for example the server restarts). Without a
  // listener, Node would crash on the unhandled 'error' event.
  pool.on("error", (error) => {
    console.error("Unexpected PostgreSQL pool error:", error.message);
  });
  return pool;
}
