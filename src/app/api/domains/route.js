import { NextResponse } from "next/server";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { resolveRequestUser } from "@/lib/auth/server";
import { generateVerificationToken } from "@/lib/crypto";

export async function GET(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const domains = await query(
    `SELECT id, domain, is_verified, verification_token, created_at
     FROM custom_domains
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [resolved.user.id]
  );
  return NextResponse.json({ domains });
}

export async function POST(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const domain = String(body?.domain || "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");

    if (!domain || !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(domain)) {
      return NextResponse.json(
        { error: "Enter a valid domain (e.g. go.yourdomain.com)." },
        { status: 400 }
      );
    }

    const token = generateVerificationToken();
    const created = await queryOne(
      `INSERT INTO custom_domains (user_id, domain, verification_token)
       VALUES ($1, $2, $3)
       RETURNING id, domain, is_verified, verification_token, created_at`,
      [resolved.user.id, domain, token]
    );
    return NextResponse.json({ domain: created }, { status: 201 });
  } catch (err) {
    if (err?.code === "23505") {
      return NextResponse.json({ error: "Domain is already registered." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to add domain." }, { status: 500 });
  }
}

export async function DELETE(request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  const resolved = await resolveRequestUser(request);
  if (!resolved?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Domain ID required." }, { status: 400 });

  const deleted = await queryOne(
    `DELETE FROM custom_domains WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, resolved.user.id]
  );
  if (!deleted) return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  return NextResponse.json({ deleted: true, id: deleted.id });
}
