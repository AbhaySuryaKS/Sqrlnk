import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryOne } from "@/db";
import { ensureDropRoomTables } from "@/app/api/room/route";

export async function GET(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  try {
    await ensureDropRoomTables();
    const { code: rawCode, itemId } = await params;
    const code = decodeURIComponent(rawCode || "").trim().toLowerCase();

    const room = await queryOne(`SELECT id, expires_at FROM drop_rooms WHERE code = $1`, [code]);
    if (!room || new Date(room.expires_at) <= new Date()) {
      return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });
    }

    const file = await queryOne(
      `SELECT filename, mime_type, content FROM drop_room_items WHERE id = $1 AND room_id = $2 AND kind = 'file'`,
      [itemId, room.id]
    );
    if (!file) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const buf = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": file.mime_type || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(file.filename)}"`,
        "Content-Length": String(buf.length),
      },
    });
  } catch {
    return NextResponse.json({ error: "Download failed." }, { status: 500 });
  }
}
