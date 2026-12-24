import { NextResponse } from "next/server";
import { generateSocialPost } from "@/lib/ai/gemini";
import type { JobDescription, PostAngle, SocialPlatform } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      jd?: JobDescription;
      platform?: SocialPlatform;
      angle?: PostAngle;
      customRequirements?: string;
    };

    if (!body.jd || !body.platform) {
      return NextResponse.json(
        { error: "Thiếu thông tin JD hoặc nền tảng đăng bài." },
        { status: 400 }
      );
    }

    const data = await generateSocialPost(
      body.jd,
      body.platform,
      body.angle ?? "balanced",
      body.customRequirements
    );
    return NextResponse.json({ data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi AI không xác định";
    const isRateLimit = message.includes("429") || message.toLowerCase().includes("quota");
    return NextResponse.json(
      {
        error: isRateLimit
          ? "Gemini AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : `Không thể sinh bài đăng: ${message}`,
      },
      { status: isRateLimit ? 429 : 500 }
    );
  }
}
