import { NextResponse } from "next/server";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  // Lightweight keep-alive ping to prevent Supabase Free tier 7-day auto-pause
  if (supabaseUrl && supabaseAnon) {
    try {
      await fetch(`${supabaseUrl}/rest/v1/`, {
        method: "HEAD",
        headers: { apikey: supabaseAnon },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // Silent safe degradation
    }
  }

  // Zero infrastructure/config fingerprinting in public health response
  return NextResponse.json({ ok: true });
}
