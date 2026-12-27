import type { CvEvaluation, CvFolder, JobDescription } from "@/lib/types";

const VERDICT_LABEL: Record<CvEvaluation["verdict"], string> = {
  pass: "Đạt",
  fail: "Không đạt",
  review: "Cần xem thêm",
};

const STAGE_LABEL: Record<CvEvaluation["stage"], string> = {
  new: "Mới",
  contacted: "Đã phản hồi",
  interview: "Đi phỏng vấn",
  no_show: "Không đi phỏng vấn",
  offer: "Đã gửi Offer",
  offer_declined: "Từ chối Offer",
  probation: "Đang thử việc",
  hired: "Đạt thử việc / Chính thức",
  rejected: "Loại",
};

const COMMISSION_LABEL: Record<string, string> = {
  none: "Chưa phát sinh",
  submitted: "Đã gửi đối tác",
  warranty: "Đang bảo hành / Đếm công",
  eligible: "Đủ điều kiện thanh toán",
  paid: "Đã nhận tiền HH",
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
  const jdMap = new Map(jds.map((j) => [j.id, j]));
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  const headers = [
    "Mã UV",
    "Thời gian nhận",
    "Họ tên ứng viên",
    "Năm sinh",
    "Tuổi",
    "Số điện thoại",
    "Email",
    "Địa điểm sống",
    "Range lương công ty (JD)",
    "Mức lương mong muốn",
    "Nguồn ứng viên",
    "Vị trí / JD",
    "Thư mục lưu trữ",
    "Kết quả",
    "Mức độ đạt (%)",
    "Kinh nghiệm",
    "Trạng thái xử lý",
    "Ngày bắt đầu thử việc",
    "Số ngày thử việc",
    "Kết quả thử việc",
    "Ngày gửi đối tác (CTV)",
    "Hoa hồng dự kiến (VNĐ)",
    "Trạng thái đối soát HH",
    "Ngày hết bảo hành / đủ công",
    "Ngày đã nhận tiền HH",
    "File CV gốc",
    "Tóm tắt AI",
    "Ghi chú cá nhân",
  ];

  const rows = cvs.map((cv) => {
    const jd = jdMap.get(cv.jd_id);
    return [
      cv.applicant_code ?? "",
      new Date(cv.created_at).toLocaleString("vi-VN"),
      cv.candidate_name ?? "",
      cv.birth_year ?? "",
      cv.age ?? "",
      cv.candidate_phone ?? "",
      cv.candidate_email ?? "",
      cv.living_location ?? "",
      jd?.salary_range ?? "",
      cv.expected_salary ?? "",
      cv.candidate_source ?? "",
      jd?.title ?? "",
      cv.folder_id ? folderMap.get(cv.folder_id) ?? "" : "",
      VERDICT_LABEL[cv.verdict],
      `${cv.match_score}%`,
      cv.experience_summary ?? "",
      STAGE_LABEL[cv.stage],
      cv.probation_start_date ?? "",
      cv.probation_days ?? "",
      cv.probation_status ?? "",
      cv.submitted_to_partner_at
        ? new Date(cv.submitted_to_partner_at).toLocaleDateString("vi-VN")
        : "",
      cv.commission_amount ?? "",
      cv.commission_status ? COMMISSION_LABEL[cv.commission_status] ?? "" : "",
      cv.warranty_end_date ?? "",
      cv.commission_paid_at ?? "",
      cv.cv_file_name,
      cv.summary,
      cv.recruiter_notes ?? "",
    ];
  });

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  // UTF-8 BOM để mở trực tiếp trên Excel không bị lỗi font tiếng Việt
  return "\uFEFF" + lines.join("\r\n");
}
