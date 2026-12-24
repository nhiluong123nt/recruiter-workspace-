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

/**
 * BLIND JD GUARD (Architecture Invariant — 01-system-context.md & 05-data-architecture.md)
 * Tuyệt đối không đưa internal_company_name hoặc internal_notes ra ngoài
 * khi JD thuộc nguồn ngoài và đang bật chế độ ẩn danh (is_blind = true).
 */
export function sanitizeJdForPublic(jd: JobDescription): PublicJdPayload {
  const isBlindExternal = jd.source_type === "external" && jd.is_blind;

  const companyDisplay = isBlindExternal
    ? jd.public_company_alias?.trim() || "Doanh nghiệp đối tác (ẩn danh)"
    : jd.internal_company_name?.trim() ||
      jd.public_company_alias?.trim() ||
      "Công ty chúng tôi";

  return {
    title: jd.title,
    company_display: companyDisplay,
    domain: jd.domain,
    industry: jd.industry,
    location: jd.location,
    experience_level: jd.experience_level,
    salary_range: jd.salary_range?.trim() || "Thỏa thuận cạnh tranh",
    content_markdown: jd.content_markdown,
  };
}
