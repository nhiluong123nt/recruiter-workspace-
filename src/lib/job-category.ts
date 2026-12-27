import type { JdJobCategory } from "@/lib/types";

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

export function detectJobCategory(
  title: string,
  industry = "",
  desc = ""
): JdJobCategory {
  const hay = norm(`${title} ${industry} ${desc}`);
  const laborKeywords = [
    "thời vụ",
    "phổ thông",
    "lđpt",
    "công nhân",
    "sản xuất",
    "sơ chế",
    "đóng gói",
    "lắp ráp",
    "bánh bao",
    "bánh kẹo",
    "nhà máy",
    "thủ kho",
    "nhân viên kho",
    "bảo vệ",
    "buồng phòng",
    "housekeeping",
    "lái xe",
    "giao hàng",
    "bếp trưởng",
    "phụ bếp",
    "nhân viên order",
    "tạp vụ",
    "vận hành máy",
  ];
  return laborKeywords.some((k) => hay.includes(k)) ? "labor" : "office";
}

export function cleanIndustryTabName(tabName: string): string {
  const cleaned = tabName.replace(/^[\d.\-\s_]+/, "").trim();
  const l = norm(cleaned);
  if (
    !cleaned ||
    l.includes("sheet") ||
    l.includes("trang tính") ||
    l.includes("danh sách") ||
    l.includes("vị trí") ||
    l.includes("tổng hợp") ||
    l.includes("job") ||
    l.includes("câu hỏi") ||
    l.includes("thắc mắc") ||
    l.includes("hướng dẫn") ||
    l.includes("quy trình") ||
    l.includes("thông tin chương trình")
  ) {
    return "";
  }
  const knownAliases: Record<string, string> = {
    saletelesale: "Sale / Telesale",
    "sale-telesale": "Sale / Telesale",
    "quản lývận hànhqaqc": "Quản lý / Vận hành / QA-QC",
    "quản lývận hành": "Quản lý / Vận hành",
    "mkttruyền thông": "Marketing / Truyền thông",
    "hành chínhnhân sự": "Hành chính / Nhân sự",
    hcns: "Hành chính / Nhân sự",
    "kế toántài chính": "Kế toán / Tài chính",
    "kỹ thuậtthiết kế": "Kỹ thuật / Thiết kế",
  };
  const compact = l.replace(/\s+/g, " ");
  if (knownAliases[compact]) return knownAliases[compact];
  if (knownAliases[l.replace(/\s+/g, "")]) return knownAliases[l.replace(/\s+/g, "")];
  return cleaned;
}
