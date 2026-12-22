import "server-only";
import { Pool, type PoolClient } from "pg";
import { BookingError } from "./domain";

const globalDb = globalThis as typeof globalThis & { urbanAbodePool?: Pool };

export function db() {
  if (!process.env.DATABASE_URL) throw new BookingError("Online booking is not yet connected. Please contact Urban Abode.", 503);
  if (!globalDb.urbanAbodePool) {
    globalDb.urbanAbodePool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 8_000 });
    globalDb.urbanAbodePool.on("error", (error) => console.error("PostgreSQL pool error:", error.message));
  }
  return globalDb.urbanAbodePool;
}

export async function transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function lockProperty(client: PoolClient, propertyId: string) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [propertyId]);
}
