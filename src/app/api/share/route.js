import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { extractClientIp, generateSlug, hashPassword } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { ensureShareTables, SHARE_LIMITS } from "@/lib/share-db";
import { getBaseUrl, validateSlug } from "@/lib/validators";

function computeExpiry(unit, value) {
  const now = Date.now();
  if (unit === "hours") {
    const hours = Math.min(24, Math.max(1, Number(value) || 1));
    return new Date(now + hours * 60 * 60 * 1000).toISOString();
  }
  const days = Math.min(7, Math.max(1, Number(value) || 7));
  return new Date(now + days * 24 * 60 * 60 * 1000).toISOString();
}

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ shares: [] });
  }

  try {
    await ensureShareTables();

    // Permanently delete expired shares for this user
    await query(
      `DELETE FROM public_shares
       WHERE user_id = $1 AND expires_at IS NOT NULL AND expires_at <= CURRENT_TIMESTAMP`,
      [resolved.user.id]
    );

    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId");
    const params = [resolved.user.id];
    const extraFilters = [];
    if (folderId === "none") {
      extraFilters.push("ps.folder_id IS NULL");
    } else if (folderId) {
      params.push(folderId);
      extraFilters.push(`ps.folder_id = $${params.length}`);
    }
    const extraSql = extraFilters.length ? `AND ${extraFilters.join(" AND ")}` : "";

    const shares = await query(
      `SELECT ps.id, ps.folder_id, f.name AS folder_name,
              ps.slug, ps.type, ps.title, ps.content_mode, ps.code_language,
              ps.is_read_only, (ps.password_hash IS NOT NULL) AS is_password_protected,
              ps.burn_after_reading, ps.is_encrypted,
              ps.total_size_bytes, ps.file_count, ps.view_count, ps.expires_at, ps.created_at
       FROM public_shares ps
       LEFT JOIN folders f ON f.id = ps.folder_id
       WHERE ps.user_id = $1
         AND (ps.expires_at IS NULL OR ps.expires_at > CURRENT_TIMESTAMP)
         ${extraSql}
       ORDER BY ps.created_at DESC`,
      params
    );

    const baseUrl = getBaseUrl(request);
    return NextResponse.json({
      shares: shares.map((s) => ({
        ...s,
        share_url: `${baseUrl}/share/${s.slug}`,
      })),
    });
  } catch (err) {
    console.error("GET /api/share error:", err);
    return NextResponse.json({ error: "Failed to load shares." }, { status: 500 });
  }
}

