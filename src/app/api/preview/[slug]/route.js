import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getCachedLinkBySlug } from "@/lib/cached-data";

export async function GET(request, { params }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = decodeURIComponent(rawSlug || "").replace(/\+$/, "").trim().toLowerCase();

    if (!slug) {
      return NextResponse.json({ error: "Invalid slug." }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: "Database is not configured yet. Add DATABASE_URL to .env.local." },
        { status: 503 }
      );
    }

    const link = await getCachedLinkBySlug(slug);

    if (!link) {
      return NextResponse.json({ error: "Short link not found." }, { status: 404 });
    }

    const isExpired = link.expires_at ? new Date(link.expires_at) <= new Date() : false;
    const isLimitReached =
      link.max_clicks != null && Number(link.click_count) >= Number(link.max_clicks);

    let safeDomain = "";
    try {
      safeDomain = new URL(link.destination_url).hostname;
    } catch {
      safeDomain = "";
    }

    return NextResponse.json({
      preview: {
        slug: link.slug,
        destination_url: link.password_hash || link.is_password_protected ? null : link.destination_url,
        destination_domain: link.password_hash || link.is_password_protected ? "Password protected" : safeDomain,
        title: link.title || link.og_title || safeDomain || link.slug,
        og_title: link.og_title,
        og_description: link.og_description,
        og_image: link.og_image,
        is_active: Boolean(link.is_active),
        is_expired: isExpired,
        is_limit_reached: isLimitReached,
        is_password_protected: Boolean(link.password_hash || link.is_password_protected),
        expires_at: link.expires_at,
        max_clicks: link.max_clicks,
        click_count: Number(link.click_count) || 0,
        qr_fg_color: link.qr_fg_color || "#000000",
        qr_bg_color: link.qr_bg_color || "#ffffff",
        created_at: link.created_at,
      },
    });
  } catch (err) {
    console.error("Preview error:", err);
    return NextResponse.json({ error: "Failed to load link preview." }, { status: 500 });
  }
}
