import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/security/server-guard";

interface SyncedSheetRow {
  row_key: string;
  title: string;
  domain: string;
  industry: string;
  location: string;
  experience_level: string;
  salary_range: string | null;
  status: "urgent" | "open" | "on_hold" | "closed";
  google_doc_url: string | null;
  sheet_raw_content: string;
}

/**
 * SSRF-Safe Google Sheet URL Parser:
 * Chỉ chấp nhận duy nhất https://docs.google.com/spreadsheets/d/{ID}...
 */
function extractSheetCsvUrl(inputUrl: string): string | null {
  const trimmed = inputUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || parsed.hostname !== "docs.google.com") {
      return null;
    }
    const idMatch = parsed.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!idMatch) return null;
    const sheetId = idMatch[1];
    const gidMatch = trimmed.match(/[?&#]gid=(\d+)/);
    const gid = gidMatch ? gidMatch[1] : "0";
    return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  } catch {
    return null;
  }
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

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
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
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
  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

function findCol(headers: string[], keywords: string[]): number {
  return headers.findIndex((h) => {
    const lower = h.toLowerCase();
    return keywords.some((k) => lower.includes(k));
  });
}

function normalizeStatus(raw: string): "urgent" | "open" | "on_hold" | "closed" {
  const s = raw.toLowerCase();
  if (s.includes("gấp") || s.includes("urgent") || s.includes("hot")) {
    return "urgent";
  }
  if (
    s.includes("đóng") ||
    s.includes("closed") ||
    s.includes("hết") ||
    s.includes("ngưng") ||
    s.includes("done") ||
    s.includes("đủ")
  ) {
    return "closed";
  }
  if (s.includes("tạm") || s.includes("hold") || s.includes("pause")) {
    return "on_hold";
  }
  return "open";
}

export async function POST(req: Request) {
  const guard = await requireOwnerApi("sheets-sync", 15);
  if (guard) return guard;

  try {
    const body = (await req.json()) as { sheetUrl?: string };
    if (!body.sheetUrl?.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập đường dẫn Google Sheet." },
        { status: 400 }
      );
    }

    const csvUrl = extractSheetCsvUrl(body.sheetUrl);
    if (!csvUrl) {
      return NextResponse.json(
        {
          error:
            "Chỉ chấp nhận đường dẫn Google Sheet hợp lệ (https://docs.google.com/spreadsheets/d/...).",
        },
        { status: 400 }
      );
    }

    const res = await fetch(csvUrl, {
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });

    const contentType = res.headers.get("content-type") ?? "";
    const contentLength = Number(res.headers.get("content-length") ?? "0");
    if (contentLength > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File Google Sheet quá lớn (>5MB). Vui lòng tải file .xlsx và nhập trực tiếp trong Kho JD." },
        { status: 413 }
      );
    }
    const text = await res.text();
    if (text.length > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Dữ liệu Google Sheet vượt quá giới hạn 5MB." },
        { status: 413 }
      );
    }

    if (!res.ok || contentType.includes("text/html") || text.startsWith("<!DOCTYPE html")) {
      return NextResponse.json(
        {
          error:
            "Không thể đọc trực tiếp Google Sheet này (file đang để riêng tư). Hãy mở quyền Chia sẻ → 'Bất kỳ ai có đường liên kết đều có thể xem', hoặc dùng nút Nhập CSV trong Kho JD.",
        },
        { status: 403 }
      );
    }

    const table = parseCsv(text);
    if (table.length < 2) {
      return NextResponse.json({ data: { rows: [], count: 0 } });
    }

    const headers = table[0];
    const titleIdx = Math.max(
      0,
      findCol(headers, ["vị trí", "position", "title", "job", "tên"])
    );
    const domainIdx = findCol(headers, ["lĩnh vực", "domain", "mảng", "phòng"]);
    const industryIdx = findCol(headers, ["ngành", "industry"]);
    const locIdx = findCol(headers, ["địa điểm", "khu vực", "location", "nơi"]);
    const expIdx = findCol(headers, ["kinh nghiệm", "exp", "cấp bậc", "level"]);
    const salaryIdx = findCol(headers, ["lương", "salary", "thu nhập", "budget"]);
    const statusIdx = findCol(headers, ["trạng thái", "status", "tình trạng"]);
    const linkIdx = findCol(headers, ["link", "doc", "jd", "url"]);
    const descIdx = findCol(headers, ["mô tả", "yêu cầu", "ghi chú", "note", "chi tiết"]);

    const syncedRows: SyncedSheetRow[] = [];

    for (let i = 1; i < table.length; i++) {
      const r = table[i];
      const title = r[titleIdx]?.trim();
      if (!title) continue;

      const rawSummary = headers
        .map((h, idx) => (r[idx] ? `${h}: ${r[idx]}` : null))
        .filter(Boolean)
        .join("\n");

      syncedRows.push({
        row_key: title.toLowerCase().replace(/\s+/g, " ").trim(),
        title,
        domain: domainIdx >= 0 ? r[domainIdx] || "" : "",
        industry: industryIdx >= 0 ? r[industryIdx] || "" : "",
        location: locIdx >= 0 ? r[locIdx] || "" : "",
        experience_level: expIdx >= 0 ? r[expIdx] || "" : "",
        salary_range: salaryIdx >= 0 ? r[salaryIdx] || null : null,
        status: statusIdx >= 0 ? normalizeStatus(r[statusIdx] || "") : "open",
        google_doc_url:
          linkIdx >= 0 && r[linkIdx]?.startsWith("http") ? r[linkIdx] : null,
        sheet_raw_content: descIdx >= 0 && r[descIdx] ? `${r[descIdx]}\n\n---\n${rawSummary}` : rawSummary,
      });
    }

    return NextResponse.json({
      data: {
        rows: syncedRows,
        count: syncedRows.length,
        synced_at: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể đồng bộ Google Sheet lúc này. Vui lòng thử lại sau." },
      { status: 500 }
    );
  }
}
