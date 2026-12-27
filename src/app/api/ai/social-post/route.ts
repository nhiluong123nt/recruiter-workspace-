import { NextResponse } from "next/server";
import { generateSocialPost } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";
import type { JobDescription, PostAngle, SocialPlatform } from "@/lib/types";

export async function POST(req: Request) {
  const guard = await requireOwnerApi("social-post", 20);
  if (guard) return guard;

  try {
    const body = (await req.json()) as {
      jd?: JobDescription;
      platform?: SocialPlatform;
      angle?: PostAngle;
      customRequirements?: string;
      referenceSample?: string;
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
      body.customRequirements?.slice(0, 2000),
      body.referenceSample?.slice(0, 4000)
    );
    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể sinh bài đăng lúc này. Vui lòng thử lại sau.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
