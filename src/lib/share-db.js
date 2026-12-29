import { query } from "@/db";

export const SHARE_LIMITS = {
  maxTextChars: 50000,
  maxFiles: 5,
  maxTotalBytes: 15 * 1024 * 1024, // 15 MB total / ZIP size
};

export async function ensureShareTables() {
  await query(`
    CREATE TABLE IF NOT EXISTS public_shares (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      folder_id UUID REFERENCES folders(id) ON DELETE SET NULL,
      slug VARCHAR(32) UNIQUE NOT NULL,
      type VARCHAR(16) NOT NULL,
      title VARCHAR(160),
      text_content TEXT,
      content_mode VARCHAR(16) NOT NULL DEFAULT 'plain',
      code_language VARCHAR(32),
      is_read_only BOOLEAN NOT NULL DEFAULT TRUE,
      password_hash VARCHAR(255),
      burn_after_reading BOOLEAN NOT NULL DEFAULT FALSE,
      is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
      total_size_bytes INTEGER NOT NULL DEFAULT 0,
      file_count INTEGER NOT NULL DEFAULT 0,
      view_count INTEGER NOT NULL DEFAULT 0,
      max_views INTEGER,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Ensure new columns exist on already-initialized databases
  await query(`
    ALTER TABLE public_shares
    ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS folder_id UUID REFERENCES folders(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS content_mode VARCHAR(16) NOT NULL DEFAULT 'plain',
    ADD COLUMN IF NOT EXISTS code_language VARCHAR(32),
    ADD COLUMN IF NOT EXISTS is_read_only BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255),
    ADD COLUMN IF NOT EXISTS burn_after_reading BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS max_views INTEGER
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS public_share_files (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      share_id UUID NOT NULL REFERENCES public_shares(id) ON DELETE CASCADE,
      filename VARCHAR(255) NOT NULL,
      mime_type VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream',
      size_bytes INTEGER NOT NULL,
      content BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS public_share_views (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      share_id UUID NOT NULL REFERENCES public_shares(id) ON DELETE CASCADE,
      viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      ip_hash VARCHAR(64),
      referrer TEXT,
      device_type VARCHAR(50),
      os VARCHAR(50),
      browser VARCHAR(50),
      country VARCHAR(2)
    )
  `);
}

export function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}
