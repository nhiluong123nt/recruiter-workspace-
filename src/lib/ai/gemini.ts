import { GoogleGenAI } from "@google/genai";
import { sanitizeJdForPublic } from "@/lib/ai/blind-jd";
import { cleanTextForSocialCopy } from "@/lib/text-clean";
import type {
  CtvSubmissionTemplate,
  CvVerdict,
  JobDescription,
  PostAngle,
  SocialPlatform,
  SuggestedOtherJd,
} from "@/lib/types";

const MODEL_NAME = "gemini-2.5-flash";

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function safeJsonParse<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

export interface ParsedJdResult {
  title: string;
  domain: string;
  industry: string;
  location: string;
  experience_level: string;
  salary_range: string | null;
  working_hours: string | null;
  benefits: string | null;
  content_markdown: string;
  removed_sensitive_items?: string[];
  demo_mode?: boolean;
}

function stripSensitiveFallback(text: string): { clean: string; removed: string[] } {
  const removed: string[] = [];
  let clean = text;
  const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  const phoneRegex = /(?:\+84|0)(?:[\s.-]?\d){8,10}/g;
  const urlRegex = /https?:\/\/\S+/gi;

  const emails = clean.match(emailRegex);
  if (emails) {
    removed.push(`Email nguồn cũ (${emails.join(", ")})`);
    clean = clean.replace(emailRegex, "[Đã ẩn email nguồn]");
  }
  const phones = clean.match(phoneRegex);
  if (phones) {
    removed.push(`SĐT nguồn cũ (${phones.join(", ")})`);
    clean = clean.replace(phoneRegex, "[Đã ẩn SĐT nguồn]");
  }
  const urls = clean.match(urlRegex);
  if (urls) {
    removed.push(`Link nộp hồ sơ cũ (${urls.length} link)`);
    clean = clean.replace(urlRegex, "[Đã ẩn link nguồn]");
  }
  return { clean, removed };
}

function organizeJdSectionsLocally(text: string): {
  responsibilities: string;
  requirements: string;
  working_hours: string | null;
  benefits: string | null;
} {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const buckets = {
    responsibilities: [] as string[],
    requirements: [] as string[],
    working_hours: [] as string[],
    benefits: [] as string[],
  };
  let current: keyof typeof buckets = "responsibilities";

  for (const line of lines) {
    const l = line.toLowerCase();
    if (
      l.includes("mô tả công việc") ||
      l.includes("nhiệm vụ") ||
      l.includes("trách nhiệm") ||
      l.includes("job description")
    ) {
      current = "responsibilities";
      continue;
    }
    if (
      l.includes("yêu cầu") ||
      l.includes("tiêu chí") ||
      l.includes("requirement")
    ) {
      current = "requirements";
      continue;
    }
    if (
      l.includes("thời gian làm việc") ||
      l.includes("giờ làm việc") ||
      l.includes("ca làm")
    ) {
      current = "working_hours";
      continue;
    }
    if (
      l.includes("quyền lợi") ||
      l.includes("đãi ngộ") ||
      l.includes("phúc lợi") ||
      l.includes("thu nhập") ||
      l.includes("benefit")
    ) {
      current = "benefits";
      continue;
    }
    buckets[current].push(line.startsWith("-") || line.startsWith("•") ? line : `• ${line}`);
  }

  return {
    responsibilities: buckets.responsibilities.join("\n"),
    requirements: buckets.requirements.join("\n"),
    working_hours: buckets.working_hours.join("\n") || null,
    benefits: buckets.benefits.join("\n") || null,
  };
}

