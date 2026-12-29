import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { ensureShareTables } from "@/lib/share-db";
import { verifyShareAccessToken } from "@/lib/share-token";
import { buildZipBuffer } from "@/lib/zip";

export async function GET(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    await ensureShareTables();
    const { slug: rawSlug } = await params;
    const slug = decodeURIComponent(rawSlug || "").trim();

    const share = await queryOne(
      `SELECT id, slug, title, password_hash, expires_at FROM public_shares WHERE slug = $1`,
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

    const files = await query(
      `SELECT filename, content
       FROM public_share_files
       WHERE share_id = $1
       ORDER BY created_at ASC`,
      [share.id]
    );

    if (!files.length) {
      return NextResponse.json({ error: "No files in this share." }, { status: 404 });
    }

    const zipBuffer = buildZipBuffer(
      files.map((f) => ({
        name: f.filename,
        data: Buffer.isBuffer(f.content) ? f.content : Buffer.from(f.content),
      }))
    );

    const zipName = `sqrlnk-${share.slug}.zip`;
    return new NextResponse(zipBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipName}"`,
        "Content-Length": String(zipBuffer.length),
      },
    });
  } catch (err) {
    console.error("GET /api/share/[slug]/zip error:", err);
    return NextResponse.json({ error: "Failed to create zip archive." }, { status: 500 });
  }
}
