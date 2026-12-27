import { tokenizeRawCtvTemplate } from "@/lib/ctv-templates";
import { cleanIndustryTabName, detectJobCategory } from "@/lib/job-category";
import { safeHttpUrl } from "@/lib/safe-url";
import type {
  CtvSubmissionTemplate,
  JdStatus,
  JobDescription,
} from "@/lib/types";

export { detectJobCategory };

export type SheetTabCategory = "jd" | "guide" | "tracking" | "ignore";

export interface ParsedJdCandidate {
  key: string;
  tabName: string;
  selected: boolean;
  status: JdStatus;
  rawStatusLabel: string;
  isBlindDetected: boolean;
  item: Omit<JobDescription, "id" | "deleted_at" | "created_at" | "updated_at">;
}

export interface ParsedSheetTab {
  name: string;
  category: SheetTabCategory;
  reason: string;
  rowCount: number;
  headerRowIndex: number;
  headers: string[];
  jds: ParsedJdCandidate[];
  skippedClosedCount: number;
  skippedEmptyCount: number;
  guideText: string;
  extractedContacts: string[];
  extractedApplyInstruction: string | null;
  extractedApplyInstructionLabor: string | null;
  extractedTemplates: Omit<CtvSubmissionTemplate, "id">[];
}

export interface ParsedWorkbookResult {
  fileName: string;
  tabs: ParsedSheetTab[];
}

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

function parseStatusAndPriority(rawStatus: string, rawPriority: string): {
  status: JdStatus;
  label: string;
} {
  const s = norm(rawStatus);
  const p = norm(rawPriority);
  const combined = `${s} ${p}`.trim();

  if (
    s === "đóng" ||
    s === "dong" ||
    s.includes("đã đóng") ||
    s.includes("closed") ||
    s.includes("ngưng") ||
    s.includes("hết hạn") ||
    s.includes("đã đủ") ||
    p === "đóng" ||
    p.includes("closed")
  ) {
    return { status: "closed", label: rawStatus || rawPriority || "Đóng" };
  }
  if (
    s.includes("tạm dừng") ||
    s.includes("tam dung") ||
    s.includes("hold") ||
    s.includes("pause") ||
    s.includes("pending") ||
    s.includes("coming soon") ||
    p.includes("hold") ||
    p.includes("pause")
  ) {
    return { status: "on_hold", label: rawStatus || rawPriority || "Tạm dừng" };
  }
  if (
    combined.includes("urgent") ||
    combined.includes("gấp") ||
    combined.includes("gap") ||
    combined.includes("hot")
  ) {
    return { status: "urgent", label: rawPriority || rawStatus || "Urgent" };
  }
  return { status: "open", label: rawStatus || "Đang tuyển" };
}

