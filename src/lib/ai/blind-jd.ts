import type { JobDescription } from "@/lib/types";

export interface PublicJdPayload {
  title: string;
  company_display: string;
  domain: string;
  industry: string;
  location: string;
  experience_level: string;
  salary_range: string;
  content_markdown: string;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function scrubCompanyName(text: string, companyName?: string | null, replacement = "Doanh nghiệp đối tác"): string {
  if (!text || !companyName) return text;
  const cleaned = companyName
    .replace(/\(không public[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length < 3) return text;
  const rx = new RegExp(escapeRegExp(cleaned), "gi");
  return text.replace(rx, replacement);
}

/**
 * BLIND JD GUARD (Architecture Invariant — 01-system-context.md & 05-data-architecture.md)
 * Tuyệt đối không đưa internal_company_name hoặc internal_notes ra ngoài
 * khi JD thuộc nguồn ngoài và đang bật chế độ ẩn danh (is_blind = true).
 */
export function sanitizeJdForPublic(jd: JobDescription): PublicJdPayload {
  const isBlindExternal = jd.source_type === "external" && jd.is_blind;

  const companyDisplay = isBlindExternal
    ? jd.public_company_alias?.trim() || "Doanh nghiệp đối tác"
    : jd.internal_company_name?.trim() ||
      jd.public_company_alias?.trim() ||
      "Công ty chúng tôi";

  return {
    title: isBlindExternal
      ? scrubCompanyName(jd.title, jd.internal_company_name, companyDisplay)
      : jd.title,
    company_display: companyDisplay,
    domain: jd.domain,
    industry: jd.industry,
    location: isBlindExternal
      ? scrubCompanyName(jd.location, jd.internal_company_name, companyDisplay)
      : jd.location,
    experience_level: jd.experience_level,
    salary_range: jd.salary_range?.trim() || "Thỏa thuận cạnh tranh",
    content_markdown: isBlindExternal
      ? scrubCompanyName(jd.content_markdown, jd.internal_company_name, companyDisplay)
      : jd.content_markdown,
  };
}
