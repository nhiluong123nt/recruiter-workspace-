import { NextResponse } from "next/server";
import { parseRawJd } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";

export async function POST(req: Request) {
  const guard = await requireOwnerApi("parse-jd", 20);
  if (guard) return guard;

  try {
    const body = (await req.json()) as {
      rawText?: string;
      stripSensitive?: boolean;
    };
    if (!body.rawText?.trim()) {
      return NextResponse.json(
        { error: "Vui lòng dán nội dung JD có sẵn trước khi phân tích." },
        { status: 400 }
      );
    }

    const data = await parseRawJd(
      body.rawText.slice(0, 30_000),
      body.stripSensitive ?? true
    );
    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể phân tích JD lúc này. Vui lòng thử lại sau.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
