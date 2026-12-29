import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { getCachedUserAnalytics } from "@/lib/cached-data";
import { formatShortUrl, getBaseUrl } from "@/lib/validators";

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const resolved = await resolveRequestUser(request);
  if (resolved?.error) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status || 401 });
  }
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const range = ["24h", "7d", "30d", "90d", "all"].includes(searchParams.get("range"))
    ? searchParams.get("range")
    : "30d";

  try {
    const data = await getCachedUserAnalytics(resolved.user.id, range);
    const baseUrl = getBaseUrl(request);

    return NextResponse.json({
      ...data,
      topLinks: (data.topLinks || []).map((l) => ({
        ...l,
        click_count: Number(l.click_count) || 0,
        short_url: formatShortUrl(l.slug, baseUrl),
      })),
    });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
  }
}
