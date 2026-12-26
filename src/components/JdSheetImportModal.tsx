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

function parseDelimitedText(raw: string): string[][] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  return lines.map((line) => {
    if (delimiter === "\t") return line.split("\t").map((c) => c.trim());
    // Basic CSV split respecting quotes
    const cols: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        cols.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  });
}

function guessCol(headers: string[], keywords: string[]): number {
  const idx = headers.findIndex((h) =>
    keywords.some((k) => h.toLowerCase().includes(k))
  );
  return idx;
}

export function JdSheetImportModal({
  onClose,
  onImport,
}: JdSheetImportModalProps) {
  const [rawText, setRawText] = useState("");
  const [sourceName, setSourceName] = useState("Google Sheet nguồn ngoài");
  const [isBlind, setIsBlind] = useState(true);

  const rows = useMemo(() => parseDelimitedText(rawText), [rawText]);
  const headers = rows[0] ?? [];
  const dataRows = rows.slice(1);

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
    setColMap({
      title: Math.max(
        0,
        guessCol(headers, ["vị trí", "position", "title", "job", "tên"])
      ),
      status: guessCol(headers, ["trạng thái", "status", "tình trạng"]),
      domain: guessCol(headers, ["lĩnh vực", "domain", "mảng", "phòng"]),
      industry: guessCol(headers, ["ngành", "industry", "lĩnh vực"]),
      location: guessCol(headers, ["địa điểm", "khu vực", "location", "nơi"]),
      experience: guessCol(headers, ["kinh nghiệm", "exp", "cấp bậc", "level"]),
      salary: guessCol(headers, ["lương", "salary", "thu nhập", "budget"]),
      docUrl: guessCol(headers, ["link", "doc", "jd", "url"]),
      notes: guessCol(headers, ["ghi chú", "mô tả", "note", "yêu cầu"]),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawText]);

  const parseStatus = (raw: string): "urgent" | "open" | "on_hold" | "closed" => {
    const s = raw.toLowerCase();
    if (s.includes("gấp") || s.includes("urgent") || s.includes("hot")) return "urgent";
    if (s.includes("đóng") || s.includes("closed") || s.includes("hết") || s.includes("ngưng") || s.includes("đủ")) return "closed";
    if (s.includes("tạm") || s.includes("hold") || s.includes("pause")) return "on_hold";
    return "open";
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setRawText(String(reader.result ?? ""));
    reader.readAsText(file, "utf-8");
  };

  const handleConfirm = () => {
    const valid = dataRows
      .map((r) => {
        const title = r[colMap.title]?.trim();
        if (!title) return null;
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
            colMap.notes >= 0 && r[colMap.notes]
              ? r[colMap.notes]
              : headers
                  .map((h, idx) => (r[idx] ? `${h}: ${r[idx]}` : null))
                  .filter(Boolean)
                  .join("\n"),
          sheet_raw_content: headers
            .map((h, idx) => (r[idx] ? `${h}: ${r[idx]}` : null))
            .filter(Boolean)
            .join("\n"),
          google_doc_url: colMap.docUrl >= 0 ? r[colMap.docUrl] || null : null,
          last_synced_at: null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (valid.length === 0) return;
    onImport(valid);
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
      <div className="bg-white dark:bg-[#111113] rounded-3xl border border-slate-200 dark:border-zinc-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            Đồng bộ thông minh từ Google Sheet (Chỉ cần quyền Xem — chống trùng)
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
              Bôi đen các dòng (gồm cả dòng tiêu đề cột) trong <strong>Google Sheet</strong> → nhấn <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800">Ctrl+C</kbd> rồi dán vào ô dưới, hoặc tải file <code className="font-mono">.csv</code>:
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
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={"Vị trí\tNgành\tĐịa điểm\tKinh nghiệm\tMức lương\tLink JD\nBackend Node.js\tFintech\tTP.HCM\t3 năm\t35tr\thttps://docs.google.com/..."}
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-[#F7F8FA] dark:bg-zinc-900 font-mono text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Gắn tên nguồn cho lô JD này</label>
            <input
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            />
          </div>
          <label className="flex items-center gap-2 pt-4 font-medium text-purple-700 dark:text-purple-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isBlind}
              onChange={(e) => setIsBlind(e.target.checked)}
            />
            Bật sẵn chế độ Ẩn danh (Blind JD) cho toàn bộ lô nhập
          </label>
        </div>

        {headers.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900 space-y-3 text-xs">
            <div className="font-semibold text-[#111111] dark:text-zinc-100">
              Khớp cột dữ liệu (Tìm thấy {dataRows.length} dòng JD):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
                        Cột {i + 1}: {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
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
            disabled={dataRows.length === 0}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-full text-xs font-semibold bg-[#111111] dark:bg-[#6C63FF] text-white disabled:opacity-40 cursor-pointer"
          >
            Nhập {dataRows.length} JD vào Kho
          </button>
        </div>
      </div>
    </div>
  );
}
