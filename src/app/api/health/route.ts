import { NextResponse } from "next/server";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  let supabasePinged = false;

  // Lightweight keep-alive ping to prevent Supabase Free tier 7-day auto-pause
  if (supabaseUrl && supabaseAnon) {
    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/`, {
        method: "HEAD",
        headers: { apikey: supabaseAnon },
        cache: "no-store",
      });
      supabasePinged = res.ok || res.status === 401 || res.status === 404;
    } catch {
      supabasePinged = false;
    }
  }

  return NextResponse.json({
    ok: true,
    service: "ai-recruiter-workspace",
    gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    supabase_configured: Boolean(supabaseUrl && supabaseAnon),
    supabase_keepalive_pinged: supabasePinged,
    timestamp: new Date().toISOString(),
  });
}
