import type {
  CtvSubmissionTemplate,
  CvEvaluation,
  JobDescription,
  WorkspaceEntity,
} from "@/lib/types";
import { cleanTextForSocialCopy } from "@/lib/text-clean";

export const CTV_TEMPLATE_KIND_LABELS: Record<
  CtvSubmissionTemplate["kind"],
  string
> = {
  submit_cv: "Gửi CV cho bên CTV",
  interview_zalo: "Gửi lịch PV (Zalo)",
  interview_email: "Thư mời PV (Email)",
  result_cv: "Báo kết quả CV",
  result_interview: "Báo kết quả PV",
  other: "Mẫu khác",
};

export const CTV_TEMPLATE_VARIABLES: { key: string; label: string }[] = [
  { key: "{{ten_ung_vien}}", label: "Họ tên UV" },
  { key: "{{diem_phu_hop}}", label: "% phù hợp" },
  { key: "{{email}}", label: "Email UV" },
  { key: "{{sdt}}", label: "Số điện thoại" },
  { key: "{{nam_sinh}}", label: "Năm sinh" },
  { key: "{{muc_luong}}", label: "Lương mong muốn" },
  { key: "{{kinh_nghiem}}", label: "Kinh nghiệm" },
  { key: "{{noi_o}}", label: "Nơi ở hiện tại" },
  { key: "{{vi_tri}}", label: "Vị trí ứng tuyển" },
  { key: "{{ten_cong_ty}}", label: "Tên công ty" },
  { key: "{{diem_manh}}", label: "Điểm mạnh UV" },
  { key: "{{thoi_gian_nhan_viec}}", label: "TG nhận việc" },
  { key: "{{ngay_pv}}", label: "Ngày giờ PV" },
  { key: "{{dia_diem}}", label: "Địa điểm PV" },
  { key: "{{lien_he}}", label: "Người liên hệ" },
];

