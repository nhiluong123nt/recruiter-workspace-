import { NextResponse } from "next/server";
import { generateCandidateReply } from "@/lib/ai/gemini";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      category?: string;
      customRequirements?: string;
      candidateName?: string | null;
      jdTitle?: string | null;
      candidateMessage?: string;
    };

    if (!body.customRequirements?.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập yêu cầu hoặc tình huống cần AI soạn trả lời." },
        { status: 400 }
      );
    }

    const data = await generateCandidateReply({
      category: body.category ?? "custom",
      customRequirements: body.customRequirements,
      candidateName: body.candidateName,
      jdTitle: body.jdTitle,
      candidateMessage: body.candidateMessage,
    });

    return NextResponse.json({ data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi AI soạn tin nhắn";
    const isRateLimit = message.includes("429") || message.toLowerCase().includes("quota");
    return NextResponse.json(
      {
        error: isRateLimit
          ? "Gemini AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : `Không thể soạn tin nhắn: ${message}`,
      },
      { status: isRateLimit ? 429 : 500 }
    );
  }
}
