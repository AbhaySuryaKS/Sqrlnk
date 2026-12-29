import { z } from "zod";

export const APP_NAME = "Sqrlnk";
export const APP_TAGLINE = "Shorten long links. Share clean.";

export const RESERVED_SLUGS_FALLBACK = new Set([
  "api",
  "auth",
  "login",
  "signin",
  "signup",
  "register",
  "logout",
  "forgot-password",
  "reset-password",
  "dashboard",
  "settings",
  "admin",
  "pricing",
  "qr",
  "preview",
  "share",
  "room",
  "bundle",
  "analytics",
  "utm-builder",
  "smart-routing",
  "docs",
  "bio",
  "unlock",
  "health",
  "status",
  "r",
  "terms",
  "privacy",
  "about",
  "support",
  "help",
  "blog",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "_next",
  "static",
]);

export const PLAN_LIMITS = {
  guest: {
    label: "Guest",
    linksPerDay: 10,
    maxActiveLinks: 0,
    maxFolders: 0,
    analyticsDays: 0,
    maxCustomDomains: 0,
    customSlugs: false,
    customQr: false,
    passwordProtection: false,
    deviceRouting: false,
    bulkCsv: false,
  },
  free: {
    label: "Free",
    linksPerDay: 50,
    maxActiveLinks: 50,
    maxFolders: 3,
    analyticsDays: 7,
    maxCustomDomains: 0,
    customSlugs: true,
    customQr: true,
    passwordProtection: true,
    deviceRouting: true,
    bulkCsv: true,
  },
  pro: {
    label: "Pro",
    linksPerDay: 1000,
    maxActiveLinks: 1000,
    maxFolders: 50,
    analyticsDays: 365,
    maxCustomDomains: 3,
    customSlugs: true,
    customQr: true,
    passwordProtection: true,
    deviceRouting: true,
    bulkCsv: true,
  },
  business: {
    label: "Business",
    linksPerDay: 50000,
    maxActiveLinks: Infinity,
    maxFolders: Infinity,
    analyticsDays: 3650,
    maxCustomDomains: 15,
    customSlugs: true,
    customQr: true,
    passwordProtection: true,
    deviceRouting: true,
    bulkCsv: true,
  },
};

export function getPlanLimits(plan) {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.free;
}

/**
 * Strict protocol validation: accepts ONLY http:// and https:// URLs.
 * Rejects javascript:, data:, vbscript:, file:, etc.
 */
export function validateSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "URL is required." };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: "URL is required." };
  }

  // Explicitly block dangerous URI schemes even with leading whitespace/control chars
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:") ||
    lower.startsWith("blob:")
  ) {
    return {
      valid: false,
      error: "Only http:// and https:// URLs are allowed.",
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: "Enter a valid URL starting with http:// or https://.",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      valid: false,
      error: "Only http:// and https:// URLs are allowed.",
    };
  }

  if (!parsed.hostname) {
    return { valid: false, error: "URL must include a valid domain." };
  }

  return { valid: true, url: parsed.toString() };
}

export function normalizeSlug(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "")
    .slice(0, 100);
}

export function validateSlug(raw) {
  if (!raw || typeof raw !== "string") {
    return { valid: false, error: "Slug is required." };
  }
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 2 || trimmed.length > 64) {
    return {
      valid: false,
      error: "Custom slug must be between 2 and 64 characters.",
    };
  }
  if (!/^[a-z0-9][a-z0-9-_]*[a-z0-9]$/.test(trimmed) && !/^[a-z0-9]{2}$/.test(trimmed)) {
    return {
      valid: false,
      error: "Use lowercase letters, numbers, hyphens, or underscores.",
    };
  }
  if (RESERVED_SLUGS_FALLBACK.has(trimmed)) {
    return {
      valid: false,
      error: `The slug "${trimmed}" is reserved for application routes.`,
    };
  }
  return { valid: true, slug: trimmed };
}

const optionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (val === "" || val == null ? null : val))
  .refine(
    (val) => {
      if (val === null) return true;
      return validateSafeHttpUrl(val).valid;
    },
    { message: "Must be a valid http:// or https:// URL" }
  );

export const createLinkSchema = z.object({
  destination_url: z
    .string()
    .trim()
    .min(1, "Destination URL is required")
    .refine((val) => validateSafeHttpUrl(val).valid, {
      message: "Only valid http:// and https:// URLs are allowed",
    }),
  slug: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val === "" || val == null ? null : val.toLowerCase())),
  title: z.string().trim().max(255).optional().nullable(),
  folder_id: z.string().uuid().optional().nullable().or(z.literal("")),
  starts_at: z.string().optional().nullable().or(z.literal("")),
  expires_at: z.string().optional().nullable().or(z.literal("")),
  max_clicks: z
    .union([z.number().int().positive(), z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (val === "" || val == null) return null;
      const n = Number(val);
      return Number.isInteger(n) && n > 0 ? n : NaN;
    })
    .refine((val) => val === null || !Number.isNaN(val), {
      message: "Click limit must be a positive whole number",
    }),
  password: z.string().max(128).optional().nullable(),
  ios_url: optionalUrlSchema,
  android_url: optionalUrlSchema,
  og_title: z.string().trim().max(255).optional().nullable(),
  og_description: z.string().trim().max(500).optional().nullable(),
  og_image: optionalUrlSchema,
  qr_fg_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .nullable(),
  qr_bg_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .nullable(),
  qr_logo_url: z
    .string()
    .max(500000)
    .optional()
    .nullable()
    .refine(
      (val) => {
        if (!val) return true;
        if (val.startsWith("data:image/")) return true;
        return validateSafeHttpUrl(val).valid;
      },
      { message: "Logo must be an image URL or uploaded image" }
    ),
  ab_test_url: optionalUrlSchema,
  ab_split_percent: z.coerce.number().int().min(1).max(99).optional().nullable(),
  preview_first: z.boolean().optional(),
  force: z.boolean().optional(),
});

export const updateLinkSchema = createLinkSchema.partial().extend({
  is_active: z.boolean().optional(),
  clear_password: z.boolean().optional(),
});

export const createFolderSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required").max(100),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color")
    .default("#18181b"),
});

export function buildUtmUrl(baseUrl, params) {
  const check = validateSafeHttpUrl(baseUrl);
  if (!check.valid) return { url: "", error: check.error };
  const u = new URL(check.url);
  const keys = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
  ];
  for (const key of keys) {
    const val = params?.[key]?.trim();
    if (val) {
      u.searchParams.set(key, val);
    } else {
      u.searchParams.delete(key);
    }
  }
  return { url: u.toString(), error: null };
}

export function getBaseUrl(request) {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  if (request) {
    const host =
      request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "http";
    if (host) return `${proto}://${host}`;
  }
  return "http://localhost:3000";
}

export function formatShortUrl(slug, baseUrl) {
  const base = (baseUrl || process.env.NEXT_PUBLIC_APP_URL || "").replace(
    /\/+$/,
    ""
  );
  return base ? `${base}/${slug}` : `/${slug}`;
}

export function formatRelativeDate(dateValue) {
  if (!dateValue) return "Never";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "—";
  const diffMs = Date.now() - d.getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return "Just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatNumber(n) {
  return new Intl.NumberFormat("en-US").format(Number(n) || 0);
}
