import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { getCachedUserQrs, revalidateQrTags } from "@/lib/cached-data";

async function ensureSavedQrsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS saved_qrs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      folder_id UUID REFERENCES folders(id) ON DELETE SET NULL,
      title VARCHAR(120) NOT NULL,
      target_url TEXT NOT NULL,
      fg_color VARCHAR(16) NOT NULL DEFAULT '#000000',
      bg_color VARCHAR(16) NOT NULL DEFAULT '#ffffff',
      ecc VARCHAR(2) NOT NULL DEFAULT 'M',
      size INTEGER NOT NULL DEFAULT 240,
      frame_text VARCHAR(40),
      logo_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await query(`
    ALTER TABLE saved_qrs
    ADD COLUMN IF NOT EXISTS folder_id UUID REFERENCES folders(id) ON DELETE SET NULL
  `);
}

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureSavedQrsTable();
  const qrs = await getCachedUserQrs(resolved.user.id);

  return NextResponse.json({ qrs });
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
    await ensureSavedQrsTable();
    const body = await request.json();
    const title = String(body?.title || "").trim().slice(0, 120);
    const targetUrl = String(body?.target_url || "").trim();

    if (!title) {
      return NextResponse.json({ error: "Please enter a name for this QR code." }, { status: 400 });
    }
    if (!targetUrl) {
      return NextResponse.json({ error: "Destination URL or text is required." }, { status: 400 });
    }

    const fgColor = String(body?.fg_color || "#000000").slice(0, 16);
    const bgColor = String(body?.bg_color || "#ffffff").slice(0, 16);
    const ecc = ["L", "M", "Q", "H"].includes(body?.ecc) ? body.ecc : "M";
    const size = [180, 240, 320, 480].includes(Number(body?.size))
      ? Number(body.size)
      : 240;
    const frameText = body?.frame_text
      ? String(body.frame_text).trim().slice(0, 40)
      : null;
    const logoUrl = body?.logo_url ? String(body.logo_url) : null;
    let folderId = body?.folder_id ? String(body.folder_id) : null;
    if (folderId) {
      const folderRow = await queryOne(
        `SELECT id FROM folders WHERE id = $1 AND user_id = $2`,
        [folderId, resolved.user.id]
      );
      if (!folderRow) {
        return NextResponse.json({ error: "Selected folder was not found." }, { status: 400 });
      }
    }

    const qr = await queryOne(
      `INSERT INTO saved_qrs (user_id, folder_id, title, target_url, fg_color, bg_color, ecc, size, frame_text, logo_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, folder_id, title, target_url, fg_color, bg_color, ecc, size, frame_text, logo_url, created_at, updated_at`,
      [resolved.user.id, folderId, title, targetUrl, fgColor, bgColor, ecc, size, frameText, logoUrl]
    );

    revalidateQrTags(resolved.user.id);
    return NextResponse.json({ qr }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save QR code." }, { status: 500 });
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
    await ensureSavedQrsTable();
    const body = await request.json();
    const id = body?.id;
    if (!id) {
      return NextResponse.json({ error: "QR id is required." }, { status: 400 });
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

    const qr = await queryOne(
      `UPDATE saved_qrs
       SET folder_id = $1, updated_at = now()
       WHERE id = $2 AND user_id = $3
       RETURNING id, folder_id, title, target_url, fg_color, bg_color, ecc, size, frame_text, logo_url, created_at, updated_at`,
      [folderId, id, resolved.user.id]
    );

    if (!qr) {
      return NextResponse.json({ error: "Saved QR code not found." }, { status: 404 });
    }

    revalidateQrTags(resolved.user.id);
    return NextResponse.json({ qr });
  } catch {
    return NextResponse.json({ error: "Could not update QR folder." }, { status: 500 });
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
    return NextResponse.json({ error: "QR id is required." }, { status: 400 });
  }

  await ensureSavedQrsTable();
  const deleted = await queryOne(
    `DELETE FROM saved_qrs WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, resolved.user.id]
  );

  if (!deleted) {
    return NextResponse.json({ error: "Saved QR code not found." }, { status: 404 });
  }

  revalidateQrTags(resolved.user.id);
  return NextResponse.json({ deleted: true, id: deleted.id });
}
