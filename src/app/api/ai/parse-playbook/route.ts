import { NextResponse } from "next/server";
import { parseCtvPlaybookWithAi } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";

export async function POST(req: Request) {
  const guard = await requireOwnerApi("parse-playbook", 15);
  if (guard) return guard;

  try {
    const body = (await req.json()) as {
      rawText?: string;
      workspaceName?: string;
    };

    if (!body.rawText?.trim()) {
      return NextResponse.json(
        { error: "Chưa có nội dung Sổ tay / Hướng dẫn từ Sheet để AI đọc." },
        { status: 400 }
      );
    }

    const data = await parseCtvPlaybookWithAi(
      body.rawText,
      (body.workspaceName || "Đối tác CTV").slice(0, 80)
    );
    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể dùng AI đọc Sổ tay lúc này. Vui lòng thử lại sau.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