function findHeaderRow(rows: string[][]): { index: number; score: number } {
  const jdHeaderKeywords = [
    "vị trí",
    "link job",
    "chức danh",
    "position",
    "job title",
    "mô tả công việc",
    "trạng thái",
    "công ty",
    "địa chỉ làm việc",
    "địa điểm",
    "hoa hồng",
    "yêu cầu",
    "mã job",
  ];
  const trackingHeaderKeywords = [
    "họ tên ứng viên",
    "số điện thoại",
    "mã ctv",
    "nguồn ctv",
    "kết quả pv",
    "ngày hẹn pv",
    "ngày tiếp nhận",
    "admin phụ trách",
    "đủ 3 công",
    "đi làm 03 ngày",
  ];

  let bestIdx = 0;
  let bestScore = -1;
  const scanLimit = Math.min(rows.length, 10);

  for (let i = 0; i < scanLimit; i++) {
    const joined = rows[i].map(norm);
    let score = 0;
    for (const cell of joined) {
      if (!cell || cell.length > 48) continue; // Header cột thật luôn ngắn gọn, không phải câu FAQ dài
      if (jdHeaderKeywords.some((k) => cell.includes(k))) score += 2;
      if (trackingHeaderKeywords.some((k) => cell.includes(k))) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return { index: bestIdx, score: bestScore };
}

function splitLocationAndInternalNotes(rawLocation: string): {
  cleanLocation: string;
  internalLocationNotes: string;
} {
  if (!rawLocation.trim()) {
    return { cleanLocation: "", internalLocationNotes: "" };
  }
  const lines = rawLocation
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const publicLines: string[] = [];
  const internalLines: string[] = [];
  let inInternalBlock = false;

  for (const line of lines) {
    const l = norm(line);
    const hasPhone = /(?:\+84|0)(?:[\s.-]?\d){8,10}/.test(line);
    const hasUrl = /https?:\/\//i.test(line);
    const isInternal =
      l.includes("liên hệ") ||
      l.includes("ctv") ||
      l.includes("hoa hồng") ||
      l.includes("chi trả hh") ||
      l.includes("chốt lịch") ||
      l.includes("thời gian nhận phỏng vấn") ||
      l.startsWith("ghi chú") ||
      hasPhone ||
      hasUrl;

    if (l.startsWith("ghi chú")) {
      inInternalBlock = true;
    }

    if (isInternal || inInternalBlock) {
      internalLines.push(line);
    } else {
      const cleaned = line
        .replace(/^[-•*\s]*địa điểm(?: phỏng vấn(?: và làm việc)?)?\s*:\s*/i, "")
        .trim();
      if (cleaned) publicLines.push(cleaned);
    }
  }

  let cleanLocation = publicLines
    .join(" ")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleanLocation && lines[0]) {
    cleanLocation = lines[0]
      .replace(/^[-•*\s]*địa điểm(?: phỏng vấn(?: và làm việc)?)?\s*:\s*/i, "")
      .replace(/(?:\+84|0)(?:[\s.-]?\d){8,10}/g, "")
      .replace(/https?:\/\/\S+/gi, "")
      .trim();
  }
  if (cleanLocation.length > 220) {
    cleanLocation = `${cleanLocation.slice(0, 217).replace(/\s+\S*$/, "")}...`;
  }

  return {
    cleanLocation,
    internalLocationNotes: internalLines.join("\n"),
  };
}

function extractCleanSalarySummary(rawSalary: string): string | null {
  const s = rawSalary.trim();
  if (!s) return null;
  // Ưu tiên bắt đúng dải thu nhập (VD: "6.000.000 - 8.000.000đ/tháng", "9 – 13 triệu đồng/tháng", "400.000 đồng/ca")
  const rangeMatch = s.match(
    /(?:thu nhập\s*:?\s*)?(\d[\d.,]*\s*(?:[-–~]\s*\d[\d.,]*)?\s*(?:triệu(?:\s*đồng)?|tr|đồng|đ|vnd|k)(?:\s*\/\s*(?:tháng|ca|giờ|ngày))?)/i
  );
  if (rangeMatch?.[1]) {
    return rangeMatch[1].replace(/\s+/g, " ").trim();
  }
  const firstLine = s.split(/\r?\n/).find((l) => l.trim())?.trim() ?? "";
  if (!firstLine) return null;
  const cleanFirst = firstLine.replace(/^[-•*\s]+/, "");
  if (cleanFirst.length <= 65) return cleanFirst;
  return `${cleanFirst.slice(0, 62).replace(/\s+\S*$/, "")}...`;
}

function guessCol(headers: string[], keywords: string[]): number {
  const lowered = headers.map(norm);
  // 1. Ưu tiên khớp chính xác theo thứ tự từ khóa
  for (const kw of keywords) {
    const exact = lowered.findIndex((h) => h === kw);
    if (exact >= 0) return exact;
  }
  // 2. Sau đó ưu tiên khớp chứa từ khóa THEO ĐÚNG THỨ TỰ từ khóa (tránh "Mã Job" ở cột A thắng "Vị trí" ở cột E)
  for (const kw of keywords) {
    const partial = lowered.findIndex((h) => h.includes(kw));
    if (partial >= 0) return partial;
  }
  return -1;
}

function inferIndustryFromTabName(tabName: string): string {
  return cleanIndustryTabName(tabName);
}

function detectContacts(text: string): string[] {
  const found = new Set<string>();
  const phones = text.match(/(?:0|\+84)[\d.\s]{8,12}\d/g) ?? [];
  for (const p of phones) {
    const clean = p.replace(/\s+/g, " ").trim();
    if (clean.replace(/\D/g, "").length >= 9 && clean.replace(/\D/g, "").length <= 11) {
      found.add(`Zalo/SĐT: ${clean}`);
    }
  }
  const emails = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
  for (const e of emails) {
    found.add(`Email: ${e}`);
  }
  return Array.from(found).slice(0, 8);
}

function extractApplyInstructionFromGuide(rows: string[][]): {
  office: string | null;
  labor: string | null;
} {
  const flatText = norm(rows.flat().join(" | "));
  if (
    flatText.includes("khai thác thông tin gì") &&
    flatText.includes("phổ thông") &&
    flatText.includes("văn phòng")
  ) {
    return {
      labor:
        "Họ tên, năm sinh, số điện thoại (bắt buộc) • Ngày giờ phỏng vấn (bắt buộc) • Ảnh CCCD (không bắt buộc, đi phỏng vấn mang CCCD/VNeID cấp 2 để check thông tin chính chủ).",
      office: "CV ứng viên (bắt buộc) • Ngày giờ phỏng vấn (bắt buộc).",
    };
  }
  if (
    flatText.includes("thông tin gửi cv") &&
    flatText.includes("mức lương mong muốn")
  ) {
    return {
      office:
        "Gửi CV kèm thông tin: Họ tên, Email, SĐT, Năm sinh, Mức lương mong muốn, Thời gian nhận việc, Nơi ở hiện tại (tỉnh/thành).",
      labor:
        "Cung cấp: Họ tên, Năm sinh, SĐT, Nơi ở hiện tại và Ngày giờ có thể đi phỏng vấn.",
    };
  }
  for (const row of rows) {
    for (let c = 0; c < row.length; c++) {
      const l = norm(row[c] ?? "");
      if (
        l.includes("khai thác thông tin gì") ||
        l.includes("yêu cầu gửi hồ sơ") ||
        l.includes("hồ sơ ứng tuyển gồm")
      ) {
        const val = (row[c + 1] ?? "").replace(/\s+/g, " ").trim();
        if (val.length >= 15) return { office: val.slice(0, 260), labor: null };
      }
    }
  }
  return { office: null, labor: null };
}

/**
 * Tự trích xuất các Mẫu gửi CV / Lịch PV / Email có sẵn trong tab Hướng dẫn của CTV
 */
function extractTemplatesFromGuide(
  rows: string[][],
  contacts: string[]
): Omit<CtvSubmissionTemplate, "id">[] {
  const templates: Omit<CtvSubmissionTemplate, "id">[] = [];
  const seenBodies = new Set<string>();
  const defaultChannel = contacts[0] || "Zalo / Email Admin CTV";

  const addTemplate = (tpl: Omit<CtvSubmissionTemplate, "id">) => {
    const key = `${norm(tpl.name)}::${norm(tpl.body)}`;
    if (seenBodies.has(key) || tpl.body.trim().length < 20) return;
    seenBodies.add(key);
    templates.push(tpl);
  };

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const cell = (row[c] ?? "").trim();
      if (!cell) continue;
      const lower = norm(cell);

      // Pattern 1: ViettrustHR-style template row ("THÔNG TIN GỬI CV" with job code header row above)
      if (lower.includes("thông tin gửi cv")) {
        const prevRow = rows[r - 1] ?? [];
        const prevRow2 = rows[r - 2] ?? [];
        for (let k = c + 1; k < row.length; k++) {
          const bodyCell = (row[k] ?? "").trim();
          if (bodyCell.length < 25) continue;
          const tag =
            (prevRow[k] ?? "").trim() ||
            (prevRow2[k] ?? "").trim() ||
            `Mẫu #${k}`;
          const isInterview = norm(bodyCell).includes("lịch phỏng vấn");
          addTemplate({
            name: isInterview ? `Lịch PV Zalo (${tag})` : `Gửi CV (${tag})`,
            kind: isInterview ? "interview_zalo" : "submit_cv",
            job_code_tag: tag.slice(0, 30),
            channel: isInterview ? "Zalo Ứng viên" : defaultChannel,
            body: tokenizeRawCtvTemplate(bodyCell),
          });
        }
      }

      // Pattern 2: Full email / result templates inside a cell
      if (lower.startsWith("thư mời phỏng vấn")) {
        const ccHint =
          rows
            .flat()
            .find((x) => norm(x).includes("cc") && x.includes("@"))
            ?.trim() || defaultChannel;
        addTemplate({
          name: "Thư mời phỏng vấn (Theo mẫu bên CTV)",
          kind: "interview_email",
          job_code_tag: "Email PV",
          channel: ccHint.slice(0, 80),
          body: tokenizeRawCtvTemplate(cell),
        });
      } else if (lower.startsWith("[thông báo kết quả ứng tuyển")) {
        addTemplate({
          name: "Báo kết quả CV (Theo mẫu bên CTV)",
          kind: "result_cv",
          job_code_tag: "KQ CV",
          channel: "Zalo / Email Ứng viên",
          body: tokenizeRawCtvTemplate(cell),
        });
      } else if (lower.startsWith("[thông báo kết quả phỏng vấn")) {
        addTemplate({
          name: "Báo kết quả Phỏng vấn (Theo mẫu bên CTV)",
          kind: "result_interview",
          job_code_tag: "KQ PV",
          channel: "Zalo / Email Ứng viên",
          body: tokenizeRawCtvTemplate(cell),
        });
      } else if (
        lower.includes("lịch phỏng vấn") &&
        (lower.includes("địa điểm") || lower.includes("thời gian")) &&
        cell.length > 40
      ) {
        addTemplate({
          name: "Gửi Lịch phỏng vấn Zalo (Theo mẫu bên CTV)",
          kind: "interview_zalo",
          job_code_tag: "Zalo PV",
          channel: "Zalo Ứng viên",
          body: tokenizeRawCtvTemplate(cell),
        });
      }

      // Pattern 3: Trường Minh-style FAQ ("Tôi cần khai thác thông tin gì từ ứng viên?")
      if (
        lower.includes("khai thác thông tin gì") ||
        lower.includes("gửi thông tin nlđ")
      ) {
        const answer = (row[c + 1] ?? "").trim();
        if (answer.length > 25) {
          const ansLower = norm(answer);
          if (ansLower.includes("phổ thông") && ansLower.includes("văn phòng")) {
            addTemplate({
              name: "Gửi UV Phổ thông (Theo yêu cầu bên này)",
              kind: "submit_cv",
              job_code_tag: "LĐPT",
              channel: defaultChannel,
              body: `THÔNG TIN ỨNG VIÊN PHỔ THÔNG
- Vị trí: {{vi_tri}}
- Họ tên: {{ten_ung_vien}}
- Năm sinh: {{nam_sinh}}
- Số điện thoại: {{sdt}}
- Ngày giờ phỏng vấn: {{ngay_pv}}
- Ghi chú: Đã nhắc UV mang CCCD / VNeID cấp 2 khi đi phỏng vấn`,
            });
            addTemplate({
              name: "Gửi UV Văn phòng (Theo yêu cầu bên này)",
              kind: "submit_cv",
              job_code_tag: "Văn phòng",
              channel: defaultChannel,
              body: `THÔNG TIN ỨNG VIÊN VĂN PHÒNG (Đính kèm file CV)
- Vị trí: {{vi_tri}}
- Họ tên: {{ten_ung_vien}} ({{diem_phu_hop}})
- Số điện thoại: {{sdt}}
- Email: {{email}}
- Ngày giờ phỏng vấn: {{ngay_pv}}`,
            });
          } else {
            addTemplate({
              name: "Thông tin cần gửi cho Admin CTV",
              kind: "submit_cv",
              job_code_tag: "Cần gửi",
              channel: defaultChannel,
              body: tokenizeRawCtvTemplate(answer),
            });
          }
        }
      }
    }
  }

  return templates;
}

