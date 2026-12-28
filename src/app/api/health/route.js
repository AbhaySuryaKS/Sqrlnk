import { NextResponse, connection } from "next/server";
import { isDatabaseConfigured, queryOne } from "@/db";
import { getRedisMode, pingRedis } from "@/lib/redis";

export async function GET() {
  await connection();
  const envStatus = {
    databaseConfigured: isDatabaseConfigured(),
    neonAuthConfigured: Boolean(
      process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET
    ),
    redisMode: getRedisMode(),
  };

  let database = { ok: false, error: envStatus.databaseConfigured ? null : "DATABASE_URL missing" };
  if (envStatus.databaseConfigured) {
    try {
      const row = await queryOne("SELECT 1 AS ok");
      database = { ok: row?.ok === 1, error: null };
    } catch (err) {
      database = { ok: false, error: err?.message || "Connection failed" };
    }
  }

  const redis = await pingRedis();

  const healthy = database.ok;
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      services: {
        database,
        redis,
        neonAuth: {
          configured: envStatus.neonAuthConfigured,
        },
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
