import { neon } from "@neondatabase/serverless";

let sqlInstance = null;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function getSql() {
  if (!isDatabaseConfigured()) {
    throw new Error(
      "DATABASE_URL is not configured. Add your Neon Postgres connection string to .env.local."
    );
  }
  if (!sqlInstance) {
    sqlInstance = neon(process.env.DATABASE_URL);
  }
  return sqlInstance;
}

/**
 * Convenience query helper that returns an array of rows.
 * Uses Neon's parameterized query function (safe against SQL injection).
 */
export async function query(text, params = []) {
  const sql = getSql();
  const rows = await sql.query(text, params);
  return Array.isArray(rows) ? rows : rows?.rows || [];
}

/**
 * Returns the first row or null.
 */
export async function queryOne(text, params = []) {
  const rows = await query(text, params);
  return rows[0] || null;
}