export const PRESET_CTV_TEMPLATES: Omit<CtvSubmissionTemplate, "id">[] = [
  {
    name: "Gửi CV chuẩn (Mã VT1 / Job thường)",
    kind: "submit_cv",
    job_code_tag: "VT1",
    channel: "Zalo Admin CTV",
    body: `- Tên ứng viên + %: {{ten_ung_vien}} ({{diem_phu_hop}})
- Mail: {{email}}
- Số đt: {{sdt}}
- Năm sinh: {{nam_sinh}}
- Mức lương mong muốn: {{muc_luong}}
- Thời gian nhận việc: {{thoi_gian_nhan_viec}}
- Nơi ở hiện tại (tỉnh): {{noi_o}}
- Vị trí ứng tuyển + tên công ty: {{vi_tri}} - {{ten_cong_ty}}`,
  },
  {
    name: "Gửi CV kèm Điểm mạnh (Mã VT2 - VT3 - VT5)",
    kind: "submit_cv",
    job_code_tag: "VT2-VT3-VT5",
    channel: "Zalo Admin CTV",
    body: `- Tên ứng viên + %: {{ten_ung_vien}} ({{diem_phu_hop}})
- Mail: {{email}}
- Số đt: {{sdt}}
- Năm sinh: {{nam_sinh}}
- Mức lương mong muốn: {{muc_luong}}
- Thời gian nhận việc: {{thoi_gian_nhan_viec}}
- Vị trí ứng tuyển + tên công ty: {{vi_tri}} - {{ten_cong_ty}}
- Điểm mạnh UV: {{diem_manh}}`,
  },
  {
    name: "Gửi CV đầy đủ (Mã VT4 - Thêm KN & Quê quán)",
    kind: "submit_cv",
    job_code_tag: "VT4",
    channel: "Zalo Admin CTV",
    body: `- Tên ứng viên + %: {{ten_ung_vien}} ({{diem_phu_hop}})
- Mail: {{email}}
- Số đt: {{sdt}}
- Năm sinh: {{nam_sinh}}
- Mức lương mong muốn: {{muc_luong}}
- Số năm kinh nghiệm: {{kinh_nghiem}}
- Thời gian nhận việc: {{thoi_gian_nhan_viec}}
- Quê quán: {{noi_o}}
- Nơi ở hiện tại (tỉnh): {{noi_o}}
- Vị trí ứng tuyển + tên công ty: {{vi_tri}} - {{ten_cong_ty}}`,
  },
  {
    name: "Gửi thông tin UV Phổ thông / Chốt lịch PV (Zalo)",
    kind: "submit_cv",
    job_code_tag: "LĐPT",
    channel: "Zalo Admin CTV",
    body: `THÔNG TIN ỨNG VIÊN HẸN PHỎNG VẤN
- Vị trí: {{vi_tri}}
- Họ tên: {{ten_ung_vien}}
- Năm sinh: {{nam_sinh}}
- Số điện thoại: {{sdt}}
- Ngày giờ hẹn phỏng vấn: {{ngay_pv}}
- Nơi ở hiện tại: {{noi_o}}`,
  },
  {
    name: "Gửi Lịch Phỏng Vấn cho Ứng viên (Zalo - LĐPT)",
    kind: "interview_zalo",
    job_code_tag: "LĐPT",
    channel: "Zalo Ứng viên",
    body: `LỊCH PHỎNG VẤN - {{ten_ung_vien}}

- Tên đơn vị: {{ten_cong_ty}}
- Vị trí: {{vi_tri}}
- Thời gian: {{ngay_pv}}
- Địa điểm: {{dia_diem}}
- Liên hệ: {{lien_he}}

Vui lòng sắp xếp thời gian đến trước giờ hẹn 10 phút để buổi phỏng vấn diễn ra đúng lịch trình.`,
  },
  {
    name: "Thư mời phỏng vấn (Email - Văn phòng)",
    kind: "interview_email",
    job_code_tag: "VP",
    channel: "Email (nhớ CC Admin nếu bên CTV yêu cầu)",
    body: `THƯ MỜI PHỎNG VẤN VỊ TRÍ {{vi_tri}}

Thân gửi {{ten_ung_vien}},

Cảm ơn bạn đã quan tâm và ứng tuyển vào vị trí {{vi_tri}} tại {{ten_cong_ty}}.

Sau khi tìm hiểu và trao đổi về CV của bạn, chúng tôi nhận thấy bạn có những kinh nghiệm và kỹ năng phù hợp với vị trí này. Vì vậy, chúng tôi trân trọng mời bạn tới tham dự buổi phỏng vấn với thông tin như sau:

Thời gian: {{ngay_pv}}
Địa điểm: {{dia_diem}}
Người liên hệ: {{lien_he}}

Nếu bạn có thể tham gia, vui lòng xác nhận bằng cách phản hồi email này.
Vui lòng đến trước giờ hẹn 10 phút để buổi phỏng vấn diễn ra đúng lịch trình.

Rất mong được gặp bạn tại buổi phỏng vấn.
Trân trọng.`,
  },
  {
    name: "Thông báo kết quả CV (Từ chối lịch sự)",
    kind: "result_cv",
    job_code_tag: null,
    channel: "Zalo / Email Ứng viên",
    body: `[Thông báo kết quả ứng tuyển]

Thân gửi {{ten_ung_vien}},

Cảm ơn bạn đã quan tâm và ứng tuyển vị trí {{vi_tri}} tại {{ten_cong_ty}}.

Sau khi xem xét hồ sơ, rất tiếc chúng tôi nhận thấy kinh nghiệm và năng lực hiện tại của bạn chưa hoàn toàn phù hợp với các yêu cầu của vị trí này.

Chúng tôi trân trọng sự quan tâm của bạn và hy vọng sẽ có cơ hội kết nối với bạn ở những vị trí phù hợp hơn trong tương lai.

Kính chúc bạn nhiều sức khỏe và thành công trên con đường sự nghiệp.
Trân trọng.`,
  },
];

