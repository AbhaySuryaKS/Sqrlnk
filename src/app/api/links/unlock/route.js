import { NextResponse, after } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { extractClientIp, hashIp, verifyPassword } from "@/lib/crypto";
import { parseClickMetadata, resolveDestinationUrl } from "@/lib/analytics";
import { invalidateLinkCache } from "@/lib/redis";

export async function POST(request) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: "Database is not configured." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const slug = String(body?.slug || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!slug || !password) {
      return NextResponse.json(
        { error: "Slug and password are required." },
        { status: 400 }
      );
    }

    const link = await queryOne(
      `SELECT id, user_id, slug, destination_url, is_active, password_hash,
              expires_at, max_clicks, click_count, ios_url, android_url,
              ab_test_url, ab_split_percent, geo_targets
       FROM links
       WHERE slug = $1`,
      [slug]
    );

    if (!link) {
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    }
    if (!link.is_active) {
      return NextResponse.json({ error: "This link is paused." }, { status: 410 });
    }
    if (link.expires_at && new Date(link.expires_at) <= new Date()) {
      return NextResponse.json({ error: "This link has expired." }, { status: 410 });
    }
    if (link.max_clicks != null && Number(link.click_count) >= Number(link.max_clicks)) {
      return NextResponse.json({ error: "This link has reached its click limit." }, { status: 410 });
    }

    const valid = await verifyPassword(password, link.password_hash);
    if (!valid) {
      return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    }

    const meta = parseClickMetadata(request);
    const destination = resolveDestinationUrl(link, meta);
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
        console.error("Unlock click logging failed:", err);
      }
    });

    return NextResponse.json({ destination_url: destination });
  } catch (err) {
    console.error("Unlock error:", err);
    return NextResponse.json(
      { error: "Unable to verify password." },
      { status: 500 }
    );
  }
}
