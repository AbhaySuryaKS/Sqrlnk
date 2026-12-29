import { connection } from "next/server";
import { createNeonAuth } from "@neondatabase/auth/next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";

export function isNeonAuthConfigured() {
  return Boolean(
    process.env.NEON_AUTH_BASE_URL &&
      process.env.NEON_AUTH_BASE_URL.trim() &&
      process.env.NEON_AUTH_COOKIE_SECRET &&
      process.env.NEON_AUTH_COOKIE_SECRET.trim().length >= 32
  );
}

let cachedAuth = null;

export function getNeonAuth() {
  if (!isNeonAuthConfigured()) {
    return null;
  }
  if (!cachedAuth) {
    cachedAuth = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL,
      cookies: {
        secret: process.env.NEON_AUTH_COOKIE_SECRET,
      },
    });
  }
  return cachedAuth;
}

/**
 * Retrieves the current Neon Auth session on the server.
 * Returns null if Neon Auth isn't configured or the user is signed out.
 */
export async function getAuthSession() {
  try {
    const auth = getNeonAuth();
    if (!auth) return null;
    const result = await auth.getSession();
    const sessionData = result?.data || result;
    if (!sessionData?.user?.id || !sessionData?.user?.email) {
      return null;
    }
    return sessionData;
  } catch {
    return null;
  }
}

let fallbackColumnEnsured = false;

async function ensureFallbackColumn() {
  if (fallbackColumnEnsured) return;
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS fallback_url TEXT`);
  fallbackColumnEnsured = true;
}

/**
 * Ensures the Neon Auth user exists in our public.users table and returns the row.
 */
export async function ensureAppUser(authUser) {
  if (!authUser?.email || !isDatabaseConfigured()) return null;

  await ensureFallbackColumn();

  const email = String(authUser.email).toLowerCase().trim();
  const providerId = String(authUser.id || email);
  const name = authUser.name || null;
  const avatarUrl = authUser.image || null;
  const provider = authUser.provider || "neon_auth";

  const existing = await queryOne(
    `SELECT id, email, name, avatar_url, provider, provider_id, plan,
            fallback_url, subscription_status, plan_expires_at, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );

  if (existing) {
    if (
      (name && existing.name !== name) ||
      (avatarUrl && existing.avatar_url !== avatarUrl)
    ) {
      const updated = await queryOne(
        `UPDATE users
         SET name = COALESCE($2, name),
             avatar_url = COALESCE($3, avatar_url),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, email, name, avatar_url, provider, provider_id, plan,
                   fallback_url, subscription_status, plan_expires_at, created_at, updated_at`,
        [existing.id, name, avatarUrl]
      );
      return updated || existing;
    }
    return existing;
  }

  return queryOne(
    `INSERT INTO users (email, name, avatar_url, provider, provider_id, plan)
     VALUES ($1, $2, $3, $4, $5, 'free')
     ON CONFLICT (email) DO UPDATE
       SET name = COALESCE(EXCLUDED.name, users.name),
           avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url),
           updated_at = CURRENT_TIMESTAMP
     RETURNING id, email, name, avatar_url, provider, provider_id, plan,
               fallback_url, subscription_status, plan_expires_at, created_at, updated_at`,
    [email, name, avatarUrl, provider, providerId]
  );
}

/**
 * Resolves the authenticated user from the Neon Auth session cookie.
 * Returns { user, authType: 'session' } or null.
 */
export async function resolveRequestUser() {
  await connection();
  if (!isDatabaseConfigured()) return null;

  const session = await getAuthSession();
  if (!session?.user) return null;

  const user = await ensureAppUser(session.user);
  if (!user) return null;

  return { user, authType: "session" };
}
