import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { validateSafeHttpUrl } from "@/lib/validators";
import { ensureUserBioPage, isValidHandle, normalizeHandle } from "@/lib/bio";
import { revalidateBioTags } from "@/lib/cached-data";

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const bio = await ensureUserBioPage(resolved.user);
  return NextResponse.json({ bio: bio || null });
}

export async function PUT(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const existing = await ensureUserBioPage(resolved.user);
    if (!existing) {
      return NextResponse.json({ error: "Could not initialize bio page." }, { status: 500 });
    }

    const handle =
      body?.handle !== undefined
        ? normalizeHandle(body.handle)
        : existing?.handle || "";

    if (!isValidHandle(handle)) {
      return NextResponse.json(
        { error: "Handle must be 3–40 characters (letters, numbers, hyphens, underscores)." },
        { status: 400 }
      );
    }

    const displayName =
      body?.display_name !== undefined
        ? body.display_name
          ? String(body.display_name).trim().slice(0, 120)
          : null
        : existing?.display_name ?? null;

    const bioText =
      body?.bio !== undefined
        ? body.bio
          ? String(body.bio).trim().slice(0, 400)
          : null
        : existing?.bio ?? null;

    const avatarUrl =
      body?.avatar_url !== undefined
        ? body.avatar_url
          ? String(body.avatar_url).trim()
          : null
        : existing?.avatar_url ?? null;

    if (avatarUrl && !validateSafeHttpUrl(avatarUrl).valid) {
      return NextResponse.json({ error: "Avatar URL must be http:// or https://." }, { status: 400 });
    }

    const rawLinks = Array.isArray(body?.links) ? body.links : existing?.links || [];
    const safeLinks = [];
    for (const item of rawLinks.slice(0, 25)) {
      const check = validateSafeHttpUrl(item?.url || "");
      if (!check.valid) continue;
      safeLinks.push({
        label: String(item?.label || check.url).trim().slice(0, 80),
        url: check.url,
      });
    }

    const saved = await queryOne(
      `UPDATE bio_pages
       SET handle = $1, display_name = $2, bio = $3, avatar_url = $4,
           links = $5::jsonb, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND user_id = $7
       RETURNING id, handle, display_name, bio, avatar_url, theme, links, created_at, updated_at`,
      [handle, displayName, bioText, avatarUrl, JSON.stringify(safeLinks), existing.id, resolved.user.id]
    );

    revalidateBioTags(saved.handle, existing.handle);
    return NextResponse.json({ bio: saved });
  } catch (err) {
    if (err?.code === "23505") {
      return NextResponse.json({ error: "That bio handle is already taken." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to save bio page." }, { status: 500 });
  }
}
