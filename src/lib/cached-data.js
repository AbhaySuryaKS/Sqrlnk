import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { query, queryOne } from "@/db";
import { getRangeStartDate } from "@/lib/analytics";

let linksPreviewColumnEnsured = false;

export async function ensureLinksPreviewColumn() {
  if (linksPreviewColumnEnsured) return;
  await query(`
    ALTER TABLE links
    ADD COLUMN IF NOT EXISTS preview_first BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ
  `);
  linksPreviewColumnEnsured = true;
}

export async function getCachedLinkBySlug(slug) {
  "use cache";
  cacheLife("minutes");
  cacheTag("links", `link:${slug}`);

  await ensureLinksPreviewColumn();

  return queryOne(
    `SELECT id, user_id, slug, destination_url, title, is_active, preview_first,
            (password_hash IS NOT NULL) AS is_password_protected,
            starts_at, expires_at, max_clicks, click_count,
            ios_url, android_url, ab_test_url, ab_split_percent, geo_targets,
            og_title, og_description, og_image,
            qr_fg_color, qr_bg_color, created_at
     FROM links
     WHERE slug = $1`,
    [slug]
  );
}

export async function getCachedUserLinks(userId, { search = "", folderId = "", status = "all" } = {}) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`user-links:${userId}`);

  await ensureLinksPreviewColumn();

  const params = [userId];
  const conditions = ["l.user_id = $1"];

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(
      `(l.slug ILIKE $${idx} OR l.destination_url ILIKE $${idx} OR COALESCE(l.title, '') ILIKE $${idx})`
    );
  }

  if (folderId === "none") {
    conditions.push("l.folder_id IS NULL");
  } else if (folderId) {
    params.push(folderId);
    conditions.push(`l.folder_id = $${params.length}`);
  }

  if (status === "active") {
    conditions.push(
      "l.is_active = TRUE AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP) AND (l.max_clicks IS NULL OR l.click_count < l.max_clicks)"
    );
  } else if (status === "paused") {
    conditions.push("l.is_active = FALSE");
  } else if (status === "expired") {
    conditions.push("l.expires_at IS NOT NULL AND l.expires_at <= CURRENT_TIMESTAMP");
  }

  return query(
    `SELECT l.id, l.user_id, l.folder_id, l.slug, l.destination_url, l.title,
            l.is_active, l.preview_first, (l.password_hash IS NOT NULL) AS is_password_protected,
            l.starts_at, l.expires_at, l.max_clicks, l.click_count,
            l.ios_url, l.android_url, l.og_title, l.og_description, l.og_image,
            l.qr_fg_color, l.qr_bg_color, l.qr_logo_url,
            l.ab_test_url, l.ab_split_percent,
            l.last_health_status, l.last_health_checked_at,
            l.created_at, l.updated_at,
            f.name AS folder_name, f.color AS folder_color
     FROM links l
     LEFT JOIN folders f ON f.id = l.folder_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY l.created_at DESC`,
    params
  );
}

export async function getCachedUserAnalytics(userId, range = "30d") {
  "use cache";
  cacheLife("seconds");
  cacheTag(`user-analytics:${userId}`);

  const since = getRangeStartDate(range);
  const clickFilter = since
    ? "l.user_id = $1 AND ce.clicked_at >= $2"
    : "l.user_id = $1";
  const qp = since ? [userId, since.toISOString()] : [userId];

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
      [userId]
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
      [userId]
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
      [userId]
    ),
  ]);

  return {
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
    topLinks,
  };
}

export async function getCachedUserFolders(userId) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`user-folders:${userId}`);

  await query(`
    ALTER TABLE folders
    ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS bundle_slug VARCHAR(64) UNIQUE
  `);

  return query(
    `SELECT f.id, f.name, f.color, f.is_public, f.bundle_slug, f.created_at,
            COUNT(l.id)::int AS link_count,
            COALESCE(SUM(l.click_count), 0)::int AS total_clicks
     FROM folders f
     LEFT JOIN links l ON l.folder_id = f.id
     WHERE f.user_id = $1
     GROUP BY f.id
     ORDER BY f.created_at DESC`,
    [userId]
  );
}

export async function getCachedUserQrs(userId) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`user-qrs:${userId}`);

  await query(`
    ALTER TABLE saved_qrs
    ADD COLUMN IF NOT EXISTS folder_id UUID REFERENCES folders(id) ON DELETE SET NULL
  `);

  return query(
    `SELECT sq.id, sq.folder_id, f.name AS folder_name,
            sq.title, sq.target_url, sq.fg_color, sq.bg_color, sq.ecc, sq.size,
            sq.frame_text, sq.logo_url, sq.created_at, sq.updated_at
     FROM saved_qrs sq
     LEFT JOIN folders f ON f.id = sq.folder_id
     WHERE sq.user_id = $1
     ORDER BY sq.created_at DESC`,
    [userId]
  );
}

export async function getCachedBioByHandle(handle) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`bio:${handle}`);

  return queryOne(
    `SELECT handle, display_name, bio, avatar_url, theme, links
     FROM bio_pages
     WHERE handle = $1`,
    [handle]
  );
}

export function revalidateLinkTags(slug, oldSlug = null, userId = null) {
  if (slug) revalidateTag(`link:${slug}`, { expire: 0 });
  if (oldSlug && oldSlug !== slug) revalidateTag(`link:${oldSlug}`, { expire: 0 });
  if (userId) {
    revalidateTag(`user-links:${userId}`, { expire: 0 });
    revalidateTag(`user-analytics:${userId}`, { expire: 0 });
    revalidateTag(`user-folders:${userId}`, { expire: 0 });
  }
}

export function revalidateFolderTags(userId) {
  if (userId) {
    revalidateTag(`user-folders:${userId}`, { expire: 0 });
    revalidateTag(`user-links:${userId}`, { expire: 0 });
  }
}

export function revalidateQrTags(userId) {
  if (userId) revalidateTag(`user-qrs:${userId}`, { expire: 0 });
}

export function revalidateBioTags(handle, oldHandle = null) {
  if (handle) revalidateTag(`bio:${handle}`, { expire: 0 });
  if (oldHandle && oldHandle !== handle) revalidateTag(`bio:${oldHandle}`, { expire: 0 });
}
