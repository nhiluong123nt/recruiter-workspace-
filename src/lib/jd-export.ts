import { cleanTextForSocialCopy } from "@/lib/text-clean";
import type {
  JdOutputSectionKey,
  JobDescription,
  RecruiterProfile,
} from "@/lib/types";

export const DEFAULT_JD_SECTION_ORDER: JdOutputSectionKey[] = [
  "header_info",
  "responsibilities",
  "working_hours",
  "benefits",
  "apply_info",
];

type JdExportInput = Pick<
  JobDescription,
  | "title"
  | "source_type"
  | "is_blind"
  | "internal_company_name"
  | "public_company_alias"
  | "location"
  | "experience_level"
  | "salary_range"
  | "working_hours"
  | "benefits"
  | "apply_instruction"
  | "content_markdown"
  | "google_doc_url"
>;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getPublicCompany(jd: JdExportInput, profile: RecruiterProfile): string {
  if (jd.source_type === "external" && jd.is_blind) {
    return jd.public_company_alias?.trim() || "Doanh nghiệp đối tác (ẩn danh)";
  }
  return (
    jd.internal_company_name?.trim() ||
    jd.public_company_alias?.trim() ||
    profile.recruiter_name
  );
}

export function buildCleanJdText(
  jd: JdExportInput,
  profile: RecruiterProfile,
  includeDocLink = true
): string {
  const companyLine = getPublicCompany(jd, profile);
  const headerPrefix =
    profile.jd_header_prefix?.trim() || "THÔNG TIN TUYỂN DỤNG:";
  const order =
    profile.jd_section_order && profile.jd_section_order.length > 0
      ? profile.jd_section_order
      : DEFAULT_JD_SECTION_ORDER;
  const hidden = new Set(profile.jd_hidden_sections ?? []);

  const sections: Record<JdOutputSectionKey, string | null> = {
    header_info: [
      `${headerPrefix} ${jd.title || "Vị trí tuyển dụng"}`,
      `• Đơn vị: ${companyLine}`,
      jd.location ? `• Địa điểm làm việc: ${jd.location}` : null,
      jd.experience_level ? `• Kinh nghiệm: ${jd.experience_level}` : null,
      jd.salary_range ? `• Mức lương: ${jd.salary_range}` : null,
      includeDocLink && jd.google_doc_url?.trim()
        ? `• Link JD chi tiết: ${jd.google_doc_url.trim()}`
        : null,
    ]
      .filter(Boolean)
      .join("\n"),
    responsibilities: jd.content_markdown?.trim()
      ? `MÔ TẢ CÔNG VIỆC & YÊU CẦU:\n${cleanTextForSocialCopy(jd.content_markdown)}`
      : null,
    requirements: null,
    working_hours: jd.working_hours?.trim()
      ? `THỜI GIAN LÀM VIỆC:\n${cleanTextForSocialCopy(jd.working_hours)}`
      : null,
    benefits: jd.benefits?.trim()
      ? `ĐÃI NGỘ & PHÚC LỢI:\n${cleanTextForSocialCopy(jd.benefits)}`
      : null,
    apply_info: [
      "THÔNG TIN & YÊU CẦU ỨNG TUYỂN:",
      `• Phụ trách tuyển dụng: ${profile.recruiter_name}`,
      profile.apply_email ? `• Email nhận CV: ${profile.apply_email}` : null,
      profile.apply_phone_zalo
        ? `• SĐT / Zalo hỗ trợ: ${profile.apply_phone_zalo}`
        : null,
      jd.apply_instruction?.trim()
        ? `• Yêu cầu nộp hồ sơ: ${jd.apply_instruction.trim()}`
        : profile.apply_instruction
        ? `• Yêu cầu nộp hồ sơ: ${profile.apply_instruction}`
        : null,
    ]
      .filter(Boolean)
      .join("\n"),
  };

  return order
    .filter((k) => !hidden.has(k))
    .map((k) => sections[k])
    .filter((b): b is string => Boolean(b && b.trim()))
    .join("\n\n");
}

export function buildShortJdAttachmentMessage(
  jd: JdExportInput,
  profile: RecruiterProfile
): string {
  const companyLine = getPublicCompany(jd, profile);
  const hasLink = Boolean(jd.google_doc_url?.trim());
  return [
    `Chào bạn, mình gửi bạn thông tin tuyển dụng vị trí ${jd.title || "đang mở"} (${companyLine}):`,
    jd.location ? `• Địa điểm: ${jd.location}` : null,
    jd.salary_range ? `• Thu nhập: ${jd.salary_range}` : null,
    jd.experience_level ? `• Yêu cầu kinh nghiệm: ${jd.experience_level}` : null,
    hasLink
      ? `• Xem JD chi tiết tại đây: ${jd.google_doc_url!.trim()}`
      : "• Chi tiết công việc & quyền lợi bạn xem trong file JD (PDF/Word) mình đính kèm bên dưới nhé.",
    "",
    "Cách ứng tuyển:",
    profile.apply_email ? `• Email: ${profile.apply_email}` : null,
    profile.apply_phone_zalo ? `• Zalo / SĐT: ${profile.apply_phone_zalo}` : null,
    jd.apply_instruction?.trim() || profile.apply_instruction
      ? `• Yêu cầu: ${(jd.apply_instruction?.trim() || profile.apply_instruction).trim()}`
      : null,
  ]
    .filter((x) => x !== null)
    .join("\n");
}