export async function parseRawJd(
  rawText: string,
  stripSensitive = true,
  options?: {
    pdfBuffer?: Buffer;
    fileName?: string;
    sectionOrder?: string[];
  }
): Promise<ParsedJdResult> {
  const ai = getClient();
  const orderHint =
    options?.sectionOrder && options.sectionOrder.length > 0
      ? `Sắp xếp nội dung content_markdown ĐÚNG theo thứ tự các mục sau: ${options.sectionOrder.join(" -> ")}.`
      : "Sắp xếp nội dung content_markdown rõ ràng theo thứ tự: MÔ TẢ CÔNG VIỆC -> YÊU CẦU ỨNG VIÊN.";

  if (!ai) {
    const sourceText = rawText.trim() || options?.fileName || "Vị trí tuyển dụng mới";
    const firstLine =
      sourceText.split("\n").find((l) => l.trim())?.trim() || "Vị trí tuyển dụng mới";
    const { clean, removed } = stripSensitive
      ? stripSensitiveFallback(sourceText)
      : { clean: sourceText, removed: [] };
    const sections = organizeJdSectionsLocally(clean);
    const orderedContent = [
      sections.responsibilities ? `MÔ TẢ CÔNG VIỆC:\n${sections.responsibilities}` : "",
      sections.requirements ? `YÊU CẦU ỨNG VIÊN:\n${sections.requirements}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    return {
      title: firstLine.replace(/\.(docx|pdf|txt)$/i, "").slice(0, 80),
      domain: "",
      industry: "",
      location: "",
      experience_level: "",
      salary_range: null,
      working_hours: sections.working_hours,
      benefits: sections.benefits,
      content_markdown: cleanTextForSocialCopy(orderedContent || clean),
      removed_sensitive_items: removed,
      demo_mode: true,
    };
  }

  const sensitiveRule = stripSensitive
    ? `QUY TẮC XÓA THÔNG TIN NHẠY CẢM (BẮT BUỘC):
- Loại bỏ hoàn toàn khỏi content_markdown & benefits: tên công ty/đối tác nguồn, email/SĐT/Zalo của HR cũ, link form ứng tuyển cũ, thông tin phí dịch vụ/hoa hồng, ghi chú nội bộ CTV.
- Liệt kê ngắn gọn các mục nhạy cảm đã xóa vào mảng "removed_sensitive_items".`
    : `- Giữ nguyên thông tin gốc, trả về "removed_sensitive_items": [].`;

  const prompt = `Bạn là trợ lý tuyển dụng cao cấp. Hãy đọc và lọc nội dung JD dưới đây thành JSON chuẩn, sạch sẽ, không chứa ký tự Markdown (*, **, ##).
Nếu trường nào không có trong văn bản, trả về "" (hoặc null cho salary_range, working_hours, benefits), tuyệt đối không bịa.
${sensitiveRule}
${orderHint}
Trả về ĐÚNG JSON:
{
  "title": "Tên vị trí",
  "domain": "Lĩnh vực",
  "industry": "Ngành",
  "location": "Địa điểm làm việc",
  "experience_level": "Yêu cầu kinh nghiệm",
  "salary_range": "Mức lương hoặc null",
  "working_hours": "Giờ làm việc hoặc null",
  "benefits": "Đãi ngộ / Phúc lợi (dạng gạch đầu dòng •) hoặc null",
  "content_markdown": "Nội dung MÔ TẢ CÔNG VIỆC và YÊU CẦU ỨNG VIÊN sạch sẽ, sắp xếp theo đúng thứ tự yêu cầu (dùng gạch đầu dòng •, không dính thông tin nhạy cảm, không dùng *, **, ##)",
  "removed_sensitive_items": ["Danh sách mục nhạy cảm đã xóa"]
}
${rawText.trim() ? `\nVĂN BẢN JD GỬI VÀO:\n${rawText}` : "\nHãy đọc nội dung từ file PDF JD đính kèm."}`;

  const contents = options?.pdfBuffer
    ? [
        {
          inlineData: {
            mimeType: "application/pdf",
            data: options.pdfBuffer.toString("base64"),
          },
        },
        prompt,
      ]
    : prompt;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents,
    config: { responseMimeType: "application/json" },
  });

  const parsed = safeJsonParse<ParsedJdResult>(response.text ?? "{}");
  return {
    ...parsed,
    content_markdown: cleanTextForSocialCopy(parsed.content_markdown ?? ""),
    benefits: parsed.benefits ? cleanTextForSocialCopy(parsed.benefits) : null,
  };
}

const PLATFORM_RULES: Record<SocialPlatform, string> = {
  threads:
    "Threads: Ngắn gọn (120-220 từ), giọng văn tự nhiên như người thật chia sẻ (storytelling), chia đoạn ngắn 1-2 câu, cuối bài có câu hỏi mở hoặc CTA nhẹ kéo comment/reply để tối ưu thuật toán Threads. Tối đa 2-3 hashtag.",
  facebook_wall:
    "Facebook Cá nhân: Mở đầu bằng 1 hook mạnh gây chú ý trong 2 dòng đầu, dùng bullet ngắn dễ đọc lướt, icon vừa phải tinh tế, KHÔNG chèn link trong bài (ghi chú để link ở comment đầu tránh bóp tương tác).",
  facebook_group:
    "Facebook Group chuyên ngành: Tiêu đề rõ ràng dạng [TUYỂN DỤNG | ĐỊA ĐIỂM | VỊ TRÍ | LƯƠNG], đi thẳng vào yêu cầu kỹ thuật/quyền lợi rõ ràng, cách ứng tuyển ngắn gọn trực tiếp.",
  linkedin:
    "LinkedIn: Chuyên nghiệp, tập trung vào giá trị công việc (EVP), tác động thực tế và lộ trình phát triển, khoảng trắng thoáng để tăng dwell time, kèm 5-7 hashtag chuẩn SEO ngành tiếng Anh/Việt.",
};

const ANGLE_RULES: Record<PostAngle, string> = {
  balanced: "Cân bằng giữa mô tả công việc, yêu cầu cốt lõi và quyền lợi.",
  salary: "Nhấn mạnh thu nhập hấp dẫn, thưởng, đãi ngộ và minh bạch quyền lợi.",
  growth: "Nhấn mạnh cơ hội học hỏi, bài toán lớn, mentor giỏi và lộ trình thăng tiến.",
  storytelling: "Kể câu chuyện thực tế về đội ngũ, văn hóa làm việc và lý do vị trí này ra đời.",
};

export interface GeneratedPostResult {
  title: string;
  content: string;
  hashtags: string[];
  demo_mode?: boolean;
}

export async function generateSocialPost(
  jd: JobDescription,
  platform: SocialPlatform,
  angle: PostAngle,
  customRequirements?: string,
  referenceSample?: string
): Promise<GeneratedPostResult> {
  const safeJd = sanitizeJdForPublic(jd);
  const ai = getClient();
  const extraReq = customRequirements?.trim();
  const sampleText = referenceSample?.trim();

  if (!ai) {
    return {
      title: `[${platform.toUpperCase()}] ${safeJd.title}`,
      content: cleanTextForSocialCopy(
        `🚀 Đang tìm đồng đội cho vị trí ${safeJd.title} (${safeJd.location})\n\n• Đơn vị: ${safeJd.company_display}\n• Kinh nghiệm: ${safeJd.experience_level || "Linh hoạt"}\n• Thu nhập: ${safeJd.salary_range}\n${extraReq ? `\n📌 Yêu cầu bổ sung đã áp dụng: ${extraReq}\n` : ""}${sampleText ? `\n📋 (Đang chạy chế độ demo — thêm GEMINI_API_KEY để AI học theo bài mẫu bạn dán)\n` : ""}\n${safeJd.content_markdown.slice(0, 280)}...\n\n📩 Nhắn tin trực tiếp hoặc bình luận bên dưới để nhận JD chi tiết nhé!`
      ),
      hashtags: ["#tuyendung", "#vieclam", "#hiring"],
      demo_mode: true,
    };
  }

  const prompt = `Bạn là chuyên gia Recruitment Marketing tại Việt Nam.
Hãy viết 1 bài đăng tuyển dụng tiếng Việt chuẩn SEO, chuyên nghiệp và tối ưu thuật toán nền tảng.
- Nền tảng: ${PLATFORM_RULES[platform]}
- Góc tiếp cận: ${ANGLE_RULES[angle]}
${
  sampleText
    ? `- BÀI MẪU THAM KHẢO CỦA NGƯỜI DÙNG (ƯU TIÊN CAO NHẤT — HÃY VIẾT GIỐNG HỆT BỐ CỤC, THỨ TỰ CÁC MỤC, CÁCH NGẮT DÒNG, VĂN PHONG VÀ PHONG CÁCH ICON/EMOJI CỦA BÀI MẪU NÀY, NHƯNG THAY TOÀN BỘ THÔNG TIN BẰNG DỮ LIỆU JD MỚI BÊN DƯỚI):\n"""\n${sampleText.slice(0, 3500)}\n"""`
    : ""
}
${extraReq ? `- YÊU CẦU CHỈNH SỬA RIÊNG CỦA RECRUITER (PHẢI TUÂN THỦ 100%): ${extraReq}` : ""}
- TUYỆT ĐỐI KHÔNG dùng ký tự định dạng Markdown (*, **, ##, ###, \`) trong nội dung bài đăng để khi copy dán lên Facebook/Threads/LinkedIn không bị dính ký tự lạ; hãy dùng gạch đầu dòng "•" hoặc "-" và xuống dòng tự nhiên.
- TUYỆT ĐỐI chỉ dùng thông tin công khai dưới đây (nếu là Blind JD tuyệt đối KHÔNG làm lộ tên công ty thật), không bịa thêm quyền lợi không có.

DỮ LIỆU JD CÔNG KHAI:
- Vị trí: ${safeJd.title}
- Đơn vị hiển thị: ${safeJd.company_display}
- Lĩnh vực / Ngành: ${safeJd.domain} / ${safeJd.industry}
- Địa điểm: ${safeJd.location}
- Kinh nghiệm: ${safeJd.experience_level}
- Mức lương: ${safeJd.salary_range}
- Nội dung chi tiết:
${safeJd.content_markdown}

Trả về ĐÚNG JSON:
{
  "title": "Tiêu đề ngắn để lưu vào Kho bài đăng",
  "content": "Toàn bộ nội dung bài đăng đã format đẹp, sẵn sàng copy",
  "hashtags": ["#tag1", "#tag2"]
}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });

  const parsed = safeJsonParse<GeneratedPostResult>(response.text ?? "{}");
  return {
    ...parsed,
    content: cleanTextForSocialCopy(parsed.content ?? ""),
  };
}

export interface GeneratedPosterCopy {
  badge_text: string;
  role_title: string;
  salary_text: string;
  location_exp: string;
  highlights: string;
  cta_text: string;
  demo_mode?: boolean;
}

export async function generatePosterCopy(
  jd: JobDescription,
  instruction?: string,
  referenceSample?: string,
  contactHint?: string
): Promise<GeneratedPosterCopy> {
  const safeJd = sanitizeJdForPublic(jd);
  const ai = getClient();

  if (!ai) {
    return {
      badge_text: "TUYỂN DỤNG GẤP",
      role_title: safeJd.title,
      salary_text: safeJd.salary_range || "Thỏa thuận hấp dẫn",
      location_exp: [safeJd.location, safeJd.experience_level]
        .filter(Boolean)
        .join("  •  "),
      highlights:
        "• Môi trường làm việc năng động, thu nhập rõ ràng\n• Nhận việc ngay, hỗ trợ đào tạo bài bản\n• Quyền lợi & thưởng đầy đủ theo năng lực",
      cta_text: contactHint
        ? `Ứng tuyển ngay: ${contactHint}`
        : "Inbox / Nhắn Zalo để nhận JD chi tiết & hẹn phỏng vấn!",
      demo_mode: true,
    };
  }

  const prompt = `Bạn là chuyên gia thiết kế nội dung Poster tuyển dụng tại Việt Nam.
Hãy rút gọn thông tin JD thành nội dung SIÊU SÚC TÍCH, BẮT MẮT, vừa khít trên 1 ảnh Poster 1080px (không dài dòng, không dùng Markdown *, **, ##).
${
  referenceSample?.trim()
    ? `- MẪU NỘI DUNG POSTER THAM KHẢO CỦA NGƯỜI DÙNG (HÃY GIỮ ĐÚNG PHONG CÁCH & CẤU TRÚC TƯƠNG TỰ):\n"""\n${referenceSample.trim().slice(0, 2000)}\n"""`
    : ""
}
${instruction?.trim() ? `- YÊU CẦU CHỈNH SỬA CỦA NGƯỜI DÙNG: ${instruction.trim().slice(0, 1000)}` : ""}
${contactHint?.trim() ? `- THÔNG TIN LIÊN HỆ GỢI Ý CHO CTA: ${contactHint.trim()}` : ""}
- TUYỆT ĐỐI giữ nguyên quy tắc ẩn danh Blind JD (chỉ dùng Đơn vị hiển thị bên dưới, không tự bịa tên công ty thật).

DỮ LIỆU JD CÔNG KHAI:
- Vị trí: ${safeJd.title}
- Đơn vị hiển thị: ${safeJd.company_display}
- Địa điểm: ${safeJd.location}
- Kinh nghiệm: ${safeJd.experience_level}
- Mức lương: ${safeJd.salary_range}
- Nội dung JD:
${safeJd.content_markdown.slice(0, 2500)}

Trả về ĐÚNG JSON:
{
  "badge_text": "Nhãn ngắn 2-4 từ in hoa (VD: WE ARE HIRING, TUYỂN GẤP, ĐI LÀM NGAY)",
  "role_title": "Tên vị trí ngắn gọn ấn tượng",
  "salary_text": "Mức thu nhập ngắn gọn",
  "location_exp": "Địa điểm • Kinh nghiệm (1 dòng ngắn)",
  "highlights": "3 đến 4 dòng gạch đầu dòng bằng dấu •, mỗi dòng dưới 65 ký tự",
  "cta_text": "1 dòng kêu gọi ứng tuyển ngắn gọn kèm Zalo/Email nếu có"
}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });

  const parsed = safeJsonParse<GeneratedPosterCopy>(response.text ?? "{}");
  return {
    badge_text: cleanTextForSocialCopy(parsed.badge_text || "WE ARE HIRING"),
    role_title: cleanTextForSocialCopy(parsed.role_title || safeJd.title),
    salary_text: cleanTextForSocialCopy(parsed.salary_text || safeJd.salary_range),
    location_exp: cleanTextForSocialCopy(
      parsed.location_exp ||
        [safeJd.location, safeJd.experience_level].filter(Boolean).join(" • ")
    ),
    highlights: cleanTextForSocialCopy(parsed.highlights || ""),
    cta_text: cleanTextForSocialCopy(
      parsed.cta_text || "Inbox / Nhắn Zalo để nhận JD chi tiết!"
    ),
  };
}

export interface EvaluatedCvResult {
  candidate_name: string | null;
  birth_year: number | null;
  age: number | null;
  candidate_phone: string | null;
  candidate_email: string | null;
  living_location: string | null;
  expected_salary: string | null;
  experience_summary: string | null;
  match_score: number;
  verdict: CvVerdict;
  matched_criteria: string[];
  missing_criteria: string[];
  red_flags: string[];
  summary: string;
  suggested_questions: string[];
  suggested_other_jds: SuggestedOtherJd[];
  demo_mode?: boolean;
}

export async function evaluateCvAgainstJd(
  jd: JobDescription,
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  extractedText?: string,
  otherJds: Pick<JobDescription, "id" | "title" | "domain" | "industry" | "experience_level" | "location">[] = []
): Promise<EvaluatedCvResult> {
  const ai = getClient();
  const currentYear = new Date().getFullYear();

  if (!ai) {
    return {
      candidate_name: fileName.replace(/\.(pdf|docx)$/i, "").replace(/[_-]+/g, " "),
      birth_year: null,
      age: null,
      candidate_phone: null,
      candidate_email: null,
      living_location: null,
      expected_salary: null,
      experience_summary: null,
      match_score: 78,
      verdict: "pass",
      matched_criteria: [
        "Hồ sơ có cấu trúc rõ ràng (Chế độ Demo — thêm GEMINI_API_KEY để chấm thật)",
        `Phù hợp định hướng vị trí ${jd.title}`,
      ],
      missing_criteria: ["Cần cấu hình GEMINI_API_KEY trong .env.local để AI phân tích sâu từng kỹ năng"],
      red_flags: [],
      summary:
        "Đang chạy ở chế độ Demo cục bộ (chưa cấu hình GEMINI_API_KEY). Các trường không có trong CV được giữ trống đúng quy tắc để bạn nhập tay.",
      suggested_questions: [
        "Bạn có thể chia sẻ dự án gần nhất liên quan trực tiếp đến vị trí này không?",
        "Mức lương mong muốn và thời gian có thể nhận việc của bạn là bao nhiêu?",
      ],
      suggested_other_jds: otherJds.slice(0, 2).map((o) => ({
        jd_id: o.id,
        jd_title: o.title,
        match_score: 68,
        reason: `Có thể cân nhắc cho vị trí ${o.title} (${o.industry || o.domain}) — bật GEMINI_API_KEY để AI đối chiếu sâu.`,
      })),
      demo_mode: true,
    };
  }

  const otherJdsBlock =
    otherJds.length > 0
      ? `\nDANH SÁCH CÁC JD KHÁC ĐANG MỞ TRONG KHO (Hãy gợi ý tối đa 2 JD khác nếu CV này phù hợp ≥ 60%):\n${otherJds
          .map(
            (o) =>
              `- ID: ${o.id} | Vị trí: ${o.title} | Lĩnh vực/Ngành: ${o.domain}/${o.industry} | Kinh nghiệm: ${o.experience_level} | Địa điểm: ${o.location}`
          )
          .join("\n")}`
      : "";

  const rubricPrompt = `Bạn là Chuyên gia Tuyển dụng cao cấp (Senior Recruiter).
Hãy đọc kỹ CV ứng viên và đối chiếu với JD dưới đây.

QUY TẮC BẮT BUỘC (NO-HALLUCINATION NULL INVARIANT):
- Với các trường thông tin cá nhân (candidate_name, birth_year, age, candidate_phone, candidate_email, living_location, expected_salary, experience_summary):
  NẾU TRONG CV KHÔNG GHI RÕ, BẮT BUỘC TRẢ VỀ null. TUYỆT ĐỐI KHÔNG TỰ ĐOÁN HAY BỊA.
- Năm hiện tại là ${currentYear}. Nếu có birth_year mà CV không ghi tuổi, tính age = ${currentYear} - birth_year.
- verdict: "pass" nếu match_score >= 75, "review" nếu 50..74, "fail" nếu < 50.

THÔNG TIN JD CHÍNH:
- Vị trí: ${jd.title}
- Lĩnh vực / Ngành: ${jd.domain} / ${jd.industry}
- Địa điểm: ${jd.location}
- Kinh nghiệm yêu cầu: ${jd.experience_level}
- Mức lương công ty: ${jd.salary_range ?? "Thỏa thuận"}
- Nội dung JD:
${jd.content_markdown}
${otherJdsBlock}

Trả về ĐÚNG JSON:
{
  "candidate_name": string | null,
  "birth_year": number | null,
  "age": number | null,
  "candidate_phone": string | null,
  "candidate_email": string | null,
  "living_location": string | null,
  "expected_salary": string | null,
  "experience_summary": string | null,
  "match_score": number (0-100),
  "verdict": "pass" | "fail" | "review",
  "matched_criteria": string[],
  "missing_criteria": string[],
  "red_flags": string[],
  "summary": "Tóm tắt hồ sơ ngắn gọn 3-4 câu tiếng Việt",
  "suggested_questions": string[] (3-5 câu hỏi phỏng vấn xoáy đúng CV này),
  "suggested_other_jds": [{ "jd_id": string, "jd_title": string, "match_score": number, "reason": string }]
}`;

  const contents =
    mimeType === "application/pdf"
      ? [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: fileBuffer.toString("base64"),
            },
          },
          rubricPrompt,
        ]
      : `${rubricPrompt}\n\nNỘI DUNG CV (${fileName}):\n${extractedText ?? ""}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents,
    config: { responseMimeType: "application/json" },
  });

  const parsed = safeJsonParse<EvaluatedCvResult>(response.text ?? "{}");
  if (parsed.birth_year && !parsed.age) {
    parsed.age = currentYear - parsed.birth_year;
  }
  return parsed;
}

