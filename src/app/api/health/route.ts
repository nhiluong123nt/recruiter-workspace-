import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "ai-recruiter-workspace",
    gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    supabase_configured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
    ),
    timestamp: new Date().toISOString(),
  });
}
