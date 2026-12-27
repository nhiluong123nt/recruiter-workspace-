import { NextResponse } from "next/server";
import mammoth from "mammoth";
import { parseRawJd } from "@/lib/ai/gemini";
import { isRateLimitError, requireOwnerApi } from "@/lib/security/server-guard";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: Request) {
  const guard = await requireOwnerApi("parse-jd", 20);
  if (guard) return guard;

  try {
    const contentType = req.headers.get("content-type") ?? "";

    // Support direct file upload (.docx, .pdf, .txt) via multipart/form-data
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const stripSensitive = formData.get("stripSensitive") !== "false";
      const sectionOrderRaw = formData.get("sectionOrder");
      let sectionOrder: string[] | undefined;
      if (typeof sectionOrderRaw === "string" && sectionOrderRaw.trim()) {
        try {
          sectionOrder = JSON.parse(sectionOrderRaw) as string[];
        } catch {
          return NextResponse.json(
            { error: "Cấu hình thứ tự mục JD không hợp lệ." },
            { status: 400 }
          );
        }
      }

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Vui lòng chọn file JD (.DOCX, .PDF hoặc .TXT)." },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "File JD vượt quá giới hạn 5MB. Vui lòng chọn file nhẹ hơn." },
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
      const isTxt =
        lower.endsWith(".txt") || lower.endsWith(".md") || file.type.startsWith("text/");

      if (!isPdf && !isDocx && !isTxt) {
        return NextResponse.json(
          { error: "Chỉ hỗ trợ đọc file JD định dạng .DOCX, .PDF hoặc .TXT." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());

      if (isDocx) {
        const extracted = await mammoth.extractRawText({ buffer });
        const data = await parseRawJd(
          extracted.value.slice(0, 30_000),
          stripSensitive,
          { fileName, sectionOrder }
        );
        return NextResponse.json({ data });
      }

      if (isTxt) {
        const text = buffer.toString("utf-8").slice(0, 30_000);
        const data = await parseRawJd(text, stripSensitive, {
          fileName,
          sectionOrder,
        });
        return NextResponse.json({ data });
      }

      // PDF: send buffer directly to Gemini multimodal
      const data = await parseRawJd("", stripSensitive, {
        pdfBuffer: buffer,
        fileName,
        sectionOrder,
      });
      return NextResponse.json({ data });
    }

    // Standard JSON mode (pasted text or existing JD standardization)
    const body = (await req.json()) as {
      rawText?: string;
      stripSensitive?: boolean;
      sectionOrder?: string[];
    };
    if (!body.rawText?.trim()) {
      return NextResponse.json(
        { error: "Vui lòng dán nội dung JD hoặc tải file JD lên trước khi phân tích." },
        { status: 400 }
      );
    }

    const data = await parseRawJd(
      body.rawText.slice(0, 30_000),
      body.stripSensitive ?? true,
      { sectionOrder: body.sectionOrder }
    );
    return NextResponse.json({ data });
  } catch (err) {
    const rateLimited = isRateLimitError(err);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Hệ thống AI đang chạm giới hạn phút của gói miễn phí. Vui lòng thử lại sau 30 giây."
          : "Không thể đọc và phân tích JD lúc này. Vui lòng thử lại sau.",
      },
      { status: rateLimited ? 429 : 500 }
    );
  }
}
