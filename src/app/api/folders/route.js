import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { createFolderSchema, getPlanLimits } from "@/lib/validators";

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const folders = await query(
      `SELECT f.id, f.name, f.color, f.created_at,
              COUNT(l.id)::int AS link_count,
              COALESCE(SUM(l.click_count), 0)::int AS total_clicks
       FROM folders f
       LEFT JOIN links l ON l.folder_id = f.id
       WHERE f.user_id = $1
       GROUP BY f.id
       ORDER BY f.created_at DESC`,
      [resolved.user.id]
    );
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
        { error: `Folder limit reached (${limits.maxFolders} on ${limits.label} plan).` },
        { status: 403 }
      );
    }

    const folder = await queryOne(
      `INSERT INTO folders (user_id, name, color)
       VALUES ($1, $2, $3)
       RETURNING id, name, color, created_at`,
      [resolved.user.id, parsed.data.name, parsed.data.color]
    );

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
    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (err) {
    console.error("DELETE /api/folders error:", err);
    return NextResponse.json({ error: "Failed to delete folder." }, { status: 500 });
  }
}
