import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { parseClickMetadata } from "@/lib/analytics";
import { extractClientIp, hashIp, verifyPassword } from "@/lib/crypto";
import { ensureShareTables } from "@/lib/share-db";
import { signShareAccessToken } from "@/lib/share-token";

export async function POST(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    await ensureShareTables();
    const { slug: rawSlug } = await params;
    const slug = decodeURIComponent(rawSlug || "").trim();
    const body = await request.json();
    const password = String(body?.password || "");

    if (!password) {
      return NextResponse.json({ error: "Password is required." }, { status: 400 });
    }

    const share = await queryOne(
      `SELECT id, slug, type, title, text_content,
              content_mode, code_language, is_read_only,
              password_hash, burn_after_reading, is_encrypted, max_views,
              total_size_bytes, file_count, view_count, expires_at, created_at
       FROM public_shares
       WHERE slug = $1`,
      [slug]
    );

    if (!share) {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }

    if (share.expires_at && new Date(share.expires_at) <= new Date()) {
      await query(`DELETE FROM public_shares WHERE id = $1`, [share.id]);
      return NextResponse.json({ error: "This share has expired." }, { status: 410 });
    }

    if (share.password_hash) {
      const valid = await verifyPassword(password, share.password_hash);
      if (!valid) {
        return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
      }
    }

    const meta = parseClickMetadata(request);
    const ipHash = hashIp(extractClientIp(request));
    await query(
      `INSERT INTO public_share_views (share_id, ip_hash, referrer, device_type, os, browser, country)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [share.id, ipHash, meta.referrer, meta.deviceType, meta.os, meta.browser, meta.country]
    );
    await query(
      `UPDATE public_shares SET view_count = view_count + 1 WHERE id = $1`,
      [share.id]
    );

    const files = await query(
      `SELECT id, filename, mime_type, size_bytes, created_at
       FROM public_share_files
       WHERE share_id = $1
       ORDER BY created_at ASC`,
      [share.id]
    );

    const devices = await query(
      `SELECT COALESCE(NULLIF(device_type, ''), 'unknown') AS name, COUNT(*)::int AS count
       FROM public_share_views
       WHERE share_id = $1
       GROUP BY name
       ORDER BY count DESC
       LIMIT 5`,
      [share.id]
    );

    const newViewCount = (Number(share.view_count) || 0) + 1;
    const hitViewLimit =
      share.burn_after_reading ||
      (share.max_views != null && newViewCount >= Number(share.max_views));

    let burned = false;
    if (hitViewLimit) {
      if (files.length === 0) {
        await query(`DELETE FROM public_shares WHERE id = $1`, [share.id]);
        burned = true;
      } else {
        await query(
          `UPDATE public_shares
           SET expires_at = NOW() + INTERVAL '2 minutes'
           WHERE id = $1`,
          [share.id]
        );
      }
    }

    const { password_hash: _pw, ...safeShare } = share;
    return NextResponse.json({
      burned,
      accessToken: signShareAccessToken(share.id),
      share: {
        ...safeShare,
        view_count: newViewCount,
      },
      files,
      analytics: { devices },
    });
  } catch (err) {
    console.error("POST /api/share/[slug]/unlock error:", err);
    return NextResponse.json({ error: "Unable to unlock share." }, { status: 500 });
  }
}
