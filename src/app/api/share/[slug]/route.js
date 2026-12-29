import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { parseClickMetadata } from "@/lib/analytics";
import { extractClientIp, hashIp } from "@/lib/crypto";
import { ensureShareTables, SHARE_LIMITS } from "@/lib/share-db";
import { verifyShareAccessToken } from "@/lib/share-token";

export async function GET(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  try {
    await ensureShareTables();
    const { slug: rawSlug } = await params;
    const slug = decodeURIComponent(rawSlug || "").trim();

    if (!slug) {
      return NextResponse.json({ error: "Invalid share link." }, { status: 400 });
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
      return NextResponse.json(
        { error: "This share has expired and been removed." },
        { status: 410 }
      );
    }

    const { password_hash: pwHash, ...safeShare } = share;

    // If password protected, require unlock via POST /api/share/[slug]/unlock
    if (pwHash) {
      return NextResponse.json({
        protected: true,
        share: {
          slug: safeShare.slug,
          title: safeShare.title,
          type: safeShare.type,
          content_mode: safeShare.content_mode,
          is_read_only: safeShare.is_read_only,
          burn_after_reading: safeShare.burn_after_reading,
          is_encrypted: safeShare.is_encrypted,
          file_count: safeShare.file_count,
          total_size_bytes: safeShare.total_size_bytes,
          expires_at: safeShare.expires_at,
          created_at: safeShare.created_at,
        },
        files: [],
      });
    }

    // Record view analytics
    const meta = parseClickMetadata(request);
    const ipHash = hashIp(extractClientIp(request));
    await query(
      `INSERT INTO public_share_views (share_id, ip_hash, referrer, device_type, os, browser, country)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        share.id,
        ipHash,
        meta.referrer,
        meta.deviceType,
        meta.os,
        meta.browser,
        meta.country,
      ]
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

    const newViewCount = (Number(safeShare.view_count) || 0) + 1;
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
           SET burn_after_reading = TRUE,
               expires_at = NOW() + INTERVAL '2 minutes'
           WHERE id = $1`,
          [share.id]
        );
      }
    }

    return NextResponse.json({
      protected: false,
      burned,
      share: {
        ...safeShare,
        view_count: newViewCount,
      },
      files,
      analytics: {
        devices,
      },
    });
  } catch (err) {
    console.error("GET /api/share/[slug] error:", err);
    return NextResponse.json(
      { error: "Failed to load share." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    await ensureShareTables();
    const { slug: rawSlug } = await params;
    const slug = decodeURIComponent(rawSlug || "").trim();
    const body = await request.json();

    const share = await queryOne(
      `SELECT id, slug, is_read_only, password_hash, is_encrypted, expires_at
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
    if (share.is_read_only) {
      return NextResponse.json(
        { error: "This share is read-only and locked against edits." },
        { status: 403 }
      );
    }
    if (share.password_hash) {
      const token = body?.accessToken;
      if (!verifyShareAccessToken(token, share.id)) {
        return NextResponse.json({ error: "Unlock required to edit." }, { status: 401 });
      }
    }

    const nextText = body?.text !== undefined ? String(body.text) : undefined;
    const maxChars = share.is_encrypted
      ? SHARE_LIMITS.maxTextChars * 2
      : SHARE_LIMITS.maxTextChars;
    if (nextText !== undefined && nextText.length > maxChars) {
      return NextResponse.json(
        { error: `Text exceeds ${SHARE_LIMITS.maxTextChars.toLocaleString()} characters.` },
        { status: 400 }
      );
    }

    const nextTitle =
      body?.title !== undefined ? String(body.title || "").trim().slice(0, 160) : undefined;
    const nextMode =
      body?.content_mode && ["plain", "markdown", "code"].includes(body.content_mode)
        ? body.content_mode
        : undefined;
    const nextLang =
      body?.code_language !== undefined
        ? String(body.code_language || "").trim().slice(0, 32)
        : undefined;

    const updated = await queryOne(
      `UPDATE public_shares
       SET title = COALESCE($1, title),
           text_content = COALESCE($2, text_content),
           content_mode = COALESCE($3, content_mode),
           code_language = COALESCE($4, code_language)
       WHERE id = $5
       RETURNING id, slug, type, title, text_content, content_mode, code_language,
                 is_read_only, burn_after_reading, is_encrypted,
                 total_size_bytes, file_count, view_count, expires_at, created_at`,
      [
        nextTitle ?? null,
        nextText ?? null,
        nextMode ?? null,
        nextLang ?? null,
        share.id,
      ]
    );

    return NextResponse.json({ share: updated });
  } catch (err) {
    console.error("PATCH /api/share/[slug] error:", err);
    return NextResponse.json({ error: "Failed to update share." }, { status: 500 });
  }
}
