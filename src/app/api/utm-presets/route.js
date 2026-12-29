import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";

async function ensureUtmPresetsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS utm_presets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name VARCHAR(80) NOT NULL,
      utm_source VARCHAR(120),
      utm_medium VARCHAR(120),
      utm_campaign VARCHAR(120),
      utm_term VARCHAR(120),
      utm_content VARCHAR(120),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ presets: [] });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ presets: [] });
  }

  await ensureUtmPresetsTable();
  const presets = await query(
    `SELECT id, name, utm_source, utm_medium, utm_campaign, utm_term, utm_content, created_at
     FROM utm_presets
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [resolved.user.id]
  );
  return NextResponse.json({ presets });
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
    await ensureUtmPresetsTable();
    const body = await request.json();
    const name = String(body?.name || "").trim().slice(0, 80);
    if (!name) {
      return NextResponse.json({ error: "Preset name is required." }, { status: 400 });
    }

    const preset = await queryOne(
      `INSERT INTO utm_presets (user_id, name, utm_source, utm_medium, utm_campaign, utm_term, utm_content)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, utm_source, utm_medium, utm_campaign, utm_term, utm_content, created_at`,
      [
        resolved.user.id,
        name,
        body?.utm_source ? String(body.utm_source).trim().slice(0, 120) : null,
        body?.utm_medium ? String(body.utm_medium).trim().slice(0, 120) : null,
        body?.utm_campaign ? String(body.utm_campaign).trim().slice(0, 120) : null,
        body?.utm_term ? String(body.utm_term).trim().slice(0, 120) : null,
        body?.utm_content ? String(body.utm_content).trim().slice(0, 120) : null,
      ]
    );

    return NextResponse.json({ preset }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save UTM preset." }, { status: 500 });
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
    return NextResponse.json({ error: "Preset id is required." }, { status: 400 });
  }

  await ensureUtmPresetsTable();
  const deleted = await queryOne(
    `DELETE FROM utm_presets WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, resolved.user.id]
  );
  if (!deleted) {
    return NextResponse.json({ error: "Preset not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, id: deleted.id });
}
