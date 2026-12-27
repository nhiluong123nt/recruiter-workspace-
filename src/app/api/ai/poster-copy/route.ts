import { NextResponse } from "next/server";
import { generatePosterCopy } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";
import type { JobDescription } from "@/lib/types";

export async function POST(req: Request) {
  const guard = await requireOwnerApi("poster-copy", 20);
  if (guard) return guard;

  try {
    const body = (await req.json()) as {
      jd?: JobDescription;
      instruction?: string;
      referenceSample?: string;
      contactHint?: string;
    };

    if (!body.jd) {
      return NextResponse.json(
        { error: "Thiếu thông tin JD để tạo nội dung Poster." },
        { status: 400 }
      );
    }

    const data = await generatePosterCopy(
      body.jd,
      body.instruction?.slice(0, 1500),
      body.referenceSample?.slice(0, 2500),
      body.contactHint?.slice(0, 300)
    );
    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể soạn nội dung Poster lúc này. Vui lòng thử lại sau.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