/**
 * Tự động chuyển các dòng mẫu trống copy/nhập từ Excel CTV
 * (VD: "- Tên ứng viên + % :", "- Mail :", "- Số đt :", "LỊCH PHỎNG VẤN - TÊN UV", "Thân gửi ...")
 * thành biến {{...}} để hệ thống tự động điền 100% thông tin ứng viên khi gửi!
 */
export function tokenizeRawCtvTemplate(raw: string): string {
  const lines = raw.split(/\r?\n/);
  const mapped = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    const lower = trimmed.toLowerCase();

    // Header / greeting patterns (hỗ trợ cả dấu "..." lẫn Unicode ellipsis "…")
    if (/^lịch phỏng vấn\s*-\s*tên\s*uv/i.test(trimmed)) {
      return "LỊCH PHỎNG VẤN - {{ten_ung_vien}}";
    }
    if (/^thư mời phỏng vấn vị trí\s*[.…]+/i.test(trimmed)) {
      return "THƯ MỜI PHỎNG VẤN VỊ TRÍ {{vi_tri}}";
    }
    if (/^thân gửi\s*[.…]+/i.test(trimmed)) {
      return "Thân gửi {{ten_ung_vien}},";
    }
    if (/vị trí\s*[.…]+\s*tại\s*[.…]+/i.test(trimmed)) {
      return trimmed.replace(
        /vị trí\s*[.…]+\s*tại\s*[.…]+/i,
        "vị trí {{vi_tri}} tại {{ten_cong_ty}}"
      );
    }
    if (trimmed.includes("[Tên vị trí]")) {
      return trimmed
        .replace(/\[Tên vị trí\]/gi, "{{vi_tri}}")
        .replace(/tại công ty[.…]+/i, "tại {{ten_cong_ty}}");
    }

    // Label: blank (or "..." / "…" / "(VNĐ)") patterns
    const colonIdx = line.indexOf(":");
    if (colonIdx !== -1) {
      const labelPart = line.slice(0, colonIdx).trim();
      const valPart = line.slice(colonIdx + 1).trim();
      const labelLower = labelPart.toLowerCase();
      const isBlankOrDots =
        valPart === "" ||
        /^[.…\s/hngàythángnăm0-9()vnđtr]+$/i.test(valPart) &&
          (valPart.includes("...") || valPart.includes("…"));

      if (isBlankOrDots || lower.includes("điểm mạnh uv")) {
        if (labelLower.includes("tên ứng viên") && labelLower.includes("%")) {
          return `${labelPart}: {{ten_ung_vien}} ({{diem_phu_hop}})`;
        }
        if (labelLower.includes("tên ứng viên") || labelLower.includes("họ tên")) {
          return `${labelPart}: {{ten_ung_vien}}`;
        }
        if (labelLower.includes("mail")) {
          return `${labelPart}: {{email}}`;
        }
        if (labelLower.includes("số đt") || labelLower.includes("sđt") || labelLower.includes("điện thoại")) {
          return `${labelPart}: {{sdt}}`;
        }
        if (labelLower.includes("năm sinh")) {
          return `${labelPart}: {{nam_sinh}}`;
        }
        if (labelLower.includes("mức lương") || labelLower.includes("lương mong muốn")) {
          return `${labelPart}: {{muc_luong}}`;
        }
        if (labelLower.includes("kinh nghiệm")) {
          return `${labelPart}: {{kinh_nghiem}}`;
        }
        if (labelLower.includes("thời gian nhận việc")) {
          return `${labelPart}: {{thoi_gian_nhan_viec}}`;
        }
        if (labelLower.includes("nơi ở") || labelLower.includes("quê quán")) {
          return `${labelPart}: {{noi_o}}`;
        }
        if (labelLower.includes("vị trí") && labelLower.includes("công ty")) {
          return `${labelPart}: {{vi_tri}} - {{ten_cong_ty}}`;
        }
        if (labelLower.includes("tên đơn vị") || labelLower.includes("tên công ty")) {
          return `${labelPart}: {{ten_cong_ty}}`;
        }
        if (labelLower.includes("vị trí")) {
          return `${labelPart}: {{vi_tri}}`;
        }
        if (
          (labelLower.includes("thời gian") && !labelLower.includes("làm việc")) ||
          labelLower.includes("ngày giờ")
        ) {
          return `${labelPart}: {{ngay_pv}}`;
        }
        if (labelLower.includes("địa điểm")) {
          return `${labelPart}: {{dia_diem}}`;
        }
        if (labelLower.includes("liên hệ")) {
          return `${labelPart}: {{lien_he}}`;
        }
        if (labelLower.includes("điểm mạnh")) {
          return `- Điểm mạnh UV: {{diem_manh}}`;
        }
      }
    }

    // Handle "- Điểm mạnh UV (2-3 dòng...)" without colon
    if (lower.includes("điểm mạnh uv")) {
      return "- Điểm mạnh UV: {{diem_manh}}";
    }

    return line;
  });

  return mapped.join("\n");
}

