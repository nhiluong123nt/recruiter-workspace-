"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  EyeOff,
  FileSpreadsheet,
  Link2,
  Search,
  SkipForward,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  parseExcelWorkbook,
  parsePastedSheetText,
  type ParsedSheetTab,
  type ParsedWorkbookResult,
  type SheetTabCategory,
} from "@/lib/sheet-workbook";
import type { CtvSubmissionTemplate, JobDescription } from "@/lib/types";

export interface SmartSheetImportPayload {
  jds: Omit<JobDescription, "id" | "deleted_at" | "created_at" | "updated_at">[];
  playbook: string | null;
  adminContact: string | null;
  applyInstruction: string | null;
  applyInstructionLabor: string | null;
  templates: Omit<CtvSubmissionTemplate, "id">[];
}

interface JdSheetImportModalProps {
  defaultSourceName?: string;
  defaultBlind?: boolean;
  workspaceName?: string;
  onClose: () => void;
  onImport: (payload: SmartSheetImportPayload) => void;
}

const CATEGORY_META: Record<
  SheetTabCategory,
  { label: string; color: string }
> = {
  jd: {
    label: "Danh sách JD",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  guide: {
    label: "Sổ tay & Mẫu gửi",
    color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  },
  tracking: {
    label: "Tracking (Bỏ qua)",
    color: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  },
  ignore: {
    label: "Bỏ qua",
    color: "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400",
  },
};

export function JdSheetImportModal({
  defaultSourceName = "Google Sheet nguồn ngoài",
  defaultBlind = true,
  workspaceName = "Workspace hiện tại",
  onClose,
  onImport,
}: JdSheetImportModalProps) {
  const [inputMode, setInputMode] = useState<"excel" | "paste">("excel");
  const [sourceName, setSourceName] = useState(defaultSourceName);
  const [isBlind, setIsBlind] = useState(defaultBlind);
  const [rawPaste, setRawPaste] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);

  const [workbook, setWorkbook] = useState<ParsedWorkbookResult | null>(null);
  const [tabCategories, setTabCategories] = useState<Record<string, SheetTabCategory>>({});
  const [selectedJdKeys, setSelectedJdKeys] = useState<Record<string, boolean>>({});
  const [onlyOpenFilter, setOnlyOpenFilter] = useState(true);
  const [jdSearch, setJdSearch] = useState("");
  const [saveGuideAndTemplates, setSaveGuideAndTemplates] = useState(true);
  const [aiPlaybookLoading, setAiPlaybookLoading] = useState(false);
  const [aiPlaybookOverride, setAiPlaybookOverride] = useState<{
    playbookText: string | null;
    adminContact: string | null;
    applyInstruction: string | null;
    templates: Omit<CtvSubmissionTemplate, "id">[];
  } | null>(null);

  const hydrateWorkbookState = (result: ParsedWorkbookResult) => {
    setWorkbook(result);
    setAiPlaybookOverride(null);
    const cats: Record<string, SheetTabCategory> = {};
    const sel: Record<string, boolean> = {};
    for (const tab of result.tabs) {
      cats[tab.name] = tab.category;
      for (const jd of tab.jds) {
        sel[jd.key] = jd.selected;
      }
    }
    setTabCategories(cats);
    setSelectedJdKeys(sel);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".ods")) {
        const buffer = await file.arrayBuffer();
        const result = await parseExcelWorkbook(buffer, file.name, sourceName, isBlind);
        hydrateWorkbookState(result);
      } else {
        const text = await file.text();
        const result = parsePastedSheetText(text, sourceName, isBlind);
        hydrateWorkbookState({ ...result, fileName: file.name });
      }
    } catch {
      setParseError(
        "Không đọc được file này. Hãy tải từ Google Sheets bằng Tệp → Tải xuống → Microsoft Excel (.xlsx) hoặc .csv."
      );
    }
    e.target.value = "";
  };

  const handleParsePaste = () => {
    setParseError(null);
    if (!rawPaste.trim()) return;
    const result = parsePastedSheetText(rawPaste, sourceName, isBlind);
    hydrateWorkbookState(result);
  };

  const activeTabs = useMemo(() => {
    if (!workbook) return [];
    return workbook.tabs.map((t) => ({
      ...t,
      effectiveCategory: tabCategories[t.name] ?? t.category,
    }));
  }, [workbook, tabCategories]);

  const allJdCandidates = useMemo(() => {
    return activeTabs
      .filter((t) => t.effectiveCategory === "jd")
      .flatMap((t) => t.jds);
  }, [activeTabs]);

  const visibleJds = useMemo(() => {
    return allJdCandidates.filter((jd) => {
      if (onlyOpenFilter && jd.status !== "open" && jd.status !== "urgent") {
        return false;
      }
      if (jdSearch.trim()) {
        const q = jdSearch.toLowerCase();
        const hay = `${jd.item.title} ${jd.item.internal_company_name ?? ""} ${jd.item.location} ${jd.tabName} ${jd.item.job_code ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allJdCandidates, onlyOpenFilter, jdSearch]);

  const selectedJdsToImport = useMemo(
    () => allJdCandidates.filter((jd) => selectedJdKeys[jd.key]),
    [allJdCandidates, selectedJdKeys]
  );

  const guideSummary = useMemo(() => {
    const guideTabs = activeTabs.filter((t) => t.effectiveCategory === "guide");
    const playbookBlocks = guideTabs
      .filter((t) => t.guideText.trim())
      .map((t) => `=== ${t.name.toUpperCase()} ===\n${t.guideText}`);
    const contacts = Array.from(
      new Set(guideTabs.flatMap((t) => t.extractedContacts))
    );
    const applyInstruction =
      guideTabs.map((t) => t.extractedApplyInstruction).find(Boolean) ?? null;
    const applyInstructionLabor =
      guideTabs.map((t) => t.extractedApplyInstructionLabor).find(Boolean) ?? null;
    const templates = guideTabs.flatMap((t) => t.extractedTemplates);
    return {
      tabCount: guideTabs.length,
      playbookText:
        aiPlaybookOverride?.playbookText ?? (playbookBlocks.join("\n\n") || null),
      adminContact:
        aiPlaybookOverride?.adminContact ?? (contacts.join(" | ") || null),
      applyInstruction:
        aiPlaybookOverride?.applyInstruction ?? applyInstruction,
      applyInstructionLabor,
      templates:
        aiPlaybookOverride && aiPlaybookOverride.templates.length > 0
          ? aiPlaybookOverride.templates
          : templates,
    };
  }, [activeTabs, aiPlaybookOverride]);

  const handleAiParseGuide = async () => {
    if (!guideSummary.playbookText?.trim()) return;
    setAiPlaybookLoading(true);
    setParseError(null);
    try {
      const res = await fetch("/api/ai/parse-playbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: guideSummary.playbookText,
          workspaceName: sourceName.trim() || workspaceName,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không thể gọi AI lúc này.");
      const data = json.data as {
        admin_contact?: string | null;
        apply_instruction?: string | null;
        summary_playbook?: string;
        templates?: Omit<CtvSubmissionTemplate, "id">[];
      };
      setAiPlaybookOverride({
        playbookText: data.summary_playbook || guideSummary.playbookText,
        adminContact: data.admin_contact || guideSummary.adminContact,
        applyInstruction: data.apply_instruction || guideSummary.applyInstruction,
        templates: data.templates ?? [],
      });
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Lỗi gọi AI đọc quy định Sheet."
      );
    } finally {
      setAiPlaybookLoading(false);
    }
  };

  const stats = useMemo(() => {
    const trackingCount = activeTabs.filter(
      (t) => t.effectiveCategory === "tracking"
    ).length;
    const closedCount = allJdCandidates.filter(
      (j) => j.status === "closed" || j.status === "on_hold"
    ).length;
    const emptySkipped = activeTabs.reduce((s, t) => s + t.skippedEmptyCount, 0);
    return { trackingCount, closedCount, emptySkipped };
  }, [activeTabs, allJdCandidates]);

  const toggleAllVisible = (checked: boolean) => {
    setSelectedJdKeys((prev) => {
      const next = { ...prev };
      for (const jd of visibleJds) {
        next[jd.key] = checked;
      }
      return next;
    });
  };

  const handleConfirmImport = () => {
    const jds = selectedJdsToImport.map((c) => {
      const isLabor = c.item.job_category === "labor";
      const matchedInstruction = saveGuideAndTemplates
        ? isLabor
          ? guideSummary.applyInstructionLabor || guideSummary.applyInstruction
          : guideSummary.applyInstruction
        : null;
      const finalBlind = isBlind || c.isBlindDetected;
      return {
        ...c.item,
        source_name: sourceName.trim() || c.item.source_name,
        is_blind: finalBlind,
        public_company_alias: finalBlind
          ? "Doanh nghiệp đối tác"
          : c.item.public_company_alias,
        apply_instruction:
          c.item.apply_instruction || matchedInstruction || undefined,
      };
    });

    onImport({
      jds,
      playbook: saveGuideAndTemplates ? guideSummary.playbookText : null,
      adminContact: saveGuideAndTemplates ? guideSummary.adminContact : null,
      applyInstruction: saveGuideAndTemplates
        ? guideSummary.applyInstruction
        : null,
      applyInstructionLabor: saveGuideAndTemplates
        ? guideSummary.applyInstructionLabor
        : null,
      templates: saveGuideAndTemplates ? guideSummary.templates : [],
    });
    onClose();
  };

  const renderTabBadge = (tab: ParsedSheetTab & { effectiveCategory: SheetTabCategory }) => {
    const meta = CATEGORY_META[tab.effectiveCategory];
    return (
      <div
        key={tab.name}
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs"
      >
        <div className="min-w-0">
          <div className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
            {tab.name}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
            {tab.reason}
          </div>
        </div>
        <select
          value={tab.effectiveCategory}
          onChange={(e) => {
            const nextCat = e.target.value as SheetTabCategory;
            setTabCategories((prev) => ({ ...prev, [tab.name]: nextCat }));
          }}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border-0 cursor-pointer ${meta.color}`}
        >
          <option value="jd">🎯 Danh sách JD</option>
          <option value="guide">📖 Sổ tay & Mẫu gửi</option>
          <option value="tracking">📊 Tracking (Bỏ qua)</option>
          <option value="ignore">🚫 Bỏ qua</option>
        </select>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-zinc-100">
                Nhập & Phân loại File Google Sheet CTV Thông Minh
              </h2>
              <p className="text-xs text-slate-500">
                Đích đến: <strong className="text-[#5B5CE6]">{workspaceName}</strong> — tự phân loại tab JD, Sổ tay, Mẫu gửi & bỏ qua bảng Tracking.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source settings */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
              Tên nguồn / Đối tác CTV
            </label>
            <input
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="VD: CTV Trường Minh, CTV ViettrustHR..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-xs font-medium text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 px-3 py-2.5 rounded-xl cursor-pointer w-full">
              <input
                type="checkbox"
                checked={isBlind}
                onChange={(e) => setIsBlind(e.target.checked)}
                className="accent-purple-600"
              />
              Mặc định Ẩn danh (Blind JD) & khóa thông tin Hoa hồng vào nội bộ
            </label>
          </div>
        </div>

        {/* Input Mode Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 pb-2">
          <button
            type="button"
            onClick={() => setInputMode("excel")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              inputMode === "excel"
                ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            1. Tải file Excel .xlsx (Khuyên dùng — đọc đủ mọi tab & link JD)
          </button>
          <button
            type="button"
            onClick={() => setInputMode("paste")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              inputMode === "paste"
                ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            2. Dán nhanh 1 trang (Ctrl+V)
          </button>
        </div>

        {inputMode === "excel" ? (
          <div className="p-4 rounded-2xl border-2 border-dashed border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700 dark:text-zinc-300 space-y-1">
              <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                Cách lấy file im lặng 100% từ Google Sheets (chỉ cần quyền Xem):
              </div>
              <div>
                Mở Google Sheet của bên CTV → <strong>Tệp (File)</strong> →{" "}
                <strong>Tải xuống (Download)</strong> →{" "}
                <strong>Microsoft Excel (.xlsx)</strong> → thả vào đây.
              </div>
              <div className="text-[11px] text-slate-500">
                Tự động giữ nguyên <strong>Link Google Doc ẩn trong ô</strong>, tự tách <strong>Sổ tay & Mẫu gửi CV</strong>, tự loại bỏ dòng trống & bảng Tracking.
              </div>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0">
              <Upload className="w-4 h-4" />
              Chọn file .xlsx / .csv
              <input
                type="file"
                accept=".xlsx,.xls,.ods,.csv,.tsv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              rows={5}
              value={rawPaste}
              onChange={(e) => setRawPaste(e.target.value)}
              placeholder="Bấm Ctrl+A → Ctrl+C trong 1 trang Google Sheet rồi dán vào đây..."
              className="w-full p-3 text-xs font-mono rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900"
            />
            <button
              type="button"
              onClick={handleParsePaste}
              disabled={!rawPaste.trim()}
              className="px-4 py-2 rounded-full bg-[#5B5CE6] hover:bg-[#4B4CD6] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Phân tích dữ liệu vừa dán
            </button>
          </div>
        )}

        {parseError && (
          <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
            {parseError}
          </div>
        )}

        {/* Parsed Workbook Results */}
        {workbook && (
          <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-zinc-800">
            {/* Summary banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs">
              <div className="font-semibold text-slate-800 dark:text-zinc-100">
                📄 {workbook.fileName} — {workbook.tabs.length} trang
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                  Đang chọn: {selectedJdsToImport.length} JD
                </span>
                {stats.closedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                    Đã lọc {stats.closedCount} JD Đóng/Tạm dừng
                  </span>
                )}
                {stats.emptySkipped > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                    Bỏ {stats.emptySkipped} dòng trống
                  </span>
                )}
                {stats.trackingCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium inline-flex items-center gap-1">
                    <SkipForward className="w-3 h-3" /> Bỏ qua {stats.trackingCount} tab Tracking
                  </span>
                )}
              </div>
            </div>

            {/* Tab classifier grid */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Phân loại các trang trong file (bạn có thể đổi lại nếu cần):
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {activeTabs.map(renderTabBadge)}
              </div>
            </div>

            {/* Guide & Templates preview */}
            {guideSummary.tabCount > 0 && (
              <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-200">
                    <BookOpen className="w-4 h-4" />
                    Đã nhận diện {guideSummary.tabCount} tab Hướng dẫn &{" "}
                    {guideSummary.templates.length} mẫu gửi tin nhắn/mail theo yêu cầu bên CTV
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aiPlaybookLoading}
                      onClick={handleAiParseGuide}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      {aiPlaybookLoading
                        ? "AI đang đọc quy định..."
                        : aiPlaybookOverride
                        ? "✓ AI đã cấu hình xong"
                        : "AI đọc quy định & tự tạo mẫu gửi"}
                    </button>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveGuideAndTemplates}
                        onChange={(e) => setSaveGuideAndTemplates(e.target.checked)}
                        className="accent-indigo-600"
                      />
                      Lưu vào Sổ tay & Mẫu gửi của {workspaceName}
                    </label>
                  </div>
                </div>
                {guideSummary.adminContact && (
                  <div className="text-[11px] text-indigo-700 dark:text-indigo-300">
                    <strong>Liên hệ Admin phát hiện được:</strong> {guideSummary.adminContact}
                  </div>
                )}
                {guideSummary.templates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {guideSummary.templates.map((t, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-medium"
                      >
                        ✓ {t.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Selectable JD Preview Table */}
            {allJdCandidates.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOnlyOpenFilter(true)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        onlyOpenFilter
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      Chỉ JD Đang mở / Gấp
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnlyOpenFilter(false)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        !onlyOpenFilter
                          ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                          : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      Xem tất cả ({allJdCandidates.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAllVisible(true)}
                      className="text-xs font-semibold text-[#5B5CE6] hover:underline cursor-pointer"
                    >
                      Chọn hết ({visibleJds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAllVisible(false)}
                      className="text-xs text-slate-500 hover:underline cursor-pointer"
                    >
                      Bỏ chọn hết
                    </button>
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={jdSearch}
                      onChange={(e) => setJdSearch(e.target.value)}
                      placeholder="Lọc nhanh tên job, ngành..."
                      className="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    />
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-zinc-800 divide-y divide-slate-100 dark:divide-zinc-800">
                  {visibleJds.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Không có JD nào khớp bộ lọc. Thử bấm &quot;Xem tất cả&quot; để kiểm tra các job Đóng / Tạm dừng.
                    </div>
                  ) : (
                    visibleJds.map((jd) => {
                      const checked = !!selectedJdKeys[jd.key];
                      return (
                        <label
                          key={jd.key}
                          className={`flex items-start gap-2.5 p-2.5 text-xs cursor-pointer transition-colors ${
                            checked
                              ? "bg-emerald-50/40 dark:bg-emerald-950/20"
                              : "hover:bg-slate-50 dark:hover:bg-zinc-900"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedJdKeys((prev) => ({
                                ...prev,
                                [jd.key]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 w-4 h-4 rounded accent-emerald-600"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  jd.status === "urgent"
                                    ? "bg-rose-100 text-rose-700"
                                    : jd.status === "open"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : jd.status === "on_hold"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {jd.rawStatusLabel}
                              </span>
                              {jd.item.industry && jd.item.industry !== "Chưa phân loại" && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium">
                                  {jd.item.industry}
                                </span>
                              )}
                              <span className="font-semibold text-slate-900 dark:text-zinc-100">
                                {jd.item.title}
                              </span>
                              {jd.item.google_doc_url && (
                                <span
                                  title={jd.item.google_doc_url}
                                  className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-medium"
                                >
                                  <Link2 className="w-3 h-3" /> Link JD
                                </span>
                              )}
                              {jd.isBlindDetected && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-purple-600 font-medium">
                                  <EyeOff className="w-3 h-3" /> Ẩn danh
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {jd.item.internal_company_name
                                ? `${jd.item.internal_company_name} • `
                                : ""}
                              {jd.item.location || "Chưa ghi địa điểm"}
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-medium border border-slate-200 dark:border-zinc-700 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={
              !workbook ||
              (selectedJdsToImport.length === 0 &&
                (!saveGuideAndTemplates || guideSummary.tabCount === 0))
            }
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Lưu {selectedJdsToImport.length} JD
            {saveGuideAndTemplates && guideSummary.tabCount > 0
              ? ` + Sổ tay & ${guideSummary.templates.length} mẫu gửi`
              : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
