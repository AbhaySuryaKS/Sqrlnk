import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import {
  extractClientIp,
  generateSlug,
  hashPassword,
} from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  ensureLinksPreviewColumn,
  getCachedUserLinks,
  revalidateLinkTags,
} from "@/lib/cached-data";
import {
  createLinkSchema,
  formatShortUrl,
  getBaseUrl,
  getPlanLimits,
  validateSlug,
} from "@/lib/validators";

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured. Add DATABASE_URL to .env.local." },
      { status: 503 }
    );
  }

  const resolved = await resolveRequestUser(request);
  if (resolved?.error) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status || 401 });
  }
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const folderId = (searchParams.get("folder_id") || "").trim();
    const status = (searchParams.get("status") || "all").trim();

    const rows = await getCachedUserLinks(resolved.user.id, {
      search,
      folderId,
      status,
    });

    const baseUrl = getBaseUrl(request);
    const links = rows.map((row) => ({
      ...row,
      click_count: Number(row.click_count) || 0,
      short_url: formatShortUrl(row.slug, baseUrl),
    }));

    return NextResponse.json({ links });
  } catch (err) {
    console.error("GET /api/links error:", err);
    return NextResponse.json({ error: "Failed to load links." }, { status: 500 });
  }
}

export async function POST(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured. Add DATABASE_URL to .env.local." },
      { status: 503 }
    );
  }

  let resolved = null;
  try {
    resolved = await resolveRequestUser(request);
  } catch {
    resolved = null;
  }

  if (resolved?.error) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status || 401 });
  }

  const user = resolved?.user || null;
  const limits = getPlanLimits(user ? user.plan : "guest");

  // Rate limiting (10/day for guests, higher for authenticated)
  const ip = extractClientIp(request);
  const rlIdentifier = user ? `create:user:${user.id}` : `create:guest:${ip}`;
  const rateLimit = await checkRateLimit(rlIdentifier, limits.linksPerDay, 86400);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: user
          ? `Daily link creation limit reached (${limits.linksPerDay}/day).`
          : "Guest limit reached (10 links/day). Sign in for higher limits and custom slugs.",
        rateLimit,
      },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createLinkSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues?.[0]?.message || "Invalid input.";
      return NextResponse.json({ error: firstIssue, rateLimit }, { status: 400 });
    }

    const input = parsed.data;

    await ensureLinksPreviewColumn();

    // Duplicate link detection for signed-in users (unless force=true)
    if (user && !input.force) {
      const existingDup = await queryOne(
        `SELECT id, slug, destination_url, title
         FROM links
         WHERE user_id = $1 AND destination_url = $2
         ORDER BY created_at DESC
         LIMIT 1`,
        [user.id, input.destination_url]
      );
      if (existingDup) {
        const baseUrl = getBaseUrl(request);
        return NextResponse.json(
          {
            duplicate: true,
            error: "You already shortened this URL.",
            existingLink: {
              ...existingDup,
              short_url: formatShortUrl(existingDup.slug, baseUrl),
            },
            rateLimit,
          },
          { status: 409 }
        );
      }
    }

    // Determine slug
    let slug = "";
    if (input.slug) {
      if (!user) {
        return NextResponse.json(
          { error: "Sign in to create custom slugs.", rateLimit },
          { status: 403 }
        );
      }
      const slugCheck = validateSlug(input.slug);
      if (!slugCheck.valid) {
        return NextResponse.json({ error: slugCheck.error, rateLimit }, { status: 400 });
      }
      slug = slugCheck.slug;

      // Check reserved_slugs table in Postgres
      const reserved = await queryOne(
        `SELECT slug, reason FROM reserved_slugs WHERE slug = $1`,
        [slug]
      );
      if (reserved) {
        return NextResponse.json(
          { error: `The slug "${slug}" is reserved (${reserved.reason || "app route"}).`, rateLimit },
          { status: 400 }
        );
      }

      const taken = await queryOne(`SELECT id FROM links WHERE slug = $1`, [slug]);
      if (taken) {
        return NextResponse.json(
          { error: `The slug "${slug}" is already taken.`, rateLimit },
          { status: 409 }
        );
      }
    } else {
      // Auto-generate unique slug
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = generateSlug(attempt >= 4 ? 8 : 6);
        const exists = await queryOne(
          `SELECT 1 FROM links WHERE slug = $1
           UNION ALL
           SELECT 1 FROM reserved_slugs WHERE slug = $1
           LIMIT 1`,
          [candidate]
        );
        if (!exists) {
          slug = candidate;
          break;
        }
      }
      if (!slug) {
        return NextResponse.json(
          { error: "Could not allocate a unique slug. Please try again.", rateLimit },
          { status: 500 }
        );
      }
    }

    // Authenticated-only fields
    const folderId = user && input.folder_id ? input.folder_id : null;
    if (folderId) {
      const folderRow = await queryOne(
        `SELECT id FROM folders WHERE id = $1 AND user_id = $2`,
        [folderId, user.id]
      );
      if (!folderRow) {
        return NextResponse.json({ error: "Selected folder not found.", rateLimit }, { status: 400 });
      }
    }

    let startsAt = null;
    if (user && input.starts_at) {
      const sd = new Date(input.starts_at);
      if (Number.isNaN(sd.getTime())) {
        return NextResponse.json({ error: "Invalid start date.", rateLimit }, { status: 400 });
      }
      startsAt = sd.toISOString();
    }

    let expiresAt = null;
    if (user && input.expires_at) {
      const d = new Date(input.expires_at);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid expiration date.", rateLimit }, { status: 400 });
      }
      expiresAt = d.toISOString();
    }

    const passwordHash =
      user && input.password && input.password.trim()
        ? await hashPassword(input.password.trim())
        : null;

    const inserted = await queryOne(
      `INSERT INTO links (
         user_id, folder_id, slug, destination_url, title,
         password_hash, starts_at, expires_at, max_clicks,
         ios_url, android_url, og_title, og_description, og_image,
         qr_fg_color, qr_bg_color, qr_logo_url,
         ab_test_url, ab_split_percent, preview_first
       ) VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9,
         $10, $11, $12, $13, $14,
         $15, $16, $17,
         $18, $19, $20
       )
       RETURNING id, user_id, folder_id, slug, destination_url, title, is_active, preview_first,
                 (password_hash IS NOT NULL) AS is_password_protected,
                 starts_at, expires_at, max_clicks, click_count,
                 ios_url, android_url, og_title, og_description, og_image,
                 qr_fg_color, qr_bg_color, qr_logo_url,
                 ab_test_url, ab_split_percent, created_at, updated_at`,
      [
        user ? user.id : null,
        folderId,
        slug,
        input.destination_url,
        user ? input.title || null : null,
        passwordHash,
        startsAt,
        expiresAt,
        user ? input.max_clicks || null : null,
        user ? input.ios_url || null : null,
        user ? input.android_url || null : null,
        user ? input.og_title || null : null,
        user ? input.og_description || null : null,
        user ? input.og_image || null : null,
        user ? input.qr_fg_color || "#000000" : "#000000",
        user ? input.qr_bg_color || "#ffffff" : "#ffffff",
        user ? input.qr_logo_url || null : null,
        user ? input.ab_test_url || null : null,
        user && input.ab_test_url ? input.ab_split_percent || 50 : 50,
        user ? Boolean(input.preview_first) : false,
      ]
    );

    revalidateLinkTags(inserted.slug, null, user?.id);

    const baseUrl = getBaseUrl(request);
    return NextResponse.json(
      {
        link: {
          ...inserted,
          click_count: Number(inserted.click_count) || 0,
          short_url: formatShortUrl(inserted.slug, baseUrl),
        },
        rateLimit,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/links error:", err);
    return NextResponse.json(
      { error: "Failed to create short link.", rateLimit },
      { status: 500 }
    );
  }
}
