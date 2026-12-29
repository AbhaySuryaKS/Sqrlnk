import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { ensureShareTables } from "@/lib/share-db";
import { verifyShareAccessToken } from "@/lib/share-token";

export async function GET(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    await ensureShareTables();
    const { slug: rawSlug, fileId } = await params;
    const slug = decodeURIComponent(rawSlug || "").trim();

    const share = await queryOne(
      `SELECT id, password_hash, expires_at FROM public_shares WHERE slug = $1`,
      [slug]
    );
    if (!share) {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }
    if (share.expires_at && new Date(share.expires_at) <= new Date()) {
      await query(`DELETE FROM public_shares WHERE id = $1`, [share.id]);
      return NextResponse.json({ error: "This share has expired and been removed." }, { status: 410 });
    }
    if (share.password_hash) {
      const { searchParams } = new URL(request.url);
      if (!verifyShareAccessToken(searchParams.get("token"), share.id)) {
        return NextResponse.json({ error: "Password unlock required." }, { status: 401 });
      }
    }

    const file = await queryOne(
      `SELECT filename, mime_type, content
       FROM public_share_files
       WHERE id = $1 AND share_id = $2`,
      [fileId, share.id]
    );
    if (!file) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const buf = Buffer.isBuffer(file.content)
      ? file.content
      : Buffer.from(file.content);

    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": file.mime_type || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(file.filename)}"`,
        "Content-Length": String(buf.length),
      },
    });
  } catch (err) {
    console.error("GET /api/share/[slug]/files/[fileId] error:", err);
    return NextResponse.json({ error: "Failed to download file." }, { status: 500 });
  }
}
