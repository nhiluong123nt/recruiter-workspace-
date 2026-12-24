import { NextResponse } from "next/server";
import { parseRawJd } from "@/lib/ai/gemini";

export async function POST(req: Request) {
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

    const data = await parseRawJd(body.rawText, body.stripSensitive ?? true);
    return NextResponse.json({ data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi AI không xác định";
    const isRateLimit = message.includes("429") || message.toLowerCase().includes("quota");
    return NextResponse.json(
      {
        error: isRateLimit
          ? "Gemini AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : `Không thể bóc tách JD: ${message}`,
      },
      { status: isRateLimit ? 429 : 500 }
    );
  }
}
