import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

// Simple sliding-window in-memory rate limiter (per Serverless instance)
const rateBucket = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 25,
  windowMs = 60_000
): boolean {
  const now = Date.now();
  const timestamps = (rateBucket.get(key) ?? []).filter(
    (t) => now - t < windowMs
  );
  if (timestamps.length >= maxRequests) {
    rateBucket.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBucket.set(key, timestamps);
  return true;
}

/**
 * Defense-in-depth Single-Owner Guard for all sensitive API routes.
 * - When Supabase env vars are configured: strictly verifies authenticated user + OWNER_EMAIL.
 * - Enforces per-route rate limit to prevent quota abuse.
 */
export async function requireOwnerApi(
  routeKey: string,
  maxPerMinute = 25
): Promise<NextResponse | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (url && anonKey) {
    const cookieStore = await cookies();
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Route handlers here only validate session
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
    const allowed =
      Boolean(user) &&
      (!ownerEmail || user?.email?.toLowerCase() === ownerEmail);

    if (!allowed) {
      return NextResponse.json(
        { error: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại." },
        { status: 401 }
      );
    }

    if (!checkRateLimit(`${routeKey}:${user!.id}`, maxPerMinute, 60_000)) {
      return NextResponse.json(
        { error: "Bạn thao tác hơi nhanh. Vui lòng thử lại sau 1 phút." },
        { status: 429 }
      );
    }
  } else {
    if (!checkRateLimit(`${routeKey}:local`, maxPerMinute, 60_000)) {
      return NextResponse.json(
        { error: "Bạn thao tác hơi nhanh. Vui lòng thử lại sau 1 phút." },
        { status: 429 }
      );
    }
  }

  return null;
}

export function isRateLimitError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return msg.includes("429") || msg.includes("quota") || msg.includes("rate");
}
