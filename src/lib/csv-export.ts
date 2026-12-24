import type { CvEvaluation, CvFolder, JobDescription } from "@/lib/types";

const VERDICT_LABEL: Record<CvEvaluation["verdict"], string> = {
  pass: "Đạt",
  fail: "Không đạt",
  review: "Cần xem thêm",
};

const STAGE_LABEL: Record<CvEvaluation["stage"], string> = {
  new: "Mới",
  contacted: "Đã phản hồi",
  interview: "Phỏng vấn",
  offer: "Offer",
  hired: "Nhận việc",
  rejected: "Loại",
};

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCvsCsv(
  cvs: CvEvaluation[],
  jds: JobDescription[],
  folders: CvFolder[]
): string {
  const jdMap = new Map(jds.map((j) => [j.id, j.title]));
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  const headers = [
    "Thời gian nhận",
    "Họ tên ứng viên",
    "Năm sinh",
    "Tuổi",
    "Số điện thoại",
    "Email",
    "Địa điểm sống",
    "Mức lương mong muốn",
    "Nguồn ứng viên",
    "Vị trí / JD",
    "Thư mục lưu trữ",
    "Kết quả",
    "Mức độ đạt (%)",
    "Kinh nghiệm",
    "Trạng thái xử lý",
    "File CV gốc",
    "Tóm tắt AI",
    "Ghi chú cá nhân",
  ];

  const rows = cvs.map((cv) => [
    new Date(cv.created_at).toLocaleString("vi-VN"),
    cv.candidate_name ?? "",
    cv.birth_year ?? "",
    cv.age ?? "",
    cv.candidate_phone ?? "",
    cv.candidate_email ?? "",
    cv.living_location ?? "",
    cv.expected_salary ?? "",
    cv.candidate_source ?? "",
    jdMap.get(cv.jd_id) ?? "",
    cv.folder_id ? folderMap.get(cv.folder_id) ?? "" : "",
    VERDICT_LABEL[cv.verdict],
    `${cv.match_score}%`,
    cv.experience_summary ?? "",
    STAGE_LABEL[cv.stage],
    cv.cv_file_name,
    cv.summary,
    cv.recruiter_notes ?? "",
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  // UTF-8 BOM để mở trực tiếp trên Excel không bị lỗi font tiếng Việt
  return "\uFEFF" + lines.join("\r\n");
}
