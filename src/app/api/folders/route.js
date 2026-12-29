import { NextResponse } from "next/server";
import crypto from "crypto";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { createFolderSchema, getPlanLimits } from "@/lib/validators";
import { getCachedUserFolders, revalidateFolderTags } from "@/lib/cached-data";

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const folders = await getCachedUserFolders(resolved.user.id);
    return NextResponse.json({ folders });
  } catch (err) {
    console.error("GET /api/folders error:", err);
    return NextResponse.json({ error: "Failed to load folders." }, { status: 500 });
  }
}

export async function POST(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createFolderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Invalid folder data." },
        { status: 400 }
      );
    }

    const limits = getPlanLimits(resolved.user.plan);
    const countRow = await queryOne(
      `SELECT COUNT(*)::int AS count FROM folders WHERE user_id = $1`,
      [resolved.user.id]
    );
    if (Number(countRow?.count) >= limits.maxFolders) {
      return NextResponse.json(
        { error: `Folder limit reached (${limits.maxFolders} folders max).` },
        { status: 403 }
      );
    }

    const folder = await queryOne(
      `INSERT INTO folders (user_id, name, color)
       VALUES ($1, $2, $3)
       RETURNING id, name, color, created_at`,
      [resolved.user.id, parsed.data.name, parsed.data.color]
    );

    revalidateFolderTags(resolved.user.id);
    return NextResponse.json({ folder: { ...folder, link_count: 0, total_clicks: 0 } }, { status: 201 });
  } catch (err) {
    console.error("POST /api/folders error:", err);
    return NextResponse.json({ error: "Failed to create folder." }, { status: 500 });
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
    const body = await request.json();
    const id = body?.id;
    if (!id) {
      return NextResponse.json({ error: "Folder ID is required." }, { status: 400 });
    }

    if (body?.is_public !== undefined && body?.name === undefined) {
      const existing = await queryOne(
        `SELECT id, name, bundle_slug FROM folders WHERE id = $1 AND user_id = $2`,
        [id, resolved.user.id]
      );
      if (!existing) {
        return NextResponse.json({ error: "Folder not found." }, { status: 404 });
      }
      const nextPublic = Boolean(body.is_public);
      const slugBase = String(existing.name || "bundle")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 32) || "bundle";
      const nextSlug =
        existing.bundle_slug ||
        `${slugBase}-${crypto.randomBytes(2).toString("hex")}`;

      const updated = await queryOne(
        `UPDATE folders
         SET is_public = $1, bundle_slug = $2
         WHERE id = $3 AND user_id = $4
         RETURNING id, name, color, is_public, bundle_slug, created_at`,
        [nextPublic, nextSlug, id, resolved.user.id]
      );
      revalidateFolderTags(resolved.user.id);
      return NextResponse.json({ folder: updated });
    }

    const parsed = createFolderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Invalid folder data." },
        { status: 400 }
      );
    }
    const updated = await queryOne(
      `UPDATE folders
       SET name = $1, color = $2
       WHERE id = $3 AND user_id = $4
       RETURNING id, name, color, created_at`,
      [parsed.data.name, parsed.data.color, id, resolved.user.id]
    );
    if (!updated) {
      return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    }
    revalidateFolderTags(resolved.user.id);
    return NextResponse.json({ folder: updated });
  } catch (err) {
    console.error("PATCH /api/folders error:", err);
    return NextResponse.json({ error: "Failed to update folder." }, { status: 500 });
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
    return NextResponse.json({ error: "Folder ID is required." }, { status: 400 });
  }

  try {
    const deleted = await queryOne(
      `DELETE FROM folders WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, resolved.user.id]
    );
    if (!deleted) {
      return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    }
    revalidateFolderTags(resolved.user.id);
    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (err) {
    console.error("DELETE /api/folders error:", err);
    return NextResponse.json({ error: "Failed to delete folder." }, { status: 500 });
  }
}
