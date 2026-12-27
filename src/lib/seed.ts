import type {
  CvEvaluation,
  CvFolder,
  InterviewEvent,
  JobDescription,
  RecruiterProfile,
  ReplyTemplate,
  SocialPost,
  WorkspaceEntity,
} from "@/lib/types";

export const DEFAULT_WORKSPACES: WorkspaceEntity[] = [
  {
    id: "ws-ctv-a",
    name: "CTV Công ty A",
    kind: "ctv",
    sheet_url: null,
    auto_blind: true,
    last_synced_at: null,
  },
  {
    id: "ws-ctv-b",
    name: "CTV Công ty B",
    kind: "ctv",
    sheet_url: null,
    auto_blind: true,
    last_synced_at: null,
  },
];

export const DEFAULT_RECRUITER_PROFILE: RecruiterProfile = {
  recruiter_name: "CTV Tuyển dụng (Cá nhân)",
  apply_email: "tuyendung@example.com",
  apply_phone_zalo: "090x xxx xxx",
  apply_instruction:
    "Gửi CV ứng tuyển kèm tiêu đề: [Vị trí] - [Họ tên] - [SĐT] (hoặc nhắn trực tiếp qua Zalo).",
  apply_instruction_labor:
    "Nhắn Họ tên, Năm sinh, SĐT, Nơi ở hiện tại và Ngày giờ có thể đi phỏng vấn qua Zalo.",
  default_working_hours: "",
  default_benefits: "",
};

const now = new Date().toISOString();
const todayStr = now.slice(0, 10);

export const DEFAULT_DOMAINS: string[] = [
  "Công nghệ thông tin (IT)",
  "Kinh doanh / Sales",
  "Marketing / Truyền thông",
  "Nhân sự / Hành chính (HR)",
  "Tài chính / Kế toán",
  "Vận hành / Chuỗi cung ứng",
  "Thiết kế / Sáng tạo",
  "Chăm sóc khách hàng",
  "Sản xuất / Kỹ thuật",
];

export const DEFAULT_INDUSTRIES: string[] = [
  "Phần mềm / SaaS",
  "Fintech / Tài chính - Ngân hàng",
  "Thương mại điện tử (E-commerce)",
  "Bất động sản / Xây dựng",
  "Bán lẻ / FMCG",
  "Giáo dục / EdTech",
  "Y tế / Dược phẩm",
  "Logistics / Xuất nhập khẩu",
  "Sản xuất / Công nghiệp",
  "Agency / Dịch vụ",
];

export const DEFAULT_SOURCES: string[] = [
  "Google Sheet nguồn ngoài",
  "Đối tác Headhunt / Agency",
  "Khách hàng doanh nghiệp",
  "Cộng tác viên tuyển dụng",
];

export const SEED_JDS: JobDescription[] = [
  {
    id: "jd-demo-2",
    workspace_id: "ws-ctv-a",
    title: "Trưởng nhóm Kinh doanh B2B (Enterprise Sales)",
    source_type: "external",
    source_name: "Google Sheet nguồn ngoài",
    is_blind: true,
    internal_company_name: "Đối tác Fintech ABC",
    internal_notes: "Phí dịch vụ 1.5 tháng lương. Liên hệ chị Lan HRD trước khi gửi CV.",
    public_company_alias: "Doanh nghiệp Fintech Top đầu tại Việt Nam",
    domain: "Kinh doanh / Sales",
    industry: "Fintech / Tài chính",
    location: "Hà Nội",
    experience_level: "4+ năm",
    salary_range: "25 - 40 triệu + Hoa hồng",
    headcount: 1,
    deadline: "2027-01-30",
    status: "open",
    content_markdown:
      "## Mô tả công việc\n- Xây dựng và mở rộng tệp khách hàng doanh nghiệp B2B.\n- Quản lý đội ngũ 4-6 nhân viên kinh doanh.\n\n## Yêu cầu\n- Tối thiểu 4 năm kinh nghiệm B2B Sales, có 1 năm ở vị trí Leader.\n- Kỹ năng đàm phán, thuyết trình và lập kế hoạch doanh số tốt.",
    google_doc_url: null,
    last_synced_at: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  },
];

export const SEED_FOLDERS: CvFolder[] = [
  {
    id: "folder-fail",
    workspace_id: "ws-ctv-a",
    jd_id: "jd-demo-2",
    name: "Sales B2B — Lưu kho / Không đạt",
    color: "#DC2626",
    deleted_at: null,
    created_at: now,
  },
];

export const SEED_CVS: CvEvaluation[] = [
  {
    id: "cv-demo-2",
    workspace_id: "ws-ctv-a",
    applicant_code: "UV-001",
    jd_id: "jd-demo-2",
    folder_id: "folder-fail",
    candidate_name: "Trần Thu Hà",
    birth_year: null,
    age: null,
    candidate_phone: null,
    candidate_email: "thuha.sales@example.com",
    social_link: null,
    living_location: null,
    expected_salary: null,
    candidate_source: "Threads",
    experience_summary: "1.5 năm — Sales Executive",
    cv_file_name: "TranThuHa_CV.docx",
    verdict: "fail",
    is_talent_pool: true,
    match_score: 46,
    matched_criteria: ["Kỹ năng giao tiếp & chăm sóc khách hàng tốt"],
    missing_criteria: [
      "Chưa đủ 4 năm kinh nghiệm B2B Sales",
      "Chưa có kinh nghiệm quản lý đội nhóm",
    ],
    red_flags: ["Thay đổi 2 công ty trong vòng 14 tháng"],
    summary:
      "Chưa đạt yêu cầu cấp bậc Trưởng nhóm (46%). Các trường Năm sinh, SĐT, Địa điểm sống, Mức lương mong muốn được để trống vì CV không ghi.",
    suggested_questions: [
      "Bạn có quan tâm vị trí chuyên viên Sales B2B khác phù hợp hơn không?",
    ],
    suggested_other_jds: [],
    stage: "no_show",
    probation_status: "none",
    recruiter_notes: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  },
];

