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
  | "job_category"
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
  | "public_share_url"
>;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getDirectSendCompany(jd: JdExportInput, profile: RecruiterProfile): string {
  // Khi gửi trực tiếp 1-1 cho ứng viên (Copy JD / PDF / Word), luôn hiện tên công ty thật nếu có.
  // Chế độ ẩn danh (Blind JD) chỉ áp dụng khi đăng bài công khai MXH & làm Poster!
  return (
    jd.internal_company_name?.trim() ||
    jd.public_company_alias?.trim() ||
    profile.recruiter_name
  );
}

function toZaloDigits(phone?: string | null): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "");
}

function buildApplyChannelsLines(
  jd: JdExportInput,
  profile: RecruiterProfile
): string[] {
  const email = profile.apply_email?.trim();
  const zalo = profile.apply_phone_zalo?.trim();
  const defaultByCat =
    jd.job_category === "labor" && profile.apply_instruction_labor?.trim()
      ? profile.apply_instruction_labor.trim()
      : profile.apply_instruction?.trim() || "";
  const instruction = (jd.apply_instruction?.trim() || defaultByCat).trim();

  const lines: string[] = [
    "CÁCH THỨC ỨNG TUYỂN (GỬI EMAIL HOẶC ZALO):",
    `• Phụ trách tuyển dụng: ${profile.recruiter_name}`,
  ];

  if (email) {
    lines.push(`• Cách 1 — Gửi CV qua Email: ${email}`);
  }
  if (zalo) {
    lines.push(`• Cách 2 — Gửi CV / Nhắn trực tiếp qua Zalo: ${zalo}`);
  }
  if (!email && !zalo) {
    lines.push("• Liên hệ trực tiếp qua Email hoặc Zalo người gửi JD này.");
  }
  if (instruction) {
    lines.push(`• Yêu cầu khi gửi hồ sơ: ${instruction}`);
  }
  return lines;
}

export function buildCleanJdText(
  jd: JdExportInput,
  profile: RecruiterProfile,
  includeDocLink = true
): string {
  const companyLine = getDirectSendCompany(jd, profile);
  const headerPrefix =
    profile.jd_header_prefix?.trim() || "THÔNG TIN TUYỂN DỤNG:";
  const rawHours = jd.working_hours?.trim()
    ? cleanTextForSocialCopy(jd.working_hours)
    : jd.source_type === "internal"
    ? profile.default_working_hours?.trim() || ""
    : "";
  const workingHoursClean = rawHours
    .replace(/^(?:giờ làm việc|thời gian làm việc)\s*:?\s*\n?/i, "")
    .trim();
  const applyLines = buildApplyChannelsLines(jd, profile);
  // Khi gửi 1-1 cho ứng viên: ưu tiên Link JD công khai của bạn, nếu chưa tạo thì lấy Link Google Docs gốc
  const safeLink = jd.public_share_url?.trim()
    ? jd.public_share_url.trim()
    : includeDocLink && jd.google_doc_url?.trim()
    ? jd.google_doc_url.trim()
    : null;

  const lines = [
    `${headerPrefix} ${jd.title || "Vị trí tuyển dụng"}`,
    `• Tên công ty: ${companyLine}`,
    jd.location ? `• Địa chỉ: ${jd.location}` : null,
    safeLink
      ? `• Link JD: ${safeLink}`
      : "• Link JD: (Xem file PDF / Word đính kèm)",
    workingHoursClean ? `• Thời gian làm việc: ${workingHoursClean}` : null,
    "",
    ...applyLines,
  ].filter((x): x is string => x !== null);

  return lines.join("\n");
}

export function buildShortJdAttachmentMessage(
  jd: JdExportInput,
  profile: RecruiterProfile
): string {
  return buildCleanJdText(jd, profile, true);
}

function buildCleanJdHtmlDocument(
  jd: JdExportInput,
  profile: RecruiterProfile
): string {
  const companyLine = getDirectSendCompany(jd, profile);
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
          CÁCH THỨC ỨNG TUYỂN (GỬI EMAIL HOẶC ZALO)
        </h2>
        <div style="font-size:13px;color:#1f2937;line-height:1.75;">
          <div><strong>Phụ trách tuyển dụng:</strong> ${escapeHtml(profile.recruiter_name)}</div>
          ${
            profile.apply_email?.trim()
              ? `<div><strong>Cách 1 — Gửi CV qua Email:</strong> <a href="mailto:${escapeHtml(profile.apply_email.trim())}" style="color:#4338CA;text-decoration:underline;">${escapeHtml(profile.apply_email.trim())}</a></div>`
              : ""
          }
          ${
            profile.apply_phone_zalo?.trim()
              ? `<div><strong>Cách 2 — Nhắn tin / Gửi CV qua Zalo:</strong> ${
                  toZaloDigits(profile.apply_phone_zalo).length >= 9
                    ? `<a href="https://zalo.me/${toZaloDigits(profile.apply_phone_zalo)}" style="color:#4338CA;text-decoration:underline;">${escapeHtml(profile.apply_phone_zalo.trim())}</a>`
                    : escapeHtml(profile.apply_phone_zalo.trim())
                }</div>`
              : ""
          }
          ${
            (() => {
              const fallbackApply =
                jd.job_category === "labor" && profile.apply_instruction_labor?.trim()
                  ? profile.apply_instruction_labor.trim()
                  : profile.apply_instruction?.trim() || "";
              const finalApply = (jd.apply_instruction?.trim() || fallbackApply).trim();
              return finalApply
                ? `<div><strong>Yêu cầu khi gửi hồ sơ:</strong> ${escapeHtml(finalApply)}</div>`
                : "";
            })()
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
