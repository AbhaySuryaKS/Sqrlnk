import crypto from "crypto";
import { queryOne } from "@/db";

const HANDLE_REGEX = /^[a-z0-9][a-z0-9-_]{1,38}[a-z0-9]$/;

export function normalizeHandle(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "");
}

export function isValidHandle(handle) {
  return HANDLE_REGEX.test(handle);
}

export function slugifyHandle(name) {
  const cleaned = String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

  if (cleaned.length >= 3 && HANDLE_REGEX.test(cleaned)) {
    return cleaned;
  }
  return null;
}

function randomSuffix(length = 4) {
  return crypto.randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length);
}

export function generateRandomHandle() {
  return `user-${randomSuffix(6)}`;
}

export function generateRandomDisplayName() {
  return `Creator ${randomSuffix(4).toUpperCase()}`;
}

/**
 * Ensures the user has a bio_pages row with an initial handle and display_name.
 * Uses user.name (e.g. from Google/Gmail login) if available; otherwise generates
 * a random handle and display name.
 */
export async function ensureUserBioPage(user) {
  if (!user?.id) return null;

  const existing = await queryOne(
    `SELECT id, handle, display_name, bio, avatar_url, theme, links, created_at, updated_at
     FROM bio_pages
     WHERE user_id = $1
     LIMIT 1`,
    [user.id]
  );
  if (existing) return existing;

  const hasName = Boolean(user.name && String(user.name).trim());
  const baseHandle = hasName ? slugifyHandle(user.name) : null;
  const displayName = hasName
    ? String(user.name).trim().slice(0, 120)
    : generateRandomDisplayName();

  // Try baseHandle first, then baseHandle + random suffix, then random handle
  const candidates = [];
  if (baseHandle) {
    candidates.push(baseHandle);
    candidates.push(`${baseHandle.slice(0, 32)}-${randomSuffix(4)}`);
  }
  candidates.push(generateRandomHandle());
  candidates.push(generateRandomHandle());

  for (const candidate of candidates) {
    if (!isValidHandle(candidate)) continue;
    try {
      const inserted = await queryOne(
        `INSERT INTO bio_pages (user_id, handle, display_name, avatar_url, links)
         VALUES ($1, $2, $3, $4, '[]'::jsonb)
         RETURNING id, handle, display_name, bio, avatar_url, theme, links, created_at, updated_at`,
        [user.id, candidate, displayName, user.avatar_url || null]
      );
      if (inserted) return inserted;
    } catch (err) {
      if (err?.code === "23505") continue; // handle collision, try next candidate
      throw err;
    }
  }

  return null;
}
