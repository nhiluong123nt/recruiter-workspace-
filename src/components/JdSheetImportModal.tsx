"use client";

import React, { useMemo, useState } from "react";
import { FileSpreadsheet, Upload, X } from "lucide-react";
import type { JobDescription } from "@/lib/types";

interface JdSheetImportModalProps {
  onClose: () => void;
  onImport: (
    items: Omit<JobDescription, "id" | "deleted_at" | "created_at" | "updated_at">[]
  ) => void;
}

/**
 * Quote-aware RFC-4180 TSV/CSV parser:
 * Xử lý chuẩn 100% các ô Google Sheet có nhiều dòng xuống hàng (\n) bên trong dấu ngoặc kép "..."
 * không bị vỡ dòng hay lệch cột!
 */
function parseDelimitedText(raw: string): string[][] {
  const input = raw.trim();
  if (!input) return [];

  // Detect delimiter from the first unquoted line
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

function guessCol(headers: string[], keywords: string[]): number {
  return headers.findIndex((h) =>
    keywords.some((k) => h.toLowerCase().includes(k))
  );
}

function parseStatus(raw: string): "urgent" | "open" | "on_hold" | "closed" {
  const s = raw.toLowerCase();
  if (s.includes("gấp") || s.includes("urgent") || s.includes("hot")) return "urgent";
  if (
    s.includes("đóng") ||
    s.includes("closed") ||
    s.includes("hết") ||
    s.includes("ngưng") ||
    s.includes("đủ")
  ) {
    return "closed";
  }
  if (s.includes("tạm") || s.includes("hold") || s.includes("pause")) return "on_hold";
  return "open";
}

export function JdSheetImportModal({
  onClose,
  onImport,
}: JdSheetImportModalProps) {
  const [rawText, setRawText] = useState("");
  const [sourceName, setSourceName] = useState("Google Sheet nguồn ngoài");
  const [isBlind, setIsBlind] = useState(true);
  const [headerRowIndex, setHeaderRowIndex] = useState(0);

  const allRows = useMemo(() => parseDelimitedText(rawText), [rawText]);
  const safeHeaderIdx = Math.min(headerRowIndex, Math.max(0, allRows.length - 1));
  const headers = allRows[safeHeaderIdx] ?? [];
  const dataRows = allRows.slice(safeHeaderIdx + 1);

  const [colMap, setColMap] = useState<{
    title: number;
    status: number;
    domain: number;
    industry: number;
    location: number;
    experience: number;
    salary: number;
    docUrl: number;
    notes: number;
  }>({
    title: 0,
    status: -1,
    domain: -1,
    industry: -1,
    location: -1,
    experience: -1,
    salary: -1,
    docUrl: -1,
    notes: -1,
  });

  // Auto-detect columns when headers change
  React.useEffect(() => {
    if (headers.length === 0) return;
    const guessedTitle = guessCol(headers, [
      "vị trí",
      "chức danh",
      "position",
      "title",
      "job",
      "tên",
    ]);
    setColMap({
      title: guessedTitle >= 0 ? guessedTitle : 0,
      status: guessCol(headers, ["trạng thái", "status", "tình trạng"]),
      domain: guessCol(headers, ["lĩnh vực", "domain", "mảng", "phòng", "bộ phận"]),
      industry: guessCol(headers, ["ngành", "industry"]),
      location: guessCol(headers, ["địa điểm", "khu vực", "location", "nơi", "tỉnh"]),
      experience: guessCol(headers, ["kinh nghiệm", "exp", "cấp bậc", "level"]),
      salary: guessCol(headers, ["lương", "salary", "thu nhập", "budget", "range"]),
      docUrl: guessCol(headers, ["link", "doc", "jd", "url"]),
      notes: guessCol(headers, ["ghi chú", "mô tả", "note", "yêu cầu", "chi tiết"]),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawText, safeHeaderIdx]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setHeaderRowIndex(0);
      setRawText(String(reader.result ?? ""));
    };
    reader.readAsText(file, "utf-8");
  };

  const validItems = useMemo(() => {
    return dataRows
      .map((r) => {
        const title = r[colMap.title]?.trim();
        if (!title) return null;
        const fullRaw = headers
          .map((h, idx) => (r[idx] ? `${h}: ${r[idx]}` : null))
          .filter(Boolean)
          .join("\n");
        const docCell = colMap.docUrl >= 0 ? r[colMap.docUrl]?.trim() || null : null;
        return {
          title,
          source_type: "external" as const,
          source_name: sourceName.trim() || "Google Sheet nguồn ngoài",
          is_blind: isBlind,
          internal_company_name: null,
          internal_notes: colMap.notes >= 0 ? r[colMap.notes] || null : null,
          public_company_alias: null,
          domain: colMap.domain >= 0 ? r[colMap.domain] || "" : "",
          industry: colMap.industry >= 0 ? r[colMap.industry] || "" : "",
          location: colMap.location >= 0 ? r[colMap.location] || "" : "",
          experience_level:
            colMap.experience >= 0 ? r[colMap.experience] || "" : "",
          salary_range: colMap.salary >= 0 ? r[colMap.salary] || null : null,
          status:
            colMap.status >= 0 ? parseStatus(r[colMap.status] || "") : ("open" as const),
          content_markdown:
            colMap.notes >= 0 && r[colMap.notes] ? r[colMap.notes] : fullRaw,
          sheet_raw_content: fullRaw,
          google_doc_url: docCell && docCell.startsWith("http") ? docCell : null,
          last_synced_at: null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [dataRows, colMap, headers, sourceName, isBlind]);

  const handleConfirm = () => {
    if (validItems.length === 0) return;
    onImport(validItems);
    onClose();
  };

  const mappingFields: { key: keyof typeof colMap; label: string }[] = [
    { key: "title", label: "Tiêu đề vị trí *" },
    { key: "status", label: "Trạng thái (Gấp/Đóng)" },
    { key: "domain", label: "Lĩnh vực" },
    { key: "industry", label: "Ngành" },
    { key: "location", label: "Địa điểm" },
    { key: "experience", label: "Kinh nghiệm" },
    { key: "salary", label: "Mức lương" },
    { key: "docUrl", label: "Link Google Docs" },
    { key: "notes", label: "Mô tả / Ghi chú" },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111113] rounded-3xl border border-slate-200 dark:border-zinc-800 w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            Đồng bộ thông minh từ Google Sheet (Hỗ trợ ô nhiều dòng • Chống trùng)
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-zinc-400">
              Bôi đen bảng trong <strong>Google Sheet</strong> → <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800">Ctrl+C</kbd> → dán vào ô dưới, hoặc tải file <code className="font-mono">.csv</code>:
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-zinc-700 font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800">
              <Upload className="w-3.5 h-3.5" /> Tải file .CSV
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => {
              setHeaderRowIndex(0);
              setRawText(e.target.value);
            }}
            placeholder={"Vị trí\tNgành\tĐịa điểm\tKinh nghiệm\tMức lương\tLink JD\nBackend Node.js\tFintech\tTP.HCM\t3 năm\t35tr\thttps://docs.google.com/..."}
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-[#F7F8FA] dark:bg-zinc-900 font-mono text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Tên nguồn cho lô JD này</label>
            <input
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              Dòng chứa tiêu đề cột (nếu dòng 1 là tiêu đề bảng)
            </label>
            <select
              value={safeHeaderIdx}
              onChange={(e) => setHeaderRowIndex(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              {allRows.slice(0, 5).map((r, idx) => (
                <option key={idx} value={idx}>
                  Dòng {idx + 1}: {r.slice(0, 3).join(" | ").slice(0, 45)}
                </option>
              ))}
              {allRows.length === 0 && <option value={0}>Dòng 1</option>}
            </select>
          </div>
          <label className="flex items-center gap-2 pt-4 font-medium text-purple-700 dark:text-purple-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isBlind}
              onChange={(e) => setIsBlind(e.target.checked)}
            />
            Bật sẵn Ẩn danh (Blind JD)
          </label>
        </div>

        {headers.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900 space-y-3 text-xs">
            <div className="font-semibold text-[#111111] dark:text-zinc-100">
              Khớp cột dữ liệu (Đọc được {validItems.length} dòng JD hợp lệ):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {mappingFields.map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {f.label}
                  </label>
                  <select
                    value={colMap[f.key]}
                    onChange={(e) =>
                      setColMap({ ...colMap, [f.key]: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    <option value={-1}>(Bỏ qua)</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        Cột {i + 1}: {h.slice(0, 35)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {/* Live Preview of first 3 parsed JDs */}
            {validItems.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 space-y-1.5">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Xem trước 3 dòng đầu tiên (kiểm tra khớp cột trước khi bấm Nhập):
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-zinc-800 text-slate-500">
                        <th className="p-2">Vị trí</th>
                        <th className="p-2">Ngành / Lĩnh vực</th>
                        <th className="p-2">Địa điểm</th>
                        <th className="p-2">Mức lương</th>
                        <th className="p-2">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {validItems.slice(0, 3).map((item, idx) => (
                        <tr key={idx}>
                          <td className="p-2 font-semibold">{item.title}</td>
                          <td className="p-2">{item.industry || item.domain || "—"}</td>
                          <td className="p-2">{item.location || "—"}</td>
                          <td className="p-2">{item.salary_range || "—"}</td>
                          <td className="p-2">{item.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-medium border border-slate-200 dark:border-zinc-700 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={validItems.length === 0}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-full text-xs font-semibold bg-[#111111] dark:bg-[#6C63FF] text-white disabled:opacity-40 cursor-pointer"
          >
            Đồng bộ {validItems.length} JD vào Kho
          </button>
        </div>
      </div>
    </div>
  );
}
