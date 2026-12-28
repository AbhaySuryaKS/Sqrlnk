import { NextResponse } from "next/server";
import { getNeonAuth } from "@/lib/auth/server";

function unconfiguredResponse() {
  return NextResponse.json(
    {
      error:
        "Neon Auth is not configured yet. Add NEON_AUTH_BASE_URL and a 32+ character NEON_AUTH_COOKIE_SECRET to .env.local.",
    },
    { status: 503 }
  );
}

export async function GET(request, context) {
  const auth = getNeonAuth();
  if (!auth) return unconfiguredResponse();
  return auth.handler().GET(request, context);
}

export async function POST(request, context) {
  const auth = getNeonAuth();
  if (!auth) return unconfiguredResponse();
  return auth.handler().POST(request, context);
}

export async function PUT(request, context) {
  const auth = getNeonAuth();
  if (!auth) return unconfiguredResponse();
  return auth.handler().PUT(request, context);
}

export async function DELETE(request, context) {
  const auth = getNeonAuth();
  if (!auth) return unconfiguredResponse();
  return auth.handler().DELETE(request, context);
}

export async function PATCH(request, context) {
  const auth = getNeonAuth();
  if (!auth) return unconfiguredResponse();
  return auth.handler().PATCH(request, context);
}
