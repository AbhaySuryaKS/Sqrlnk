import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { hashPassword } from "@/lib/crypto";
import { revalidateLinkTags } from "@/lib/cached-data";
import {
  formatShortUrl,
  getBaseUrl,
  updateLinkSchema,
  validateSlug,
} from "@/lib/validators";

async function requireUser(request) {
  if (!isDatabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        { error: "Database is not configured." },
        { status: 503 }
      ),
    };
  }
  const resolved = await resolveRequestUser(request);
  if (resolved?.error) {
    return {
      errorResponse: NextResponse.json(
        { error: resolved.error },
        { status: resolved.status || 401 }
      ),
    };
  }
  if (!resolved?.user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { user: resolved.user };
}

export async function GET(request, { params }) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const row = await queryOne(
      `SELECT l.id, l.user_id, l.folder_id, l.slug, l.destination_url, l.title,
              l.is_active, (l.password_hash IS NOT NULL) AS is_password_protected,
              l.expires_at, l.max_clicks, l.click_count,
              l.ios_url, l.android_url, l.og_title, l.og_description, l.og_image,
              l.qr_fg_color, l.qr_bg_color, l.qr_logo_url,
              l.ab_test_url, l.ab_split_percent,
              l.last_health_status, l.last_health_checked_at,
              l.created_at, l.updated_at,
              f.name AS folder_name, f.color AS folder_color
       FROM links l
       LEFT JOIN folders f ON f.id = l.folder_id
       WHERE l.id = $1 AND l.user_id = $2`,
      [id, user.id]
    );
    if (!row) {
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    }
    revalidateLinkTags(updated.slug, existing.slug, user.id);

    return NextResponse.json({
      link: {
        ...row,
        click_count: Number(row.click_count) || 0,
        short_url: formatShortUrl(row.slug, getBaseUrl(request)),
      },
    });
  } catch (err) {
    console.error("GET /api/links/[id] error:", err);
    return NextResponse.json({ error: "Failed to load link." }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const existing = await queryOne(
      `SELECT * FROM links WHERE id = $1 AND user_id = $2`,
      [id, user.id]
    );
    if (!existing) {
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const updates = [];
    const values = [];
    const setField = (col, val) => {
      values.push(val);
      updates.push(`${col} = $${values.length}`);
    };

    if (input.slug !== undefined && input.slug !== null && input.slug !== existing.slug) {
      const check = validateSlug(input.slug);
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      const reserved = await queryOne(
        `SELECT slug FROM reserved_slugs WHERE slug = $1`,
        [check.slug]
      );
      if (reserved) {
        return NextResponse.json(
          { error: `The slug "${check.slug}" is reserved.` },
          { status: 400 }
        );
      }
      const taken = await queryOne(
        `SELECT id FROM links WHERE slug = $1 AND id <> $2`,
        [check.slug, id]
      );
      if (taken) {
        return NextResponse.json(
          { error: `The slug "${check.slug}" is already taken.` },
          { status: 409 }
        );
      }
      setField("slug", check.slug);
    }

    if (input.destination_url !== undefined) setField("destination_url", input.destination_url);
    if (input.title !== undefined) setField("title", input.title || null);
    if (input.is_active !== undefined) setField("is_active", Boolean(input.is_active));
    if (input.preview_first !== undefined) setField("preview_first", Boolean(input.preview_first));

    if (input.folder_id !== undefined) {
      if (!input.folder_id) {
        setField("folder_id", null);
      } else {
        const folder = await queryOne(
          `SELECT id FROM folders WHERE id = $1 AND user_id = $2`,
          [input.folder_id, user.id]
        );
        if (!folder) {
          return NextResponse.json({ error: "Folder not found." }, { status: 400 });
        }
        setField("folder_id", input.folder_id);
      }
    }

    if (input.starts_at !== undefined) {
      if (!input.starts_at) {
        setField("starts_at", null);
      } else {
        const sd = new Date(input.starts_at);
        if (Number.isNaN(sd.getTime())) {
          return NextResponse.json({ error: "Invalid start date." }, { status: 400 });
        }
        setField("starts_at", sd.toISOString());
      }
    }

    if (input.expires_at !== undefined) {
      if (!input.expires_at) {
        setField("expires_at", null);
      } else {
        const d = new Date(input.expires_at);
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json({ error: "Invalid expiration date." }, { status: 400 });
        }
        setField("expires_at", d.toISOString());
      }
    }

    if (input.max_clicks !== undefined) setField("max_clicks", input.max_clicks || null);
    if (input.clear_password) {
      setField("password_hash", null);
    } else if (input.password && input.password.trim()) {
      setField("password_hash", await hashPassword(input.password.trim()));
    }

    if (input.ios_url !== undefined) setField("ios_url", input.ios_url || null);
    if (input.android_url !== undefined) setField("android_url", input.android_url || null);
    if (input.og_title !== undefined) setField("og_title", input.og_title || null);
    if (input.og_description !== undefined) setField("og_description", input.og_description || null);
    if (input.og_image !== undefined) setField("og_image", input.og_image || null);
    if (input.qr_fg_color !== undefined) setField("qr_fg_color", input.qr_fg_color || "#000000");
    if (input.qr_bg_color !== undefined) setField("qr_bg_color", input.qr_bg_color || "#ffffff");
    if (input.qr_logo_url !== undefined) setField("qr_logo_url", input.qr_logo_url || null);
    if (input.ab_test_url !== undefined) setField("ab_test_url", input.ab_test_url || null);
    if (input.ab_split_percent !== undefined) setField("ab_split_percent", input.ab_split_percent || 50);

    if (updates.length === 0) {
      return NextResponse.json({ error: "No changes provided." }, { status: 400 });
    }

    updates.push("updated_at = CURRENT_TIMESTAMP");
    values.push(id, user.id);

    const updated = await queryOne(
      `UPDATE links
       SET ${updates.join(", ")}
       WHERE id = $${values.length - 1} AND user_id = $${values.length}
       RETURNING id, user_id, folder_id, slug, destination_url, title, is_active, preview_first,
                 (password_hash IS NOT NULL) AS is_password_protected,
                 starts_at, expires_at, max_clicks, click_count,
                 ios_url, android_url, og_title, og_description, og_image,
                 qr_fg_color, qr_bg_color, qr_logo_url,
                 ab_test_url, ab_split_percent,
                 last_health_status, last_health_checked_at,
                 created_at, updated_at`,
      values
    );

    revalidateLinkTags(updated.slug, existing.slug, user.id);

    return NextResponse.json({
      link: {
        ...updated,
        click_count: Number(updated.click_count) || 0,
        short_url: formatShortUrl(updated.slug, getBaseUrl(request)),
      },
    });
  } catch (err) {
    console.error("PATCH /api/links/[id] error:", err);
    return NextResponse.json({ error: "Failed to update link." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const deleted = await queryOne(
      `DELETE FROM links WHERE id = $1 AND user_id = $2 RETURNING id, slug`,
      [id, user.id]
    );
    if (!deleted) {
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    }

    revalidateLinkTags(deleted.slug, null, user.id);
    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (err) {
    console.error("DELETE /api/links/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete link." }, { status: 500 });
  }
}
