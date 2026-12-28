import { NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { escapeCsvCell } from "@/lib/analytics";
import { formatShortUrl, getBaseUrl } from "@/lib/validators";

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const rows = await query(
      `SELECT l.slug, l.destination_url, l.title, f.name AS folder_name,
              l.is_active, l.click_count, l.expires_at, l.max_clicks, l.created_at
       FROM links l
       LEFT JOIN folders f ON f.id = l.folder_id
       WHERE l.user_id = $1
       ORDER BY l.created_at DESC`,
      [resolved.user.id]
    );

    const baseUrl = getBaseUrl(request);
    const header = [
      "short_url",
      "slug",
      "destination_url",
      "title",
      "folder",
      "is_active",
      "click_count",
      "expires_at",
      "max_clicks",
      "created_at",
    ].join(",");

    const lines = rows.map((r) =>
      [
        formatShortUrl(r.slug, baseUrl),
        r.slug,
        r.destination_url,
        r.title || "",
        r.folder_name || "",
        r.is_active ? "true" : "false",
        r.click_count || 0,
        r.expires_at || "",
        r.max_clicks || "",
        r.created_at || "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    const csv = [header, ...lines].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="sqrlnk-links-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    console.error("CSV export error:", err);
    return NextResponse.json({ error: "Failed to export CSV." }, { status: 500 });
  }
}