export async function optimizeText(
  type: "post" | "reply",
  originalText: string,
  instruction: string,
  platform?: SocialPlatform
): Promise<{ optimized_text: string; demo_mode?: boolean }> {
  const ai = getClient();
  if (!ai) {
    return {
      optimized_text: `${originalText.trim()}\n\n✨ [Đã tối ưu theo yêu cầu: "${instruction}" — thêm GEMINI_API_KEY vào .env.local để AI viết lại hoàn chỉnh bằng Gemini 2.5 Flash]`,
      demo_mode: true,
    };
  }

  const context =
    type === "post"
      ? `bài đăng tuyển dụng${platform ? ` trên nền tảng ${platform}` : ""}`
      : "tin nhắn phản hồi ứng viên (giữ nguyên các biến dạng {{ten_ung_vien}}, {{vi_tri}} nếu có)";

  const prompt = `Bạn là biên tập viên chuyên nghiệp cho ngành tuyển dụng tại Việt Nam.
Hãy tối ưu hóa ${context} dưới đây theo đúng yêu cầu của người dùng.
Giữ nguyên sự trung thực, không tự bịa thông tin lương thưởng hay tên công ty mới.
Chỉ trả về nội dung đã tối ưu (không thêm lời giải thích thừa).

YÊU CẦU TỐI ƯU: ${instruction}

NỘI DUNG GỐC:
${originalText}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
  });

  const raw = (response.text ?? originalText).trim();
  return {
    optimized_text: type === "post" ? cleanTextForSocialCopy(raw) : raw,
  };
}

export async function generateCandidateReply(params: {
  category: string;
  customRequirements: string;
  candidateName?: string | null;
  jdTitle?: string | null;
  candidateMessage?: string;
}): Promise<{ title: string; body_template: string; demo_mode?: boolean }> {
  const ai = getClient();
  const nameToken = params.candidateName?.trim() || "{{ten_ung_vien}}";
  const jdToken = params.jdTitle?.trim() || "{{vi_tri}}";

  if (!ai) {
    return {
      title: `Phản hồi (${params.category}) — ${params.customRequirements.slice(0, 40)}`,
      body_template: `Chào ${nameToken},\n\nCảm ơn bạn đã trao đổi về vị trí ${jdToken}.\n\n[Nội dung soạn theo yêu cầu: "${params.customRequirements}" — thêm GEMINI_API_KEY vào .env.local để Gemini 2.5 Flash viết chi tiết & tự nhiên nhất]\n\nRất mong nhận được phản hồi sớm từ bạn!`,
      demo_mode: true,
    };
  }

  const prompt = `Bạn là Chuyên viên Tuyển dụng chuyên nghiệp tại Việt Nam.
Hãy soạn 1 tin nhắn/email trả lời ứng viên lịch sự, tinh tế, rõ ràng và giữ hình ảnh thương hiệu tuyển dụng tốt.
- Nhóm tình huống: ${params.category}
- Tên ứng viên (hoặc giữ nguyên biến): ${nameToken}
- Vị trí tuyển dụng (hoặc giữ nguyên biến): ${jdToken}
${params.candidateMessage?.trim() ? `- Tin nhắn ứng viên vừa gửi:\n${params.candidateMessage.trim()}` : ""}
- YÊU CẦU RIÊNG BẮT BUỘC CỦA RECRUITER: ${params.customRequirements}

Trả về ĐÚNG JSON:
{
  "title": "Tiêu đề ngắn gọn để lưu vào Kho mẫu trả lời",
  "body_template": "Nội dung tin nhắn hoàn chỉnh, sẵn sàng copy gửi ngay"
}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });

  return safeJsonParse<{ title: string; body_template: string }>(
    response.text ?? "{}"
  );
}