function classifyAndParseTab(
  tabName: string,
  rows: string[][],
  linksMatrix: (string | null)[][],
  defaultSourceName: string,
  defaultBlind: boolean
): ParsedSheetTab {
  const nonEmptyRows = rows.filter((r) => r.some((c) => c.trim().length > 0));
  if (nonEmptyRows.length === 0) {
    return {
      name: tabName,
      category: "ignore",
      reason: "Trang trống",
      rowCount: 0,
      headerRowIndex: 0,
      headers: [],
      jds: [],
      skippedClosedCount: 0,
      skippedEmptyCount: 0,
      guideText: "",
      extractedContacts: [],
      extractedApplyInstruction: null,
      extractedApplyInstructionLabor: null,
      extractedTemplates: [],
    };
  }

  const { index: headerIdx, score: headerScore } = findHeaderRow(rows);
  const headers = (rows[headerIdx] ?? []).map((h) => h.trim());
  const headersJoined = norm(headers.join(" | "));
  const tabLower = norm(tabName);

  // 1. Check Tracking table (Ứng viên / Đối soát công)
  const isTracking =
    headersJoined.includes("họ tên ứng viên") ||
    headersJoined.includes("kết quả pv") ||
    headersJoined.includes("mã ctv") ||
    headersJoined.includes("nguồn ctv") ||
    headersJoined.includes("đủ 3 công") ||
    headersJoined.includes("đi làm 03 ngày") ||
    headersJoined.includes("ngày hẹn pv") ||
    tabLower.includes("tracking") ||
    tabLower.includes("theo dõi");

  if (isTracking) {
    return {
      name: tabName,
      category: "tracking",
      reason: `Bảng theo dõi ứng viên (${Math.max(0, nonEmptyRows.length - 1)} dòng) — tự động bỏ qua để không trộn vào Kho JD`,
      rowCount: nonEmptyRows.length,
      headerRowIndex: headerIdx,
      headers,
      jds: [],
      skippedClosedCount: 0,
      skippedEmptyCount: 0,
      guideText: "",
      extractedContacts: [],
      extractedApplyInstruction: null,
      extractedApplyInstructionLabor: null,
      extractedTemplates: [],
    };
  }

  // 1b. Check FAQ / Guide tab BEFORE JD (tránh tab "Các câu hỏi thường gặp" bị nhận nhầm thành JD)
  const topRowsText = norm(
    rows
      .slice(0, 3)
      .flat()
      .join(" | ")
  );
  const isExplicitFaqOrGuide =
    tabLower.includes("câu hỏi") ||
    tabLower.includes("thắc mắc") ||
    tabLower.includes("faq") ||
    tabLower.includes("hướng dẫn") ||
    tabLower.includes("quy trình") ||
    tabLower.includes("thông tin chương trình") ||
    tabLower.includes("chính sách") ||
    (topRowsText.includes("câu hỏi") &&
      (topRowsText.includes("giải đáp") || topRowsText.includes("trả lời")));

  // 2. Check JD table
  const hasJdColumns =
    !isExplicitFaqOrGuide &&
    headerScore >= 4 &&
    (headersJoined.includes("vị trí") ||
      headersJoined.includes("link job") ||
      headersJoined.includes("chức danh") ||
      headersJoined.includes("job")) &&
    (headersJoined.includes("trạng thái") ||
      headersJoined.includes("công ty") ||
      headersJoined.includes("mô tả công việc") ||
      headersJoined.includes("địa chỉ") ||
      headersJoined.includes("địa điểm") ||
      headersJoined.includes("hoa hồng"));

  if (hasJdColumns) {
    const colJobCode = guessCol(headers, ["mã job", "ma job", "job code"]);
    const colCompany = guessCol(headers, ["công ty", "cong ty", "company", "khách hàng"]);
    const colStatus = guessCol(headers, ["trạng thái", "trang thai", "status"]);
    const colPriority = guessCol(headers, ["tình trạng", "tinh trang", "ưu tiên", "priority"]);
    const colTitle = guessCol(headers, [
      "link job - vị trí đang tuyển",
      "vị trí",
      "link job",
      "chức danh",
      "position",
      "title",
      "job",
    ]);
    const colDesc = guessCol(headers, ["mô tả công việc", "mo ta", "description", "nội dung"]);
    const colWorkTime = guessCol(headers, ["thời gian làm việc", "ca làm", "working hours"]);
    const colSalary = guessCol(headers, [
      "thu nhập & quyền lợi",
      "thu nhập",
      "mức lương",
      "lương",
      "salary",
      "quyền lợi",
    ]);
    const colReq = guessCol(headers, [
      "yêu cầu kinh nghiệm",
      "yêu cầu",
      "kinh nghiệm",
      "requirement",
      "experience",
    ]);
    const colLocation = guessCol(headers, [
      "địa chỉ làm việc",
      "địa điểm phỏng vấn & làm việc",
      "địa điểm",
      "địa chỉ",
      "khu vực",
      "location",
    ]);
    const colCommission = guessCol(headers, [
      "cơ chế giới thiệu nhân sự",
      "hoa hồng",
      "bonus",
      "cơ chế",
      "commission",
    ]);
    const colFormType = headers.findIndex((h) => {
      const l = norm(h);
      return (
        (l.includes("hình thức tính phí") ||
          l.includes("hình thức bonus") ||
          l === "hình thức") &&
        !l.includes("làm việc")
      );
    });
    const colWarranty = guessCol(headers, ["bảo hành", "bao hanh", "warranty"]);
    const colNotes = guessCol(headers, ["ghi chú", "ghi chu", "note", "lưu ý"]);

    const inferredIndustry = inferIndustryFromTabName(tabName);
    const jds: ParsedJdCandidate[] = [];
    let skippedClosedCount = 0;
    let skippedEmptyCount = 0;

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const links = linksMatrix[r] ?? [];
      const rawTitle = (colTitle >= 0 ? row[colTitle] : "")?.trim() ?? "";
      const rawCompany = (colCompany >= 0 ? row[colCompany] : "")?.trim() ?? "";

      // Skip empty template rows like `,,Mở,,,,,,Onboard,,`
      if (!rawTitle) {
        if (row.some((c) => c.trim().length > 0)) {
          skippedEmptyCount++;
        }
        continue;
      }

      const rawStatus = (colStatus >= 0 ? row[colStatus] : "")?.trim() ?? "";
      const rawPriority = (colPriority >= 0 ? row[colPriority] : "")?.trim() ?? "";
      const { status, label: rawStatusLabel } = parseStatusAndPriority(
        rawStatus,
        rawPriority
      );

      if (status === "closed") {
        skippedClosedCount++;
      }

      const cleanTitle = rawTitle.replace(/\s+/g, " ").trim();
      const jobCode = (colJobCode >= 0 ? row[colJobCode] : "")?.trim() || null;
      const desc = (colDesc >= 0 ? row[colDesc] : "")?.trim() ?? "";
      const workTime = (colWorkTime >= 0 ? row[colWorkTime] : "")?.trim() ?? "";
      const salary = (colSalary >= 0 ? row[colSalary] : "")?.trim() ?? "";
      const req = (colReq >= 0 ? row[colReq] : "")?.trim() ?? "";
      const location = (colLocation >= 0 ? row[colLocation] : "")?.trim() ?? "";
      const commission = (colCommission >= 0 ? row[colCommission] : "")?.trim() ?? "";
      const formType = (colFormType >= 0 ? row[colFormType] : "")?.trim() ?? "";
      const warranty = (colWarranty >= 0 ? row[colWarranty] : "")?.trim() ?? "";
      const notes = (colNotes >= 0 ? row[colNotes] : "")?.trim() ?? "";

      // Extract embedded hyperlink from Title cell or any URL in row (chỉ chấp nhận https/http an toàn)
      const titleLink = colTitle >= 0 ? safeHttpUrl(links[colTitle]) : null;
      const fallbackUrl =
        safeHttpUrl(
          row
            .map((c) => c.match(/https?:\/\/docs\.google\.com\/\S+|https?:\/\/drive\.google\.com\/\S+/)?.[0])
            .find(Boolean)
        ) ?? null;
      const googleDocUrl = titleLink || fallbackUrl;

      // Auto-detect Blind JD ("không public tên công ty")
      const blindSignal = norm(`${rawCompany} ${notes}`);
      const isBlindDetected =
        defaultBlind ||
        blindSignal.includes("không public") ||
        blindSignal.includes("khong public") ||
        blindSignal.includes("ẩn danh") ||
        blindSignal.includes("không công khai");

      // Tách sạch Địa điểm công khai vs SĐT/Liên hệ/Google Maps/Cảnh báo HH CTV đưa vào Ghi chú nội bộ
      const { cleanLocation, internalLocationNotes } =
        splitLocationAndInternalNotes(location);

      // Sensitive internal notes (commission, warranty, form type, internal contact notes)
      const internalParts = [
        jobCode ? `Mã Job: ${jobCode}` : "",
        formType ? `Hình thức tính phí: ${formType}` : "",
        commission ? `Hoa hồng / Cơ chế CTV:\n${commission}` : "",
        warranty ? `Bảo hành: ${warranty}` : "",
        internalLocationNotes
          ? `Liên hệ & Lịch PV nội bộ:\n${internalLocationNotes}`
          : "",
        notes ? `Ghi chú từ Sheet CTV:\n${notes}` : "",
      ].filter(Boolean);

      // Public-safe JD markdown (không lặp lại Giờ làm việc & Quyền lợi, không đổ ghi chú nội bộ khi bật Blind JD)
      const contentParts = [
        desc ? `MÔ TẢ CÔNG VIỆC:\n${desc}` : "",
        req ? `YÊU CẦU ỨNG VIÊN:\n${req}` : "",
        !desc && !req && notes && !isBlindDetected
          ? `THÔNG TIN THÊM:\n${notes}`
          : "",
      ].filter(Boolean);

      const salaryShort = extractCleanSalarySummary(salary);

      const isActive = status === "open" || status === "urgent";
      const rowKey = `${norm(defaultSourceName)}::${norm(tabName)}::${norm(cleanTitle)}::${norm(rawCompany).slice(0, 40)}`;
      const jobCategory = detectJobCategory(cleanTitle, inferredIndustry, desc);

      jds.push({
        key: `${tabName}-${r}`,
        tabName,
        selected: isActive, // Mặc định chỉ tick JD Đang mở / Urgent!
        status,
        rawStatusLabel,
        isBlindDetected,
        item: {
          job_code: jobCode,
          job_category: jobCategory,
          title: cleanTitle,
          source_type: "external",
          source_name: defaultSourceName,
          is_blind: isBlindDetected,
          internal_company_name: rawCompany || null,
          internal_notes: internalParts.join("\n\n") || null,
          public_company_alias: isBlindDetected
            ? "Doanh nghiệp đối tác (ẩn danh)"
            : rawCompany || "Doanh nghiệp đối tác",
          domain: inferredIndustry || "Tổng hợp",
          industry: inferredIndustry || "Chưa phân loại",
          location: cleanLocation,
          experience_level: req.length <= 90 ? req : "",
          salary_range: salaryShort,
          working_hours: workTime || null,
          benefits: salary || null,
          status,
          content_markdown:
            contentParts.join("\n\n") ||
            `Vị trí: ${cleanTitle}${googleDocUrl ? `\nXem JD chi tiết tại link đính kèm.` : ""}`,
          google_doc_url: googleDocUrl,
          sheet_row_key: rowKey,
          last_synced_at: new Date().toISOString(),
        },
      });
    }

    const openCount = jds.filter((j) => j.status === "open" || j.status === "urgent").length;
    return {
      name: tabName,
      category: "jd",
      reason: `${openCount} JD đang mở / ${jds.length} tổng JD (ẩn ${skippedClosedCount} Đóng, bỏ ${skippedEmptyCount} dòng trống)`,
      rowCount: nonEmptyRows.length,
      headerRowIndex: headerIdx,
      headers,
      jds,
      skippedClosedCount,
      skippedEmptyCount,
      guideText: "",
      extractedContacts: [],
      extractedApplyInstruction: null,
      extractedApplyInstructionLabor: null,
      extractedTemplates: [],
    };
  }

  // 3. Otherwise treat as Guide / FAQ / Playbook tab
  const guideLines: string[] = [];
  for (const row of nonEmptyRows) {
    const cells = row.map((c) => c.trim()).filter(Boolean);
    if (cells.length === 0) continue;
    // Skip pure numeric index-only rows like "9"
    if (cells.length === 1 && /^\d+$/.test(cells[0])) continue;
    guideLines.push(cells.join(" — "));
  }
  const guideText = guideLines.join("\n");
  const contacts = detectContacts(guideText);
  const applyInstructions = extractApplyInstructionFromGuide(nonEmptyRows);
  const templates = extractTemplatesFromGuide(nonEmptyRows, contacts);

  const isGuide =
    guideText.length > 40 &&
    (norm(guideText).includes("quy trình") ||
      norm(guideText).includes("hoa hồng") ||
      norm(guideText).includes("ctv") ||
      norm(guideText).includes("câu hỏi") ||
      norm(guideText).includes("thắc mắc") ||
      norm(guideText).includes("mẫu gửi") ||
      norm(guideText).includes("phỏng vấn") ||
      templates.length > 0);

  return {
    name: tabName,
    category: isGuide ? "guide" : "ignore",
    reason: isGuide
      ? `Sổ tay / Quy định CTV${templates.length > 0 ? ` (tự tách được ${templates.length} mẫu gửi)` : ""}`
      : "Trang phụ / ít dữ liệu",
    rowCount: nonEmptyRows.length,
    headerRowIndex: 0,
    headers: [],
    jds: [],
    skippedClosedCount: 0,
    skippedEmptyCount: 0,
    guideText,
    extractedContacts: contacts,
    extractedApplyInstruction: applyInstructions.office,
    extractedApplyInstructionLabor: applyInstructions.labor,
    extractedTemplates: templates,
  };
}