export const SEED_POSTS: SocialPost[] = [
  {
    id: "post-demo-2",
    workspace_id: "ws-ctv-a",
    jd_id: "jd-demo-2",
    title: "[LinkedIn] Trưởng nhóm Kinh doanh B2B (Blind JD)",
    platform: "linkedin",
    angle: "growth",
    content:
      "Cơ hội dẫn dắt đội ngũ Enterprise Sales tại một Doanh nghiệp Fintech Top đầu tại Việt Nam (Hà Nội).\n\n- Quy mô đội ngũ: 4 - 6 chuyên viên kinh doanh B2B\n- Thu nhập: 25 - 40 triệu + cơ chế hoa hồng không giới hạn\n- Yêu cầu: 4+ năm B2B Sales, tối thiểu 1 năm vai trò Leader\n\nInbox trực tiếp để trao đổi bảo mật về lộ trình và gói đãi ngộ chi tiết.",
    previous_content: null,
    hashtags: ["#B2BSales", "#FintechVietnam", "#HiringHanoi"],
    deleted_at: null,
    created_at: now,
    updated_at: now,
  },
];

export const SEED_REPLIES: ReplyTemplate[] = [
  {
    id: "reply-demo-1",
    category: "invite",
    title: "Mời phỏng vấn vòng 1 (Lịch sự & Chuyên nghiệp)",
    body_template:
      "Chào {{ten_ung_vien}},\n\nCảm ơn bạn đã quan tâm và gửi hồ sơ ứng tuyển vị trí {{vi_tri}}. Bộ phận tuyển dụng rất ấn tượng với kinh nghiệm của bạn và trân trọng mời bạn tham gia buổi trao đổi vòng 1.\n\n- Thời gian dự kiến: {{thoi_gian_pv}}\n- Hình thức / Địa điểm: {{dia_diem}}\n\nBạn phản hồi lại giúp mình xem khung giờ trên có thuận tiện không nhé. Rất mong sớm được trao đổi cùng bạn!",
    previous_body: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  },
  {
    id: "reply-demo-2",
    category: "reject",
    title: "Từ chối khéo léo & Giữ kết nối Talent Pool",
    body_template:
      "Chào {{ten_ung_vien}},\n\nCảm ơn bạn đã dành thời gian ứng tuyển vị trí {{vi_tri}}. Sau khi xem xét kỹ hồ sơ, hiện tại kinh nghiệm của bạn chưa thực sự khớp với một số tiêu chí ưu tiên của đợt tuyển này nên bên mình xin phép chưa thể đồng hành cùng bạn ở vị trí này.\n\nMình xin phép lưu lại hồ sơ của bạn vào kho ứng viên tiềm năng và sẽ chủ động liên hệ ngay khi có vị trí phù hợp hơn. Chúc bạn sớm tìm được cơ hội ưng ý!",
    previous_body: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  },
  {
    id: "reply-demo-3",
    category: "qa",
    title: "Hỏi bổ sung thông tin còn thiếu trong CV",
    body_template:
      "Chào {{ten_ung_vien}},\n\nMình đã nhận được CV của bạn cho vị trí {{vi_tri}}. Để đẩy nhanh quá trình xét duyệt hồ sơ, bạn cho mình xin thêm vài thông tin ngắn gọn nhé:\n1. Năm sinh & khu vực bạn đang sinh sống hiện tại\n2. Mức thu nhập mong muốn (Gross/Net)\n3. Thời gian sớm nhất bạn có thể nhận việc nếu phù hợp\n\nCảm ơn bạn rất nhiều!",
    previous_body: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  },
];

export const SEED_EVENTS: InterviewEvent[] = [
  {
    id: "evt-demo-2",
    workspace_id: "ws-ctv-a",
    cv_id: null,
    jd_id: "jd-demo-2",
    title: "Trao đổi JD & Budget với Đối tác Fintech",
    candidate_name: "Chị Lan (HRD Đối tác)",
    date: todayStr,
    start_time: "14:00",
    end_time: "14:45",
    meeting_type: "zoom",
    meeting_link: null,
    color_tone: "peach",
    status: "scheduled",
    notes: "Chốt lại yêu cầu kinh nghiệm Leader và mức hoa hồng.",
    created_at: now,
  },
  {
    id: "evt-demo-3",
    workspace_id: "ws-ctv-a",
    cv_id: "cv-demo-2",
    jd_id: "jd-demo-2",
    title: "Gọi sơ vấn & Lưu Talent Pool",
    candidate_name: "Trần Thu Hà",
    date: todayStr,
    start_time: "16:00",
    end_time: "16:20",
    meeting_type: "phone",
    meeting_link: null,
    color_tone: "mint",
    status: "scheduled",
    notes: "Hỏi thêm mức lương mong muốn và vị trí Sales Executive phù hợp hơn.",
    created_at: now,
  },
];