export interface ParsedCtvPlaybookResult {
  admin_contact: string | null;
  apply_instruction: string | null;
  summary_playbook: string;
  templates: Omit<CtvSubmissionTemplate, "id">[];
  demo_mode?: boolean;
}

export async function parseCtvPlaybookWithAi(
  rawPlaybookText: string,
  workspaceName: string
): Promise<ParsedCtvPlaybookResult> {
  const ai = getClient();
  const trimmed = rawPlaybookText.trim().slice(0, 28_000);

  if (!ai) {
    return {
      admin_contact: null,
      apply_instruction:
        "Vui lòng thêm GEMINI_API_KEY trên Vercel để AI tự đọc quy trình & sinh mẫu gửi theo yêu cầu của sheet này.",
      summary_playbook: trimmed,
      templates: [],
      demo_mode: true,
    };
  }

  const prompt = `Bạn là trợ lý tuyển dụng cao cấp cho Recruiter làm CTV với nhiều đối tác khác nhau.
Hãy đọc toàn bộ nội dung Sổ tay / Hướng dẫn / FAQ từ Google Sheet của đối tác "${workspaceName}" bên dưới và trích xuất CHÍNH XÁC cấu hình làm việc + các mẫu gửi tin nhắn/email theo đúng yêu cầu của riêng đối tác này.

QUY TẮC BẮT BUỘC:
1. Chỉ dùng thông tin có thật trong văn bản, tuyệt đối không bịa SĐT, email, hay mức hoa hồng.
2. Với mỗi mẫu gửi tin nhắn/email tìm thấy (hoặc tổng hợp từ yêu cầu thông tin ứng viên mà đối tác bắt buộc phải khai thác), hãy gắn SẴN các biến tự điền sau vào đúng vị trí tương ứng:
   {{ten_ung_vien}}, {{diem_phu_hop}}, {{email}}, {{sdt}}, {{nam_sinh}}, {{muc_luong}}, {{kinh_nghiem}}, {{noi_o}}, {{vi_tri}}, {{ten_cong_ty}}, {{diem_manh}}, {{thoi_gian_nhan_viec}}, {{ngay_pv}}, {{dia_diem}}, {{lien_he}}
3. KHÔNG dùng ký tự Markdown (*, **, ##) trong body mẫu gửi để khi copy dán sang Zalo/Email sạch 100%.
4. Nếu đối tác có nhiều mẫu khác nhau (VD: theo mã job VT1/VT2/VT4, hoặc Phổ thông vs Văn phòng, hoặc Lịch PV Zalo, Thư mời PV Email, Báo kết quả CV/PV), hãy tách thành TỪNG mẫu riêng trong mảng "templates".
5. "apply_instruction": tóm tắt ngắn gọn 1-3 dòng yêu cầu nộp hồ sơ / thông tin bắt buộc phải gửi khi ứng tuyển vào các job của đối tác này.

Trả về ĐÚNG JSON:
{
  "admin_contact": "Zalo / SĐT / Email CC Admin hỗ trợ của đối tác này (hoặc null nếu không có)",
  "apply_instruction": "Yêu cầu nộp hồ sơ ngắn gọn theo quy định riêng của đối tác này (hoặc null)",
  "summary_playbook": "Tóm tắt Sổ tay gọn gàng gồm 4 mục: 1. Quy trình làm việc | 2. Hoa hồng & Thanh toán | 3. Quy định gửi CV & Lưu ý | 4. Liên hệ Admin (dùng gạch đầu dòng •, không dùng *, **, ##)",
  "templates": [
    {
      "name": "Tên mẫu ngắn gọn, rõ ràng",
      "kind": "submit_cv | interview_zalo | interview_email | result_cv | result_interview | other",
      "job_code_tag": "Mã job / nhóm ngắn (VD: VT1, LĐPT, Văn phòng) hoặc null",
      "channel": "Gửi qua Zalo/Email nào (kèm CC mail nếu có) hoặc null",
      "body": "Nội dung mẫu đã gắn sẵn biến {{...}}"
    }
  ]
}

NỘI DUNG SHEET HƯỚNG DẪN CỦA "${workspaceName}":
${trimmed}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });

  const parsed = safeJsonParse<ParsedCtvPlaybookResult>(response.text ?? "{}");
  const validKinds = new Set([
    "submit_cv",
    "interview_zalo",
    "interview_email",
    "result_cv",
    "result_interview",
    "other",
  ]);

  return {
    admin_contact: parsed.admin_contact?.trim() || null,
    apply_instruction: parsed.apply_instruction
      ? cleanTextForSocialCopy(parsed.apply_instruction)
      : null,
    summary_playbook: cleanTextForSocialCopy(parsed.summary_playbook || trimmed),
    templates: (parsed.templates ?? [])
      .filter((t) => t && t.name && t.body)
      .map((t) => ({
        name: t.name.trim(),
        kind: (validKinds.has(t.kind) ? t.kind : "submit_cv") as CtvSubmissionTemplate["kind"],
        job_code_tag: t.job_code_tag?.trim() || null,
        channel: t.channel?.trim() || null,
        body: cleanTextForSocialCopy(t.body),
      })),
  };
}
