import { NextResponse } from "next/server";
import { connection } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { isNeonAuthConfigured, resolveRequestUser } from "@/lib/auth/server";
import { getPlanLimits, validateSafeHttpUrl } from "@/lib/validators";
import { ensureUserBioPage, isValidHandle, normalizeHandle } from "@/lib/bio";
import { revalidateBioTags } from "@/lib/cached-data";

export async function GET(request) {
  await connection();
  const config = {
    databaseConfigured: isDatabaseConfigured(),
    neonAuthConfigured: isNeonAuthConfigured(),
  };

  if (!config.databaseConfigured) {
    return NextResponse.json({ user: null, config });
  }

  try {
    const resolved = await resolveRequestUser(request);
    if (!resolved || resolved.error) {
      return NextResponse.json({ user: null, config });
    }
    return NextResponse.json({
      user: resolved.user,
      limits: getPlanLimits(resolved.user.plan),
      config,
    });
  } catch {
    return NextResponse.json({ user: null, config });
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
    const body = await request.json();
    const bioPage = await ensureUserBioPage(resolved.user);
    if (!bioPage) {
      return NextResponse.json({ error: "Could not initialize user profile." }, { status: 500 });
    }

    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS fallback_url TEXT`);

    let fallbackUrl = resolved.user.fallback_url || null;
    if (body?.fallback_url !== undefined) {
      const rawFallback = String(body.fallback_url || "").trim();
      if (!rawFallback) {
        fallbackUrl = null;
      } else {
        const check = validateSafeHttpUrl(rawFallback);
        if (!check.valid) {
          return NextResponse.json(
            { error: "Fallback URL must start with http:// or https://." },
            { status: 400 }
          );
        }
        fallbackUrl = check.url;
      }
    }

    const handle =
      body?.handle !== undefined
        ? normalizeHandle(body.handle)
        : bioPage?.handle || "";

    if (!isValidHandle(handle)) {
      return NextResponse.json(
        { error: "Handle must be 3–40 characters (letters, numbers, hyphens, underscores)." },
        { status: 400 }
      );
    }

    const displayName =
      body?.display_name !== undefined
        ? String(body.display_name || "").trim().slice(0, 120)
        : bioPage?.display_name || "";

    if (!displayName) {
      return NextResponse.json(
        { error: "Display name cannot be empty." },
        { status: 400 }
      );
    }

    const updatedBio = await queryOne(
      `UPDATE bio_pages
       SET handle = $1, display_name = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND user_id = $4
       RETURNING id, handle, display_name, bio, avatar_url, theme, links, created_at, updated_at`,
      [handle, displayName, bioPage.id, resolved.user.id]
    );

    const updatedUser = await queryOne(
      `UPDATE users
       SET name = $1, fallback_url = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING id, email, name, avatar_url, provider, provider_id, plan,
                 fallback_url, subscription_status, plan_expires_at, created_at, updated_at`,
      [displayName, fallbackUrl, resolved.user.id]
    );

    revalidateBioTags(updatedBio?.handle, bioPage?.handle);

    return NextResponse.json({
      user: updatedUser || resolved.user,
      bio: updatedBio,
    });
  } catch (err) {
    if (err?.code === "23505") {
      return NextResponse.json(
        { error: "That handle is already taken. Please choose another." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Could not update profile." },
      { status: 500 }
    );
  }
}
