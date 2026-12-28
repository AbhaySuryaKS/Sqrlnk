import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { getRangeStartDate } from "@/lib/analytics";
import {
  ANALYTICS_CACHE_TTL,
  analyticsCacheKey,
  cacheGet,
  cacheSet,
} from "@/lib/redis";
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
    const cacheKey = analyticsCacheKey(`user:${resolved.user.id}`, range);
    const cached = await cacheGet(cacheKey);
    if (cached) {
      return NextResponse.json({ ...cached, cached: true });
    }

    const since = getRangeStartDate(range);
    const clickFilter = since
      ? "l.user_id = $1 AND ce.clicked_at >= $2"
      : "l.user_id = $1";
    const qp = since ? [resolved.user.id, since.toISOString()] : [resolved.user.id];

    const [
      linkSummary,
      rangeSummary,
      last24h,
      timeseries,
      referrers,
      devices,
      osRows,
      browsers,
      countries,
      topLinks,
    ] = await Promise.all([
      queryOne(
        `SELECT COUNT(*)::int AS total_links,
                COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_links,
                COALESCE(SUM(click_count), 0)::int AS all_time_clicks
         FROM links
         WHERE user_id = $1`,
        [resolved.user.id]
      ),
      queryOne(
        `SELECT COUNT(*)::int AS clicks,
                COUNT(DISTINCT ce.ip_hash)::int AS unique_visitors
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE ${clickFilter}`,
        qp
      ),
      queryOne(
        `SELECT COUNT(*)::int AS clicks_24h
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE l.user_id = $1 AND ce.clicked_at >= NOW() - INTERVAL '24 hours'`,
        [resolved.user.id]
      ),
      query(
        `SELECT to_char(date_trunc($${qp.length + 1}, ce.clicked_at), $${qp.length + 2}) AS bucket,
                COUNT(*)::int AS clicks
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE ${clickFilter}
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [...qp, range === "24h" ? "hour" : "day", range === "24h" ? "YYYY-MM-DD HH24:00" : "YYYY-MM-DD"]
      ),
      query(
        `SELECT COALESCE(NULLIF(ce.referrer, ''), 'Direct') AS name,
                COUNT(*)::int AS clicks
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE ${clickFilter}
         GROUP BY name
         ORDER BY clicks DESC
         LIMIT 10`,
        qp
      ),
      query(
        `SELECT COALESCE(NULLIF(ce.device_type, ''), 'unknown') AS name,
                COUNT(*)::int AS clicks
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE ${clickFilter}
         GROUP BY name
         ORDER BY clicks DESC`,
        qp
      ),
      query(
        `SELECT COALESCE(NULLIF(ce.os, ''), 'Unknown') AS name,
                COUNT(*)::int AS clicks
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE ${clickFilter}
         GROUP BY name
         ORDER BY clicks DESC
         LIMIT 8`,
        qp
      ),
      query(
        `SELECT COALESCE(NULLIF(ce.browser, ''), 'Unknown') AS name,
                COUNT(*)::int AS clicks
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE ${clickFilter}
         GROUP BY name
         ORDER BY clicks DESC
         LIMIT 8`,
        qp
      ),
      query(
        `SELECT COALESCE(NULLIF(ce.country, ''), 'Unknown') AS name,
                COUNT(*)::int AS clicks
         FROM click_events ce
         INNER JOIN links l ON l.id = ce.link_id
         WHERE ${clickFilter}
         GROUP BY name
         ORDER BY clicks DESC
         LIMIT 10`,
        qp
      ),
      query(
        `SELECT id, slug, title, destination_url, click_count, is_active
         FROM links
         WHERE user_id = $1
         ORDER BY click_count DESC, created_at DESC
         LIMIT 10`,
        [resolved.user.id]
      ),
    ]);

    const baseUrl = getBaseUrl(request);
    const payload = {
      range,
      summary: {
        total_links: Number(linkSummary?.total_links) || 0,
        active_links: Number(linkSummary?.active_links) || 0,
        all_time_clicks: Number(linkSummary?.all_time_clicks) || 0,
        clicks_24h: Number(last24h?.clicks_24h) || 0,
        range_clicks: Number(rangeSummary?.clicks) || 0,
        unique_visitors: Number(rangeSummary?.unique_visitors) || 0,
      },
      timeseries,
      referrers,
      devices,
      os: osRows,
      browsers,
      countries,
      topLinks: topLinks.map((l) => ({
        ...l,
        click_count: Number(l.click_count) || 0,
        short_url: formatShortUrl(l.slug, baseUrl),
      })),
    };

    await cacheSet(cacheKey, payload, ANALYTICS_CACHE_TTL);

    return NextResponse.json({ ...payload, cached: false });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
  }
}
