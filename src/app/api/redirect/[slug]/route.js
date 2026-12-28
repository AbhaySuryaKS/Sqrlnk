import { NextResponse, after } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import {
  cacheGet,
  cacheSet,
  linkCacheKey,
  LINK_CACHE_TTL,
  invalidateLinkCache,
} from "@/lib/redis";
import {
  isLinkPreviewCrawler,
  parseClickMetadata,
  resolveDestinationUrl,
} from "@/lib/analytics";
import { extractClientIp, hashIp } from "@/lib/crypto";
import { getBaseUrl } from "@/lib/validators";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function htmlStatusPage({ title, heading, message, status = 404, actionHref = "/", actionLabel = "Go to Sqrlnk" }) {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)} — Sqrlnk</title>
  <style>
    body { margin:0; font-family: ui-sans-serif, system-ui, sans-serif; background:#0f0e0d; color:#f5f3f0; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:24px; }
    .card { max-width:440px; width:100%; border:1px solid rgba(255,255,255,0.12); background:#181615; padding:32px; }
    .badge { display:inline-block; font-size:11px; letter-spacing:0.12em; text-transform:uppercase; color:#a8a29e; border:1px solid rgba(255,255,255,0.16); padding:4px 8px; margin-bottom:16px; }
    h1 { margin:0 0 12px; font-size:22px; font-weight:700; }
    p { margin:0 0 24px; font-size:14px; line-height:1.6; color:#a8a29e; }
    a { display:inline-block; background:#f5f3f0; color:#181615; text-decoration:none; font-size:12px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; padding:10px 18px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">HTTP ${status}</div>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(message)}</p>
    <a href="${escapeHtml(actionHref)}">${escapeHtml(actionLabel)}</a>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

function ogPreviewHtml({ title, description, image, redirectUrl }) {
  const safeTitle = escapeHtml(title || "Sqrlnk Link");
  const safeDesc = escapeHtml(description || "Open this link via Sqrlnk.");
  const safeUrl = escapeHtml(redirectUrl);
  const imgTag = image
    ? `<meta property="og:image" content="${escapeHtml(image)}" /><meta name="twitter:image" content="${escapeHtml(image)}" />`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDesc}" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDesc}" />
  ${imgTag}
  <meta http-equiv="refresh" content="0;url=${safeUrl}" />
</head>
<body>
  <p>Redirecting to <a href="${safeUrl}">${safeTitle}</a>...</p>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request, { params }) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug || "").trim().toLowerCase();

  if (!slug) {
    return htmlStatusPage({
      title: "Not Found",
      heading: "Link not found",
      message: "This short URL is invalid.",
      status: 404,
    });
  }

  if (!isDatabaseConfigured()) {
    return htmlStatusPage({
      title: "Setup Required",
      heading: "Database not configured",
      message: "Add your Neon Postgres DATABASE_URL in .env.local and run the schema initializer.",
      status: 503,
    });
  }

  try {
    // 1. Check Redis cache first
    let link = await cacheGet(linkCacheKey(slug));
    if (!link) {
      link = await queryOne(
        `SELECT id, user_id, slug, destination_url, title, is_active,
                (password_hash IS NOT NULL) AS is_password_protected,
                expires_at, max_clicks, click_count,
                ios_url, android_url, ab_test_url, ab_split_percent, geo_targets,
                og_title, og_description, og_image,
                qr_fg_color, qr_bg_color, created_at
         FROM links
         WHERE slug = $1`,
        [slug]
      );
      if (link) {
        await cacheSet(linkCacheKey(slug), link, LINK_CACHE_TTL);
      }
    }

    if (!link) {
      return htmlStatusPage({
        title: "Link Not Found",
        heading: "Short link not found",
        message: `No link matches "/${slug}". Double-check the URL or create a new short link on Sqrlnk.`,
        status: 404,
      });
    }

    // 2. Validate active status
    if (!link.is_active) {
      return htmlStatusPage({
        title: "Link Paused",
        heading: "This link is currently paused",
        message: "The owner has temporarily disabled this short link.",
        status: 410,
      });
    }

    // 3. Validate expiration date
    if (link.expires_at && new Date(link.expires_at) <= new Date()) {
      return htmlStatusPage({
        title: "Link Expired",
        heading: "This link has expired",
        message: "This short link has passed its expiration date and is no longer active.",
        status: 410,
      });
    }

    // 4. Validate click limit (check fresh DB value when max_clicks is set)
    if (link.max_clicks != null) {
      const liveCount = await queryOne(
        `SELECT click_count FROM links WHERE id = $1`,
        [link.id]
      );
      if (liveCount && Number(liveCount.click_count) >= Number(link.max_clicks)) {
        return htmlStatusPage({
          title: "Click Limit Reached",
          heading: "Link limit reached",
          message: "This short link has reached its maximum allowed clicks.",
          status: 410,
        });
      }
    }

    // 5. Handle password-protected links
    if (link.is_password_protected) {
      const unlockUrl = new URL(`/unlock/${encodeURIComponent(slug)}`, getBaseUrl(request));
      return NextResponse.redirect(unlockUrl, 302);
    }

    const meta = parseClickMetadata(request);

    // 6. Serve custom OpenGraph HTML to social link preview crawlers
    if (
      isLinkPreviewCrawler(meta.userAgent) &&
      (link.og_title || link.og_description || link.og_image)
    ) {
      return ogPreviewHtml({
        title: link.og_title || link.title,
        description: link.og_description,
        image: link.og_image,
        redirectUrl: link.destination_url,
      });
    }

    // 7. Resolve smart routing destination (geo -> iOS/Android -> A/B split -> default)
    const destination = resolveDestinationUrl(link, meta);

    // 8. Log real click event & increment counter asynchronously after sending 302
    const ipHash = hashIp(extractClientIp(request));
    after(async () => {
      try {
        await query(
          `INSERT INTO click_events (link_id, ip_hash, referrer, user_agent, country, device_type, os, browser)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            link.id,
            ipHash,
            meta.referrer,
            meta.userAgent,
            meta.country,
            meta.deviceType,
            meta.os,
            meta.browser,
          ]
        );
        await query(
          `UPDATE links SET click_count = click_count + 1 WHERE id = $1`,
          [link.id]
        );
        await invalidateLinkCache(link.slug, null, link.user_id);
      } catch (err) {
        console.error("Async click logging failed:", err);
      }
    });

    // 9. Return genuine HTTP 302 redirect
    const response = NextResponse.redirect(destination, 302);
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    return response;
  } catch (err) {
    console.error("Redirect handler error:", err);
    return htmlStatusPage({
      title: "Server Error",
      heading: "Redirect failed",
      message: "Something went wrong while resolving this link. Please try again.",
      status: 500,
    });
  }
}