export function fillCtvTemplate(
  body: string,
  ctx: {
    cv: CvEvaluation;
    jd?: JobDescription | null;
    workspace?: WorkspaceEntity | null;
    templateKind?: CtvSubmissionTemplate["kind"];
    custom?: {
      ngay_pv?: string;
      thoi_gian_nhan_viec?: string;
      lien_he?: string;
      dia_diem?: string;
    };
  }
): string {
  const { cv, jd, workspace, templateKind, custom } = ctx;
  // Blind JD Guard: Chỉ hiện tên công ty thật khi gửi nội bộ cho Admin CTV (submit_cv).
  // Khi gửi cho ứng viên (interview/result), nếu JD đang bật Ẩn danh thì dùng tên hiển thị công khai!
  const isCandidateFacing = templateKind && templateKind !== "submit_cv";
  const isBlindExternal = jd?.source_type === "external" && jd?.is_blind;
  const company =
    isCandidateFacing && isBlindExternal
      ? jd?.public_company_alias?.trim() || "Doanh nghiệp đối tác"
      : jd?.internal_company_name?.trim() ||
        jd?.public_company_alias?.trim() ||
        workspace?.name ||
        "[Tên công ty]";
  const strengths =
    cv.matched_criteria.length > 0
      ? cv.matched_criteria.slice(0, 3).join("; ")
      : cv.summary || "[Chưa có điểm mạnh]";

  const map: Record<string, string> = {
    "{{ten_ung_vien}}": cv.candidate_name || "[Họ tên ứng viên]",
    "{{diem_phu_hop}}": `${cv.match_score}%`,
    "{{email}}": cv.candidate_email || "[Chưa có email]",
    "{{sdt}}": cv.candidate_phone || "[Chưa có SĐT]",
    "{{nam_sinh}}": cv.birth_year ? String(cv.birth_year) : "[Chưa có năm sinh]",
    "{{muc_luong}}": cv.expected_salary || "[Thỏa thuận]",
    "{{kinh_nghiem}}": cv.experience_summary || "[Chưa có tóm tắt KN]",
    "{{noi_o}}": cv.living_location || "[Chưa có nơi ở]",
    "{{vi_tri}}": jd?.title || "[Vị trí ứng tuyển]",
    "{{ten_cong_ty}}": company,
    "{{diem_manh}}": strengths,
    "{{thoi_gian_nhan_viec}}":
      custom?.thoi_gian_nhan_viec?.trim() || "[Nhận việc ngay / Trao đổi]",
    "{{ngay_pv}}": custom?.ngay_pv?.trim() || "[Ngày giờ phỏng vấn]",
    "{{dia_diem}}":
      custom?.dia_diem?.trim() || jd?.location || "[Địa điểm phỏng vấn]",
    "{{lien_he}}":
      custom?.lien_he?.trim() || workspace?.admin_contact || "[Người liên hệ]",
  };

  let out = tokenizeRawCtvTemplate(body);
  for (const [token, value] of Object.entries(map)) {
    out = out.split(token).join(value);
  }
  return cleanTextForSocialCopy(out);
}
