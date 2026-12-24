import { NextResponse } from "next/server";
import { optimizeText } from "@/lib/ai/gemini";
import type { SocialPlatform } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      type?: "post" | "reply";
      originalText?: string;
      instruction?: string;
      platform?: SocialPlatform;
    };

    if (!body.type || !body.originalText?.trim() || !body.instruction?.trim()) {
      return NextResponse.json(
        { error: "Thiếu nội dung gốc hoặc yêu cầu tối ưu hóa." },
        { status: 400 }
      );
    }

    const data = await optimizeText(
      body.type,
      body.originalText,
      body.instruction,
      body.platform
    );
    return NextResponse.json({ data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi AI tối ưu hóa";
    const isRateLimit = message.includes("429") || message.toLowerCase().includes("quota");
    return NextResponse.json(
      {
        error: isRateLimit
          ? "Gemini AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : `Không thể tối ưu nội dung: ${message}`,
      },
      { status: isRateLimit ? 429 : 500 }
    );
  }
}
