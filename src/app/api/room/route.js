import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { generateSlug } from "@/lib/crypto";

export async function ensureDropRoomTables() {
  await query(`
    CREATE TABLE IF NOT EXISTS drop_rooms (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code VARCHAR(24) UNIQUE NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS drop_room_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      room_id UUID NOT NULL REFERENCES drop_rooms(id) ON DELETE CASCADE,
      kind VARCHAR(16) NOT NULL,
      text_content TEXT,
      filename VARCHAR(255),
      mime_type VARCHAR(128),
      size_bytes INTEGER NOT NULL DEFAULT 0,
      content BYTEA,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

export async function POST(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  try {
    const user = await resolveRequestUser(request);
    if (!user) {
      return NextResponse.json({ error: "Sign in required to create a Drop Room." }, { status: 401 });
    }
    await ensureDropRoomTables();
    await query(`DELETE FROM drop_rooms WHERE expires_at <= CURRENT_TIMESTAMP`);

    let code = "";
    for (let i = 0; i < 6; i++) {
      const candidate = generateSlug(6).toLowerCase();
      const exists = await queryOne(`SELECT 1 FROM drop_rooms WHERE code = $1`, [candidate]);
      if (!exists) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      return NextResponse.json({ error: "Could not create room." }, { status: 500 });
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const room = await queryOne(
      `INSERT INTO drop_rooms (code, expires_at) VALUES ($1, $2) RETURNING id, code, expires_at, created_at`,
      [code, expiresAt]
    );
    return NextResponse.json({ room }, { status: 201 });
  } catch (err) {
    console.error("POST /api/room error:", err);
    return NextResponse.json({ error: "Failed to create room." }, { status: 500 });
  }
}