/**
 * Đọc toàn bộ file Excel (.xlsx / .xls / .ods) — lazy-load thư viện xlsx,
 * hỗ trợ nhiều tab, xử lý ô gộp (!merges) & tự bóc Hyperlink Google Doc ẩn trong ô!
 */
export async function parseExcelWorkbook(
  buffer: ArrayBuffer,
  fileName: string,
  defaultSourceName: string,
  defaultBlind: boolean
): Promise<ParsedWorkbookResult> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(buffer, { type: "array" });
  const tabs: ParsedSheetTab[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws["!ref"]) continue;
    const range = XLSX.utils.decode_range(ws["!ref"]);
    const maxRow = Math.min(range.e.r, 1500);
    const maxCol = Math.min(range.e.c, 35);

    const rows: string[][] = [];
    const linksMatrix: (string | null)[][] = [];

    for (let r = range.s.r; r <= maxRow; r++) {
      const rowVals: string[] = [];
      const rowLinks: (string | null)[] = [];
      for (let c = range.s.c; c <= maxCol; c++) {
        const addr = XLSX.utils.encode_cell({ r, c });
        const cell = ws[addr];
        if (!cell) {
          rowVals.push("");
          rowLinks.push(null);
        } else {
          const val =
            cell.w !== undefined
              ? String(cell.w)
              : cell.v !== undefined
              ? String(cell.v)
              : "";
          rowVals.push(val.trim());
          const linkTarget =
            cell.l && typeof cell.l.Target === "string"
              ? safeHttpUrl(cell.l.Target)
              : null;
          rowLinks.push(linkTarget);
        }
      }
      rows.push(rowVals);
      linksMatrix.push(rowLinks);
    }

    // Xử lý ô gộp dọc (ws["!merges"]) để không mất Tên công ty / Trạng thái "Đóng" ở các dòng gộp
    const merges = ws["!merges"] ?? [];
    for (const m of merges) {
      const startR = m.s.r - range.s.r;
      const startC = m.s.c - range.s.c;
      const endR = Math.min(m.e.r - range.s.r, rows.length - 1);
      if (startR < 0 || startC < 0 || startR >= rows.length) continue;
      // Chỉ fill-down cho ô gộp dọc (1 cột gộp nhiều dòng)
      if (m.s.c === m.e.c && endR > startR) {
        const masterVal = rows[startR]?.[startC] ?? "";
        const masterLink = linksMatrix[startR]?.[startC] ?? null;
        if (masterVal) {
          for (let rr = startR + 1; rr <= endR; rr++) {
            if (rows[rr] && !rows[rr][startC]) {
              rows[rr][startC] = masterVal;
            }
            if (linksMatrix[rr] && !linksMatrix[rr][startC] && masterLink) {
              linksMatrix[rr][startC] = masterLink;
            }
          }
        }
      }
    }

    tabs.push(
      classifyAndParseTab(
        sheetName,
        rows,
        linksMatrix,
        defaultSourceName,
        defaultBlind
      )
    );
  }

  return { fileName, tabs };
}

/**
 * Quote-aware RFC-4180 TSV/CSV parser cho trường hợp dán trực tiếp (Ctrl+V) hoặc tải file .csv
 */
export function parseDelimitedText(raw: string): string[][] {
  const input = raw.trim();
  if (!input) return [];

  let firstLineEnd = input.indexOf("\n");
  if (firstLineEnd === -1) firstLineEnd = input.length;
  const firstSlice = input.slice(0, firstLineEnd);
  const delimiter = firstSlice.includes("\t") ? "\t" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"' && field.length === 0) {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n") {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export function parsePastedSheetText(
  rawText: string,
  defaultSourceName: string,
  defaultBlind: boolean
): ParsedWorkbookResult {
  const rows = parseDelimitedText(rawText);
  const tab = classifyAndParseTab(
    "Dữ liệu dán từ Sheet",
    rows,
    rows.map((r) => r.map(() => null)),
    defaultSourceName,
    defaultBlind
  );
  return {
    fileName: "Dán trực tiếp (Ctrl+V)",
    tabs: rows.length > 0 ? [tab] : [],
  };
}
