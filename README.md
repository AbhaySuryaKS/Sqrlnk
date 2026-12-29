# Sqrlnk

URL shortener, QR code generator, click analytics, and temporary text/file sharing built with Next.js App Router and Neon PostgreSQL.

## Features

### Public Tools (No Account Required)
- **URL Shortener** (`/`): Shorten `http://` and `https://` links with instant client-side QR preview and copy.
- **QR Generator** (`/qr`): Generate URL QR codes in the browser and download as PNG or SVG (supports transparent backgrounds and rounded dots).
- **Public Text & File Share** (`/share`, `/share/<slug>`):
  - Plain text up to 50,000 characters and up to 5 files (15 MB total / ZIP).
  - Custom share URLs, expiry sliders (1–24 hours, 1–7 days, or burn-after-reading 1-view self-destruct).
  - Optional read-only lock, password protection, view limits, client-side AES-256-GCM encryption, clipboard image paste, and voice memos.
- **Safe Link Preview** (`/preview`, `/<slug>+`): Inspect a short link's destination, status, and click count before redirecting.
- **Smart Routing Overview** (`/smart-routing`): Device, country, and A/B split routing documentation.

### Workspace Features (Signed-In Users)
- **Link Management** (`/dashboard`, `/dashboard/links/[id]`): Custom slugs, duplicate URL detection, pause/resume, scheduled activation (`starts_at`), expiry dates, max click limits, password protection, preview-first mode, iOS/Android/country routing, A/B split testing, OpenGraph overrides, built-in UTM builder with saved presets, and link health checks.
- **Click Analytics** (`/dashboard/analytics`, `/dashboard/links/[id]`): Total vs. unique visitors, time-series charts, referrer/device/OS/browser/country breakdowns, and CSV/JSON export.
- **Folders & Public Bundles** (`/dashboard/folders`, `/bundle/<slug>`): Group links, saved QR codes, and shares into folders, and publish any folder as a public link bundle.
- **Custom QR Studio & History** (`/qr`, `/dashboard/qr`): Wi-Fi, vCard, Event, Location, and UPI QR modes, custom colors, center logos, CTA frames, folder assignment, saved QR history, and batch QR ZIP export.
- **Shares History** (`/dashboard/shares`): Track active shares, filter/assign folders, copy links, and delete shares.
- **Two-Way Drop Room** (`/room`, `/room/<code>`): Ephemeral 24-hour rooms for sending and receiving text and files across devices.
- **Bio Link Page & Account Settings** (`/dashboard/settings`, `/bio/<handle>`): Email OTP verification, Google OAuth, custom `@handle`, bio link management, and custom 404 fallback URL.

## Tech Stack
- **Framework**: Next.js 16 (App Router, `'use cache'` with `cacheTag` / `revalidateTag`)
- **Database**: Neon PostgreSQL (`@neondatabase/serverless`)
- **Auth**: Better Auth (email/password with OTP verification + Google OAuth)
- **UI**: Tailwind CSS, Base UI primitives, Lucide icons

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env.local` (e.g. `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, optional Google OAuth and SMTP credentials).
3. Initialize the PostgreSQL schema:
   ```bash
   node scripts/init-db.mjs
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
