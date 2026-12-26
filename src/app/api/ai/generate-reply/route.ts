import { NextResponse } from "next/server";
import { generateCandidateReply } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";

export async function POST(req: Request) {
  const guard = await requireOwnerApi("generate-reply", 20);
  if (guard) return guard;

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
      customRequirements: body.customRequirements.slice(0, 2000),
      candidateName: body.candidateName,
      jdTitle: body.jdTitle,
      candidateMessage: body.candidateMessage?.slice(0, 4000),
    });

    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể soạn tin nhắn lúc này. Vui lòng thử lại sau.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
