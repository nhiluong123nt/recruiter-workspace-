import { NextResponse } from "next/server";
import { optimizeText } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";
import type { SocialPlatform } from "@/lib/types";

export async function POST(req: Request) {
  const guard = await requireOwnerApi("optimize-text", 20);
  if (guard) return guard;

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
      body.originalText.slice(0, 15_000),
      body.instruction.slice(0, 1000),
      body.platform
    );
    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể tối ưu nội dung lúc này. Vui lòng thử lại sau.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
