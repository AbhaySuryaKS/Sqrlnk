import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { ensureDropRoomTables } from "@/app/api/room/route";

export async function GET(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  try {
    await ensureDropRoomTables();
    const { code: rawCode } = await params;
    const code = decodeURIComponent(rawCode || "").trim().toLowerCase();

    const room = await queryOne(
      `SELECT id, code, expires_at, created_at FROM drop_rooms WHERE code = $1`,
      [code]
    );
    if (!room) {
      return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });
    }
    if (new Date(room.expires_at) <= new Date()) {
      await query(`DELETE FROM drop_rooms WHERE id = $1`, [room.id]);
      return NextResponse.json({ error: "Room expired." }, { status: 410 });
    }

    const items = await query(
      `SELECT id, kind, text_content, filename, mime_type, size_bytes, created_at
       FROM drop_room_items
       WHERE room_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [room.id]
    );

    return NextResponse.json({ room, items });
  } catch {
    return NextResponse.json({ error: "Failed to load room." }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  try {
    await ensureDropRoomTables();
    const { code: rawCode } = await params;
    const code = decodeURIComponent(rawCode || "").trim().toLowerCase();

    const room = await queryOne(
      `SELECT id, expires_at FROM drop_rooms WHERE code = $1`,
      [code]
    );
    if (!room || new Date(room.expires_at) <= new Date()) {
      return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });
    }

    const ct = request.headers.get("content-type") || "";
    if (ct.includes("multipart/form-data")) {
      const fd = await request.formData();
      const file = fd.get("file");
      if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
        return NextResponse.json({ error: "File is required." }, { status: 400 });
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "Max 10 MB per file in drop room." }, { status: 400 });
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const item = await queryOne(
        `INSERT INTO drop_room_items (room_id, kind, filename, mime_type, size_bytes, content)
         VALUES ($1, 'file', $2, $3, $4, $5)
         RETURNING id, kind, filename, mime_type, size_bytes, created_at`,
        [
          room.id,
          String(file.name || "file").replace(/[/\\]/g, "_").slice(0, 255),
          String(file.type || "application/octet-stream").slice(0, 128),
          buf.length,
          buf,
        ]
      );
      return NextResponse.json({ item }, { status: 201 });
    }

    const body = await request.json();
    const text = String(body?.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Text is required." }, { status: 400 });
    }
    if (text.length > 20000) {
      return NextResponse.json({ error: "Max 20,000 characters per message." }, { status: 400 });
    }

    const item = await queryOne(
      `INSERT INTO drop_room_items (room_id, kind, text_content)
       VALUES ($1, 'text', $2)
       RETURNING id, kind, text_content, created_at`,
      [room.id, text]
    );
    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to drop item." }, { status: 500 });
  }
}
