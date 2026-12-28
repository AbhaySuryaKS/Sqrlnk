import { NextResponse } from "next/server";
import { connection } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getRedisMode } from "@/lib/redis";
import { isNeonAuthConfigured, resolveRequestUser } from "@/lib/auth/server";
import { getPlanLimits } from "@/lib/validators";

export async function GET(request) {
  await connection();
  const config = {
    databaseConfigured: isDatabaseConfigured(),
    neonAuthConfigured: isNeonAuthConfigured(),
    redisMode: getRedisMode(),
  };

  if (!config.databaseConfigured) {
    return NextResponse.json({ user: null, config });
  }

  try {
    const resolved = await resolveRequestUser(request);
    if (!resolved || resolved.error) {
      return NextResponse.json({ user: null, config });
    }
    return NextResponse.json({
      user: resolved.user,
      limits: getPlanLimits(resolved.user.plan),
      config,
    });
  } catch {
    return NextResponse.json({ user: null, config });
  }
}
