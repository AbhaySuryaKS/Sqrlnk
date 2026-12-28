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

export async function GET(request, { params }) {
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

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const range = ["24h", "7d", "30d", "90d", "all"].includes(searchParams.get("range"))
    ? searchParams.get("range")
    : "30d";

  try {
    const link = await queryOne(
      `SELECT id, slug, destination_url, title, is_active, click_count,
              expires_at, max_clicks, (password_hash IS NOT NULL) AS is_password_protected,
              created_at, last_health_status
       FROM links
       WHERE id = $1 AND user_id = $2`,
      [id, resolved.user.id]
    );

    if (!link) {
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    }

    const cacheKey = analyticsCacheKey(`link:${id}`, range);
    const cached = await cacheGet(cacheKey);
    if (cached) {
      return NextResponse.json({
        ...cached,
        link: {
          ...link,
          click_count: Number(link.click_count) || 0,
          short_url: formatShortUrl(link.slug, getBaseUrl(request)),
        },
        cached: true,
      });
    }

    const since = getRangeStartDate(range);
    const cond = since ? "link_id = $1 AND clicked_at >= $2" : "link_id = $1";
    const qp = since ? [id, since.toISOString()] : [id];

    const [totals, timeseries, referrers, devices, osRows, browsers, countries, recent] =
      await Promise.all([
        queryOne(
          `SELECT COUNT(*)::int AS clicks,
                  COUNT(DISTINCT ip_hash)::int AS unique_visitors
           FROM click_events
           WHERE ${cond}`,
          qp
        ),
        query(
          `SELECT to_char(date_trunc($${qp.length + 1}, clicked_at), $${qp.length + 2}) AS bucket,
                  COUNT(*)::int AS clicks
           FROM click_events
           WHERE ${cond}
           GROUP BY bucket
           ORDER BY bucket ASC`,
          [...qp, range === "24h" ? "hour" : "day", range === "24h" ? "YYYY-MM-DD HH24:00" : "YYYY-MM-DD"]
        ),
        query(
          `SELECT COALESCE(NULLIF(referrer, ''), 'Direct') AS name,
                  COUNT(*)::int AS clicks
           FROM click_events
           WHERE ${cond}
           GROUP BY name
           ORDER BY clicks DESC
           LIMIT 10`,
          qp
        ),
        query(
          `SELECT COALESCE(NULLIF(device_type, ''), 'unknown') AS name,
                  COUNT(*)::int AS clicks
           FROM click_events
           WHERE ${cond}
           GROUP BY name
           ORDER BY clicks DESC`,
          qp
        ),
        query(
          `SELECT COALESCE(NULLIF(os, ''), 'Unknown') AS name,
                  COUNT(*)::int AS clicks
           FROM click_events
           WHERE ${cond}
           GROUP BY name
           ORDER BY clicks DESC
           LIMIT 8`,
          qp
        ),
        query(
          `SELECT COALESCE(NULLIF(browser, ''), 'Unknown') AS name,
                  COUNT(*)::int AS clicks
           FROM click_events
           WHERE ${cond}
           GROUP BY name
           ORDER BY clicks DESC
           LIMIT 8`,
          qp
        ),
        query(
          `SELECT COALESCE(NULLIF(country, ''), 'Unknown') AS name,
                  COUNT(*)::int AS clicks
           FROM click_events
           WHERE ${cond}
           GROUP BY name
           ORDER BY clicks DESC
           LIMIT 10`,
          qp
        ),
        query(
          `SELECT id, clicked_at, referrer, country, device_type, os, browser
           FROM click_events
           WHERE ${cond}
           ORDER BY clicked_at DESC
           LIMIT 50`,
          qp
        ),
      ]);

    const payload = {
      range,
      summary: {
        clicks: Number(totals?.clicks) || 0,
        unique_visitors: Number(totals?.unique_visitors) || 0,
        all_time_clicks: Number(link.click_count) || 0,
      },
      timeseries,
      referrers,
      devices,
      os: osRows,
      browsers,
      countries,
      recent,
    };

    await cacheSet(cacheKey, payload, ANALYTICS_CACHE_TTL);

    return NextResponse.json({
      ...payload,
      link: {
        ...link,
        click_count: Number(link.click_count) || 0,
        short_url: formatShortUrl(link.slug, getBaseUrl(request)),
      },
      cached: false,
    });
  } catch (err) {
    console.error("GET /api/links/[id]/analytics error:", err);
    return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
  }
}
