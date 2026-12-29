import { NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { validateSafeHttpUrl } from "@/lib/validators";
import { revalidateLinkTags } from "@/lib/cached-data";

async function probeUrl(rawUrl) {
  const check = validateSafeHttpUrl(rawUrl);
  if (!check.valid) return 0;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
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
      }).catch(() => null);
    }
    clearTimeout(timer);
    return res?.status || 0;
  } catch {
    return 0;
  }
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
    const links = await query(
      `SELECT id, slug, destination_url
       FROM links
       WHERE user_id = $1 AND is_active = TRUE
       ORDER BY created_at DESC
       LIMIT 25`,
      [resolved.user.id]
    );

    let brokenCount = 0;
    await Promise.all(
      links.map(async (link) => {
        const status = await probeUrl(link.destination_url);
        if (status === 0 || status >= 400) brokenCount++;
        await query(
          `UPDATE links
           SET last_health_status = $1,
               last_health_checked_at = CURRENT_TIMESTAMP
           WHERE id = $2 AND user_id = $3`,
          [status, link.id, resolved.user.id]
        );
      })
    );

    revalidateLinkTags(null, null, resolved.user.id);
    return NextResponse.json({
      checked: links.length,
      broken: brokenCount,
    });
  } catch (err) {
    console.error("Bulk health check error:", err);
    return NextResponse.json({ error: "Bulk health check failed." }, { status: 500 });
  }
}
