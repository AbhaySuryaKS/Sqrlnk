import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { validateSafeHttpUrl } from "@/lib/validators";
import { revalidateLinkTags } from "@/lib/cached-data";

export async function POST(request, { params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await params;
  try {
    const link = await queryOne(
      `SELECT id, destination_url FROM links WHERE id = $1 AND user_id = $2`,
      [id, resolved.user.id]
    );
    if (!link) {
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    }

    const check = validateSafeHttpUrl(link.destination_url);
    if (!check.valid) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    let statusCode = 0;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      let res = await fetch(check.url, {
        method: "HEAD",
        redirect: "follow",
        signal: controller.signal,
      }).catch(() => null);
      if (!res || res.status === 405) {
        res = await fetch(check.url, {
          method: "GET",
          redirect: "follow",
          signal: controller.signal,
        });
      }
      clearTimeout(timer);
      statusCode = res?.status || 0;
    } catch {
      statusCode = 0;
    }

    const updated = await queryOne(
      `UPDATE links
       SET last_health_status = $1,
           last_health_checked_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND user_id = $3
       RETURNING id, last_health_status, last_health_checked_at`,
      [statusCode, id, resolved.user.id]
    );

    revalidateLinkTags(null, null, resolved.user.id);
    return NextResponse.json({ health: updated });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json({ error: "Health check failed." }, { status: 500 });
  }
}