function buildCleanJdHtmlDocument(
  jd: JdExportInput,
  profile: RecruiterProfile
): string {
  const companyLine = getPublicCompany(jd, profile);
  const headerPrefix =
    profile.jd_header_prefix?.trim() || "THÔNG TIN TUYỂN DỤNG";
  const order =
    profile.jd_section_order && profile.jd_section_order.length > 0
      ? profile.jd_section_order
      : DEFAULT_JD_SECTION_ORDER;
  const hidden = new Set(profile.jd_hidden_sections ?? []);

  const toParagraphs = (raw: string) =>
    cleanTextForSocialCopy(raw)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p style="margin:4px 0;">${escapeHtml(l)}</p>`)
      .join("");

  const sectionHtml: Record<JdOutputSectionKey, string> = {
    header_info: `
      <div style="border-bottom:2px solid #5B5CE6;padding-bottom:14px;margin-bottom:18px;">
        <div style="font-size:11px;font-weight:700;color:#5B5CE6;text-transform:uppercase;letter-spacing:0.6px;">
          ${escapeHtml(headerPrefix)}
        </div>
        <h1 style="margin:6px 0 8px 0;font-size:22px;color:#111827;">
          ${escapeHtml(jd.title || "Vị trí tuyển dụng")}
        </h1>
        <div style="font-size:13px;color:#374151;line-height:1.7;">
          <div><strong>Đơn vị:</strong> ${escapeHtml(companyLine)}</div>
          ${jd.location ? `<div><strong>Địa điểm làm việc:</strong> ${escapeHtml(jd.location)}</div>` : ""}
          ${jd.salary_range ? `<div><strong>Thu nhập:</strong> ${escapeHtml(jd.salary_range)}</div>` : ""}
          ${jd.experience_level ? `<div><strong>Kinh nghiệm:</strong> ${escapeHtml(jd.experience_level)}</div>` : ""}
        </div>
      </div>`,
    responsibilities: jd.content_markdown?.trim()
      ? `<section style="margin-bottom:16px;">
          <h2 style="font-size:14px;color:#111827;border-left:4px solid #5B5CE6;padding-left:8px;margin:0 0 8px 0;">
            MÔ TẢ CÔNG VIỆC & YÊU CẦU
          </h2>
          <div style="font-size:13px;color:#1f2937;line-height:1.65;">
            ${toParagraphs(jd.content_markdown)}
          </div>
        </section>`
      : "",
    requirements: "",
    working_hours: jd.working_hours?.trim()
      ? `<section style="margin-bottom:16px;">
          <h2 style="font-size:14px;color:#111827;border-left:4px solid #5B5CE6;padding-left:8px;margin:0 0 8px 0;">
            THỜI GIAN LÀM VIỆC
          </h2>
          <div style="font-size:13px;color:#1f2937;line-height:1.65;">
            ${toParagraphs(jd.working_hours)}
          </div>
        </section>`
      : "",
    benefits: jd.benefits?.trim()
      ? `<section style="margin-bottom:16px;">
          <h2 style="font-size:14px;color:#111827;border-left:4px solid #5B5CE6;padding-left:8px;margin:0 0 8px 0;">
            ĐÃI NGỘ & PHÚC LỢI
          </h2>
          <div style="font-size:13px;color:#1f2937;line-height:1.65;">
            ${toParagraphs(jd.benefits)}
          </div>
        </section>`
      : "",
    apply_info: `
      <section style="margin-top:20px;padding:14px 16px;background:#F5F5FF;border:1px solid #D8D6FF;border-radius:10px;">
        <h2 style="font-size:13px;color:#4338CA;margin:0 0 8px 0;text-transform:uppercase;">
          THÔNG TIN & YÊU CẦU ỨNG TUYỂN
        </h2>
        <div style="font-size:13px;color:#1f2937;line-height:1.7;">
          <div><strong>Phụ trách tuyển dụng:</strong> ${escapeHtml(profile.recruiter_name)}</div>
          ${profile.apply_email ? `<div><strong>Email nhận CV:</strong> ${escapeHtml(profile.apply_email)}</div>` : ""}
          ${profile.apply_phone_zalo ? `<div><strong>SĐT / Zalo:</strong> ${escapeHtml(profile.apply_phone_zalo)}</div>` : ""}
          ${
            jd.apply_instruction?.trim() || profile.apply_instruction
              ? `<div><strong>Yêu cầu nộp hồ sơ:</strong> ${escapeHtml((jd.apply_instruction?.trim() || profile.apply_instruction).trim())}</div>`
              : ""
          }
        </div>
      </section>`,
  };

  const bodyHtml = order
    .filter((k) => !hidden.has(k))
    .map((k) => sectionHtml[k])
    .filter(Boolean)
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>JD - ${escapeHtml(jd.title || "Vị trí tuyển dụng")}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body {
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      color: #111827;
      max-width: 760px;
      margin: 0 auto;
      padding: 20px;
      background: #ffffff;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

/**
 * Tự tạo bản Word (.doc) sạch đẹp theo đúng thứ tự cấu hình (ẩn thông tin nội bộ & hoa hồng CTV)
 */
export function exportCleanJdWord(
  jd: JdExportInput,
  profile: RecruiterProfile
): void {
  const html = buildCleanJdHtmlDocument(jd, profile);
  const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safeName = (jd.title || "JD")
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 60);
  a.download = `JD_${safeName}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Tự tạo bản PDF A4 chuẩn đẹp (giữ chuẩn font tiếng Việt, ẩn hoàn toàn thông tin nội bộ)
 */
export function exportCleanJdPdf(
  jd: JdExportInput,
  profile: RecruiterProfile
): boolean {
  const html = buildCleanJdHtmlDocument(jd, profile);
  const win = window.open("", "_blank", "width=860,height=960");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
  return true;
}
