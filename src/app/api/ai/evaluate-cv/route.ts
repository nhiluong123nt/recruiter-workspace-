import { NextResponse } from "next/server";
import mammoth from "mammoth";
import { evaluateCvAgainstJd } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";
import type { JobDescription } from "@/lib/types";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: Request) {
  const guard = await requireOwnerApi("evaluate-cv", 25);
  if (guard) return guard;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const jdRaw = formData.get("jd");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Vui lòng chọn file CV (PDF hoặc DOCX)." },
        { status: 400 }
      );
    }

    if (typeof jdRaw !== "string") {
      return NextResponse.json(
        { error: "Vui lòng chọn JD cần đối chiếu." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File CV vượt quá giới hạn 5MB. Vui lòng nén nhẹ file trước khi tải lên." },
        { status: 400 }
      );
    }

    const fileName = file.name.slice(0, 180);
    const lower = fileName.toLowerCase();
    const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";
    const isDocx =
      lower.endsWith(".docx") ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    if (!isPdf && !isDocx) {
      return NextResponse.json(
        { error: "Chỉ hỗ trợ file CV định dạng .PDF hoặc .DOCX." },
        { status: 400 }
      );
    }

    let jd: JobDescription;
    let otherJds: JobDescription[] = [];
    try {
      jd = JSON.parse(jdRaw) as JobDescription;
      const otherJdsRaw = formData.get("otherJds");
      if (typeof otherJdsRaw === "string" && otherJdsRaw.trim()) {
        otherJds = JSON.parse(otherJdsRaw) as JobDescription[];
      }
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JD đính kèm không hợp lệ." },
        { status: 400 }
      );
    }
    const buffer = Buffer.from(await file.arrayBuffer());

    let extractedText: string | undefined;
    if (isDocx) {
      const result = await mammoth.extractRawText({ buffer });
      extractedText = result.value;
    }

    const data = await evaluateCvAgainstJd(
      jd,
      buffer,
      isPdf
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileName,
      extractedText,
      otherJds
    );

    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể đánh giá CV lúc này. Vui lòng kiểm tra file và thử lại.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
