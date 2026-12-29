import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { generateSlug } from "@/lib/crypto";
import { revalidateLinkTags } from "@/lib/cached-data";
import {
  formatShortUrl,
  getBaseUrl,
  validateSafeHttpUrl,
  validateSlug,
} from "@/lib/validators";

export async function POST(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const resolved = await resolveRequestUser(request);
  if (resolved?.error) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status || 401 });
  }
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const rows = Array.isArray(body?.links) ? body.links : [];
    if (rows.length === 0) {
      return NextResponse.json({ error: "No links provided." }, { status: 400 });
    }
    if (rows.length > 100) {
      return NextResponse.json(
        { error: "Maximum 100 links per bulk upload." },
        { status: 400 }
      );
    }

    const baseUrl = getBaseUrl(request);
    const created = [];
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] || {};
      const urlCheck = validateSafeHttpUrl(row.destination_url || row.url || "");
      if (!urlCheck.valid) {
        errors.push({ row: i + 1, error: urlCheck.error });
        continue;
      }

      let slug = "";
      if (row.slug && String(row.slug).trim()) {
        const sc = validateSlug(String(row.slug));
        if (!sc.valid) {
          errors.push({ row: i + 1, error: sc.error });
          continue;
        }
        const conflict = await queryOne(
          `SELECT 1 FROM links WHERE slug = $1 UNION ALL SELECT 1 FROM reserved_slugs WHERE slug = $1 LIMIT 1`,
          [sc.slug]
        );
        if (conflict) {
          errors.push({ row: i + 1, error: `Slug "${sc.slug}" is unavailable.` });
          continue;
        }
        slug = sc.slug;
      } else {
        for (let attempt = 0; attempt < 6; attempt++) {
          const candidate = generateSlug(6);
          const exists = await queryOne(
            `SELECT 1 FROM links WHERE slug = $1 UNION ALL SELECT 1 FROM reserved_slugs WHERE slug = $1 LIMIT 1`,
            [candidate]
          );
          if (!exists) {
            slug = candidate;
            break;
          }
        }
      }

      if (!slug) {
        errors.push({ row: i + 1, error: "Could not allocate unique slug." });
        continue;
      }

      const inserted = await queryOne(
        `INSERT INTO links (user_id, slug, destination_url, title)
         VALUES ($1, $2, $3, $4)
         RETURNING id, slug, destination_url, title, is_active, click_count, created_at`,
        [resolved.user.id, slug, urlCheck.url, row.title ? String(row.title).slice(0, 255) : null]
      );

      created.push({
        ...inserted,
        short_url: formatShortUrl(inserted.slug, baseUrl),
      });
    }

    if (created.length > 0) {
      revalidateLinkTags(null, null, resolved.user.id);
    }

    return NextResponse.json({ created, errors }, { status: 201 });
  } catch (err) {
    console.error("Bulk upload error:", err);
    return NextResponse.json({ error: "Bulk creation failed." }, { status: 500 });
  }
}
