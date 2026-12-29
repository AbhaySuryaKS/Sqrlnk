import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { isDatabaseConfigured, query } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { formatShortUrl, getBaseUrl } from "@/lib/validators";
import { buildZipBuffer } from "@/lib/zip";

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
    const ids = Array.isArray(body?.ids) ? body.ids.slice(0, 50) : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: "Select at least one link." }, { status: 400 });
    }

    const links = await query(
      `SELECT id, slug, qr_fg_color, qr_bg_color
       FROM links
       WHERE user_id = $1 AND id = ANY($2::uuid[])`,
      [resolved.user.id, ids]
    );

    if (!links.length) {
      return NextResponse.json({ error: "No matching links found." }, { status: 404 });
    }

    const baseUrl = getBaseUrl(request);
    const entries = [];
    for (const link of links) {
      const shortUrl = formatShortUrl(link.slug, baseUrl);
      const pngBuffer = await QRCode.toBuffer(shortUrl, {
        type: "png",
        width: 320,
        margin: 2,
        color: {
          dark: link.qr_fg_color || "#000000",
          light: link.qr_bg_color || "#ffffff",
        },
      });
      entries.push({
        name: `sqrlnk-${link.slug}.png`,
        data: pngBuffer,
      });
    }

    const zipBuffer = buildZipBuffer(entries);
    return new NextResponse(zipBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="sqrlnk-qrs.zip"',
        "Content-Length": String(zipBuffer.length),
      },
    });
  } catch (err) {
    console.error("Batch QR zip error:", err);
    return NextResponse.json({ error: "Failed to generate QR ZIP." }, { status: 500 });
  }
}
