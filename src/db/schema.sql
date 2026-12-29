-- Sqrlnk PostgreSQL Schema (Neon Postgres)
-- Run this against your Neon database or execute: node scripts/init-db.mjs

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users (synced with Neon Auth)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  avatar_url TEXT,
  provider VARCHAR(50) NOT NULL DEFAULT 'email',
  provider_id VARCHAR(255) NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  fallback_url TEXT,
  billing_customer_id TEXT,
  subscription_status TEXT DEFAULT 'inactive',
  plan_expires_at TIMESTAMPTZ,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Folders
CREATE TABLE IF NOT EXISTS folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  color VARCHAR(7) DEFAULT '#18181b',
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  bundle_slug VARCHAR(64) UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Custom Branded Domains
CREATE TABLE IF NOT EXISTS custom_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domain TEXT UNIQUE NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  verification_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Bio Link / Mini Landing Pages
CREATE TABLE IF NOT EXISTS bio_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  handle TEXT UNIQUE NOT NULL,
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  theme TEXT DEFAULT 'light',
  links JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Saved QR Codes
CREATE TABLE IF NOT EXISTS saved_qrs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL,
  target_url TEXT NOT NULL,
  fg_color VARCHAR(16) NOT NULL DEFAULT '#000000',
  bg_color VARCHAR(16) NOT NULL DEFAULT '#ffffff',
  ecc VARCHAR(2) NOT NULL DEFAULT 'M',
  size INTEGER NOT NULL DEFAULT 240,
  frame_text VARCHAR(40),
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Public Text & File Shares
CREATE TABLE IF NOT EXISTS public_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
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
);

CREATE TABLE IF NOT EXISTS public_share_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  share_id UUID NOT NULL REFERENCES public_shares(id) ON DELETE CASCADE,
  filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL,
  content BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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
);

-- UTM Presets
CREATE TABLE IF NOT EXISTS utm_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  utm_source VARCHAR(120),
  utm_medium VARCHAR(120),
  utm_campaign VARCHAR(120),
  utm_term VARCHAR(120),
  utm_content VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Two-Way Drop Rooms
CREATE TABLE IF NOT EXISTS drop_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(24) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drop_room_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES drop_rooms(id) ON DELETE CASCADE,
  kind VARCHAR(16) NOT NULL,
  text_content TEXT,
  filename VARCHAR(255),
  mime_type VARCHAR(128),
  size_bytes INTEGER NOT NULL DEFAULT 0,
  content BYTEA,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Links
CREATE TABLE IF NOT EXISTS links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  folder_id UUID REFERENCES folders(id) ON DELETE SET NULL,
  domain_id UUID REFERENCES custom_domains(id) ON DELETE SET NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  destination_url TEXT NOT NULL,
  title VARCHAR(255),
  is_active BOOLEAN DEFAULT TRUE,
  preview_first BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash VARCHAR(255),
  starts_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  max_clicks INTEGER,
  click_count INTEGER DEFAULT 0,
  ios_url TEXT,
  android_url TEXT,
  og_title VARCHAR(255),
  og_description TEXT,
  og_image TEXT,
  qr_fg_color VARCHAR(16) DEFAULT '#000000',
  qr_bg_color VARCHAR(16) DEFAULT '#ffffff',
  qr_logo_url TEXT,
  ab_test_url TEXT,
  ab_split_percent INT DEFAULT 50,
  geo_targets JSONB,
  last_health_status INT,
  last_health_checked_at TIMESTAMPTZ,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Click Events
CREATE TABLE IF NOT EXISTS click_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  clicked_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  ip_hash VARCHAR(64),
  referrer TEXT,
  user_agent TEXT,
  country VARCHAR(2),
  device_type VARCHAR(50),
  os VARCHAR(50),
  browser VARCHAR(50)
);

-- Reserved Slugs
CREATE TABLE IF NOT EXISTS reserved_slugs (
  slug VARCHAR(100) PRIMARY KEY,
  reason VARCHAR(255)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_links_slug ON links(slug);
CREATE INDEX IF NOT EXISTS idx_links_user_id ON links(user_id);
CREATE INDEX IF NOT EXISTS idx_links_folder_id ON links(folder_id);
CREATE INDEX IF NOT EXISTS idx_click_events_link_id_clicked_at ON click_events(link_id, clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_folders_user_id ON folders(user_id);

-- Seed reserved slugs matching Sqrlnk application routes
INSERT INTO reserved_slugs (slug, reason) VALUES
  ('api', 'System API route'),
  ('auth', 'Authentication route'),
  ('login', 'Sign in page'),
  ('signin', 'Sign in alias'),
  ('signup', 'Create account page'),
  ('register', 'Create account alias'),
  ('logout', 'Sign out route'),
  ('forgot-password', 'Password reset request page'),
  ('reset-password', 'Password reset page'),
  ('dashboard', 'User dashboard'),
  ('settings', 'Account settings'),
  ('admin', 'Administration route'),
  ('pricing', 'Pricing page'),
  ('qr', 'QR generator page'),
  ('preview', 'Link preview page'),
  ('analytics', 'Analytics page'),
  ('utm-builder', 'UTM parameter builder'),
  ('smart-routing', 'Smart device routing page'),
  ('docs', 'API documentation'),
  ('bio', 'Bio link pages'),
  ('unlock', 'Password-protected link prompt'),
  ('health', 'Health check route'),
  ('status', 'Status route'),
  ('r', 'Redirect handler route'),
  ('terms', 'Terms of service'),
  ('privacy', 'Privacy policy'),
  ('about', 'About page'),
  ('support', 'Support page'),
  ('help', 'Help center'),
  ('blog', 'Blog route'),
  ('robots.txt', 'Crawler config'),
  ('sitemap.xml', 'Sitemap'),
  ('favicon.ico', 'Favicon'),
  ('_next', 'Next.js internals'),
  ('static', 'Static assets')
ON CONFLICT (slug) DO NOTHING;