export async function POST(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  let resolved = null;
  try {
    resolved = await resolveRequestUser(request);
  } catch {
    resolved = null;
  }
  const user = resolved?.user || null;

  const ip = extractClientIp(request);
  const rl = await checkRateLimit(`share:create:${ip}`, 30, 86400);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Daily public share limit reached. Please try again tomorrow." },
      { status: 429 }
    );
  }

  try {
    await ensureShareTables();

    const contentType = request.headers.get("content-type") || "";
    let title = "";
    let customSlug = "";
    let textContent = "";
    let expiryUnit = "days";
    let expiryValue = 7;
    let contentMode = "plain";
    let codeLanguage = "";
    let isReadOnly = true;
    let password = "";
    let isEncrypted = false;
    let maxViews = null;
    let folderId = null;
    let uploadedFiles = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      title = String(formData.get("title") || "").trim().slice(0, 160);
      customSlug = String(formData.get("slug") || "").trim();
      textContent = String(formData.get("text") || "");
      expiryUnit = String(formData.get("expiry_unit") || "days");
      expiryValue = Number(formData.get("expiry_value") || 7);
      contentMode = String(formData.get("content_mode") || "plain");
      codeLanguage = String(formData.get("code_language") || "").trim().slice(0, 32);
      isReadOnly = formData.get("is_read_only") !== "false";
      password = String(formData.get("password") || "");
      isEncrypted = formData.get("is_encrypted") === "true";
      const mv = Number(formData.get("max_views"));
      maxViews = Number.isInteger(mv) && mv > 0 ? mv : null;
      const rawFolderId = String(formData.get("folder_id") || "").trim();
      folderId = rawFolderId || null;
      uploadedFiles = formData
        .getAll("files")
        .filter(
          (item) =>
            item &&
            typeof item === "object" &&
            typeof item.arrayBuffer === "function" &&
            item.size > 0
        );
    } else {
      const body = await request.json();
      title = String(body?.title || "").trim().slice(0, 160);
      customSlug = String(body?.slug || "").trim();
      textContent = String(body?.text || "");
      expiryUnit = String(body?.expiry_unit || "days");
      expiryValue = Number(body?.expiry_value || 7);
      contentMode = String(body?.content_mode || "plain");
      codeLanguage = String(body?.code_language || "").trim().slice(0, 32);
      isReadOnly = body?.is_read_only !== false;
      password = String(body?.password || "");
      isEncrypted = body?.is_encrypted === true;
      const mv = Number(body?.max_views);
      maxViews = Number.isInteger(mv) && mv > 0 ? mv : null;
      folderId = body?.folder_id ? String(body.folder_id).trim() : null;
    }

    if (folderId && user) {
      const folderRow = await queryOne(
        `SELECT id FROM folders WHERE id = $1 AND user_id = $2`,
        [folderId, user.id]
      );
      if (!folderRow) {
        return NextResponse.json({ error: "Selected folder was not found." }, { status: 400 });
      }
    } else {
      folderId = null;
    }

    if (!["plain", "markdown", "code"].includes(contentMode)) {
      contentMode = "plain";
    }

    const maxStoredChars = isEncrypted
      ? SHARE_LIMITS.maxTextChars * 2
      : SHARE_LIMITS.maxTextChars;
    if (textContent.length > maxStoredChars) {
      return NextResponse.json(
        {
          error: `Text exceeds the ${SHARE_LIMITS.maxTextChars.toLocaleString()} character limit.`,
        },
        { status: 400 }
      );
    }

    if (uploadedFiles.length > SHARE_LIMITS.maxFiles) {
      return NextResponse.json(
        {
          error: `You can upload up to ${SHARE_LIMITS.maxFiles} files per share.`,
        },
        { status: 400 }
      );
    }

    const totalBytes = uploadedFiles.reduce((sum, f) => sum + (f.size || 0), 0);
    if (totalBytes > SHARE_LIMITS.maxTotalBytes) {
      return NextResponse.json(
        {
          error: "Total file size exceeds the 15 MB limit.",
        },
        { status: 400 }
      );
    }

    const hasText = textContent.trim().length > 0;
    const hasFiles = uploadedFiles.length > 0;
    if (!hasText && !hasFiles) {
      return NextResponse.json(
        { error: "Add some text or at least one file to share." },
        { status: 400 }
      );
    }

    const shareType = hasText && hasFiles ? "both" : hasFiles ? "files" : "text";
    const burnAfterReading = expiryUnit === "burn";
    const expiresAt = computeExpiry(expiryUnit, expiryValue);
    const passwordHash =
      password && password.trim().length > 0
        ? await hashPassword(password.trim())
        : null;

    // Purge expired shares before checking slug uniqueness
    await query(
      `DELETE FROM public_shares WHERE expires_at IS NOT NULL AND expires_at <= CURRENT_TIMESTAMP`
    );

    let slug = "";
    if (customSlug) {
      const check = validateSlug(customSlug);
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      if (check.slug === "view") {
        return NextResponse.json(
          { error: 'The share URL "/share/view" is reserved.' },
          { status: 400 }
        );
      }
      if (check.slug.length > 32) {
        return NextResponse.json(
          { error: "Custom share URL must be 32 characters or fewer." },
          { status: 400 }
        );
      }
      const taken = await queryOne(
        `SELECT 1 FROM public_shares WHERE slug = $1 LIMIT 1`,
        [check.slug]
      );
      if (taken) {
        return NextResponse.json(
          { error: `The share URL "/share/${check.slug}" is already taken.` },
          { status: 409 }
        );
      }
      slug = check.slug;
    } else {
      for (let i = 0; i < 8; i++) {
        const candidate = generateSlug(7);
        const exists = await queryOne(
          `SELECT 1 FROM public_shares WHERE slug = $1 LIMIT 1`,
          [candidate]
        );
        if (!exists) {
          slug = candidate;
          break;
        }
      }
    }

    if (!slug) {
      return NextResponse.json(
        { error: "Could not allocate a share link. Please try again." },
        { status: 500 }
      );
    }

    const share = await queryOne(
      `INSERT INTO public_shares (
         user_id, folder_id, slug, type, title, text_content,
         content_mode, code_language, is_read_only,
         password_hash, burn_after_reading, is_encrypted, max_views,
         total_size_bytes, file_count, expires_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING id, folder_id, slug, type, title, content_mode, code_language,
                 is_read_only, (password_hash IS NOT NULL) AS is_password_protected,
                 burn_after_reading, is_encrypted, max_views,
                 total_size_bytes, file_count, view_count, expires_at, created_at`,
      [
        user ? user.id : null,
        folderId,
        slug,
        shareType,
        title || null,
        hasText ? textContent : null,
        contentMode,
        contentMode === "code" ? codeLanguage || "text" : null,
        isReadOnly,
        passwordHash,
        burnAfterReading,
        isEncrypted,
        burnAfterReading ? 1 : maxViews,
        totalBytes,
        uploadedFiles.length,
        expiresAt,
      ]
    );

    if (hasFiles) {
      for (const file of uploadedFiles) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const safeName = String(file.name || "file")
          .replace(/[/\\]/g, "_")
          .slice(0, 255);
        await query(
          `INSERT INTO public_share_files (share_id, filename, mime_type, size_bytes, content)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            share.id,
            safeName,
            String(file.type || "application/octet-stream").slice(0, 128),
            buffer.length,
            buffer,
          ]
        );
      }
    }

    const baseUrl = getBaseUrl(request);
    return NextResponse.json(
      {
        share,
        share_url: `${baseUrl}/share/${share.slug}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/share error:", err);
    return NextResponse.json(
      { error: "Failed to create public share." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    await ensureShareTables();
    const body = await request.json();
    const id = body?.id;
    if (!id) {
      return NextResponse.json({ error: "Share id is required." }, { status: 400 });
    }

    const folderId = body?.folder_id ? String(body.folder_id) : null;
    if (folderId) {
      const folderRow = await queryOne(
        `SELECT id FROM folders WHERE id = $1 AND user_id = $2`,
        [folderId, resolved.user.id]
      );
      if (!folderRow) {
        return NextResponse.json({ error: "Selected folder was not found." }, { status: 400 });
      }
    }

    const updated = await queryOne(
      `UPDATE public_shares
       SET folder_id = $1
       WHERE id = $2 AND user_id = $3
       RETURNING id, folder_id`,
      [folderId, id, resolved.user.id]
    );
    if (!updated) {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }
    return NextResponse.json({ share: updated });
  } catch {
    return NextResponse.json({ error: "Could not update share folder." }, { status: 500 });
  }
}

export async function DELETE(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Share id is required." }, { status: 400 });
  }

  await ensureShareTables();
  const deleted = await queryOne(
    `DELETE FROM public_shares WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, resolved.user.id]
  );

  if (!deleted) {
    return NextResponse.json({ error: "Share not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id: deleted.id });
}
