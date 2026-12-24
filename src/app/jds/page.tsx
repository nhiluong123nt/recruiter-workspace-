"use client";

import React, { useMemo, useState } from "react";
import {
  ExternalLink,
  EyeOff,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Filter,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { JdSheetImportModal } from "@/components/JdSheetImportModal";
import { SmartCombobox } from "@/components/SmartCombobox";
import { useWorkspace } from "@/lib/store";
import type { JdSourceType, JdStatus, JobDescription } from "@/lib/types";

const EMPTY_JD: Omit<
  JobDescription,
  "id" | "deleted_at" | "created_at" | "updated_at"
> = {
  title: "",
  source_type: "internal",
  source_name: "Công ty nội bộ",
  is_blind: false,
  internal_company_name: "",
  internal_notes: "",
  public_company_alias: "",
  domain: "",
  industry: "",
  location: "",
  experience_level: "",
  salary_range: "",
  status: "open",
  content_markdown: "",
  google_doc_url: "",
  last_synced_at: null,
};

type ExtraFilterKey = "industry" | "location" | "experience" | "source_name";

export default function JdsPage() {
  const {
    jds,
    domains,
    industries,
    sources,
    addDomain,
    addIndustry,
    addSource,
    addJd,
    updateJd,
    softDeleteJd,
  } = useWorkspace();

  const activeJds = useMemo(() => jds.filter((j) => !j.deleted_at), [jds]);

  // Core filters + dynamic "+ Thêm lọc"
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [sourceNameFilter, setSourceNameFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [industryFilter, setIndustryFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [expFilter, setExpFilter] = useState<string>("all");
  const [activeExtraFilters, setActiveExtraFilters] = useState<ExtraFilterKey[]>([
    "industry",
    "location",
  ]);
  const [showAddFilterMenu, setShowAddFilterMenu] = useState(false);

  // Editor state
  const [selectedId, setSelectedId] = useState<string | null>(
    activeJds[0]?.id ?? null
  );
  const [isCreating, setIsCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_JD);
  const [rawPaste, setRawPaste] = useState("");
  const [showAiParse, setShowAiParse] = useState(false);
  const [showSheetImport, setShowSheetImport] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedJd = useMemo(
    () => activeJds.find((j) => j.id === selectedId) ?? null,
    [activeJds, selectedId]
  );

  const uniqueLocations = useMemo(
    () => Array.from(new Set(activeJds.map((j) => j.location).filter(Boolean))),
    [activeJds]
  );
  const uniqueExperiences = useMemo(
    () =>
      Array.from(new Set(activeJds.map((j) => j.experience_level).filter(Boolean))),
    [activeJds]
  );

  const filteredJds = useMemo(() => {
    return activeJds.filter((j) => {
      if (sourceFilter !== "all" && j.source_type !== sourceFilter) return false;
      if (sourceNameFilter !== "all" && j.source_name !== sourceNameFilter)
        return false;
      if (statusFilter !== "all" && j.status !== statusFilter) return false;
      if (domainFilter !== "all" && j.domain !== domainFilter) return false;
      if (industryFilter !== "all" && j.industry !== industryFilter) return false;
      if (locationFilter !== "all" && j.location !== locationFilter) return false;
      if (expFilter !== "all" && j.experience_level !== expFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${j.title} ${j.source_name} ${j.domain} ${j.industry} ${j.location} ${j.experience_level} ${j.content_markdown}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    activeJds,
    sourceFilter,
    sourceNameFilter,
    statusFilter,
    domainFilter,
    industryFilter,
    locationFilter,
    expFilter,
    search,
  ]);

  const hasActiveFilter =
    search !== "" ||
    sourceFilter !== "all" ||
    sourceNameFilter !== "all" ||
    statusFilter !== "all" ||
    domainFilter !== "all" ||
    industryFilter !== "all" ||
    locationFilter !== "all" ||
    expFilter !== "all";

  const resetFilters = () => {
    setSearch("");
    setSourceFilter("all");
    setSourceNameFilter("all");
    setStatusFilter("all");
    setDomainFilter("all");
    setIndustryFilter("all");
    setLocationFilter("all");
    setExpFilter("all");
  };

  const openExisting = (jd: JobDescription) => {
    setIsCreating(false);
    setSelectedId(jd.id);
    setForm({
      title: jd.title,
      source_type: jd.source_type,
      source_name:
        jd.source_name ||
        (jd.source_type === "external"
          ? "Google Sheet nguồn ngoài"
          : "Công ty nội bộ"),
      is_blind: jd.is_blind,
      internal_company_name: jd.internal_company_name ?? "",
      internal_notes: jd.internal_notes ?? "",
      public_company_alias: jd.public_company_alias ?? "",
      domain: jd.domain,
      industry: jd.industry,
      location: jd.location,
      experience_level: jd.experience_level,
      salary_range: jd.salary_range ?? "",
      status: jd.status,
      content_markdown: jd.content_markdown,
      google_doc_url: jd.google_doc_url ?? "",
      last_synced_at: jd.last_synced_at,
    });
    setFeedback(null);
  };

  const startCreate = () => {
    setIsCreating(true);
    setSelectedId(null);
    setForm(EMPTY_JD);
    setFeedback(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFeedback("Vui lòng nhập tiêu đề vị trí JD.");
      return;
    }
    if (form.domain.trim()) addDomain(form.domain);
    if (form.industry.trim()) addIndustry(form.industry);
    if (form.source_name.trim()) addSource(form.source_name);

    const payload = {
      ...form,
      internal_company_name: form.internal_company_name?.trim() || null,
      internal_notes: form.internal_notes?.trim() || null,
      public_company_alias: form.public_company_alias?.trim() || null,
      salary_range: form.salary_range?.trim() || null,
      google_doc_url: form.google_doc_url?.trim() || null,
    };
    if (isCreating || !selectedJd) {
      const created = addJd(payload);
      setIsCreating(false);
      setSelectedId(created.id);
      setFeedback("Đã tạo và lưu JD mới vào Kho!");
    } else {
      updateJd(selectedJd.id, payload);
      setFeedback("Đã lưu cập nhật JD!");
    }
  };

  const handleAiParse = async () => {
    if (!rawPaste.trim()) return;
    setAiLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ai/parse-jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: rawPaste }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi AI");
      setForm((prev) => ({
        ...prev,
        title: json.data.title || prev.title,
        domain: json.data.domain || prev.domain,
        industry: json.data.industry || prev.industry,
        location: json.data.location || prev.location,
        experience_level: json.data.experience_level || prev.experience_level,
        salary_range: json.data.salary_range ?? prev.salary_range,
        content_markdown: json.data.content_markdown || prev.content_markdown,
      }));
      setShowAiParse(false);
      setRawPaste("");
      setFeedback(
        json.data.demo_mode
          ? "Đã điền sơ bộ (Chế độ Demo). Thêm GEMINI_API_KEY vào .env.local để AI bóc tách sâu."
          : "AI đã bóc tách JD xong — bạn kiểm tra lại rồi bấm Lưu JD!"
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Lỗi gọi AI");
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportDoc = () => {
    const html = `<html><head><meta charset="utf-8"><title>${form.title}</title></head><body><h1>${form.title}</h1><p><strong>Nguồn:</strong> ${form.source_name} | <strong>Lĩnh vực:</strong> ${form.domain} | <strong>Ngành:</strong> ${form.industry} | <strong>Địa điểm:</strong> ${form.location} | <strong>Kinh nghiệm:</strong> ${form.experience_level}</p><pre style="font-family: Arial; white-space: pre-wrap;">${form.content_markdown}</pre></body></html>`;
    const blob = new Blob([html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(form.title || "JD").replace(/\s+/g, "_")}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  React.useEffect(() => {
    if (!isCreating && selectedJd && form.title === "" && selectedJd.title !== "") {
      openExisting(selectedJd);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedJd?.id]);

  const extraFilterOptions: { key: ExtraFilterKey; label: string }[] = [
    { key: "industry", label: "Ngành" },
    { key: "location", label: "Địa điểm" },
    { key: "experience", label: "Kinh nghiệm" },
    { key: "source_name", label: "Nguồn chi tiết" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
            Kho JD (Kiểu Google Docs)
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Chọn & gõ gợi ý Lĩnh vực / Ngành / Nguồn (tự bổ sung mới), bộ lọc đa chiều linh hoạt và bảo vệ Blind JD.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSheetImport(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Nhập từ Google Sheet
          </button>
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] hover:opacity-90 text-white text-xs font-semibold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Tạo JD mới
          </button>
        </div>
      </div>

      {/* Filter Bar with "+ Thêm lọc" */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 space-y-2.5">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhanh theo vị trí, kỹ năng, ngành, nguồn..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            <option value="all">Loại nguồn: Tất cả</option>
            <option value="internal">Công ty nội bộ</option>
            <option value="external">Nguồn ngoài</option>
          </select>

          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            <option value="all">Lĩnh vực: Tất cả</option>
            {domains.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="urgent">Gấp (Urgent)</option>
            <option value="open">Đang tuyển</option>
            <option value="on_hold">Tạm dừng</option>
            <option value="closed">Đã đóng</option>
          </select>

          {activeExtraFilters.includes("industry") && (
            <select
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              <option value="all">Ngành: Tất cả</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          )}

          {activeExtraFilters.includes("location") && (
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              <option value="all">Địa điểm: Tất cả</option>
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          )}

          {activeExtraFilters.includes("experience") && (
            <select
              value={expFilter}
              onChange={(e) => setExpFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              <option value="all">Kinh nghiệm: Tất cả</option>
              {uniqueExperiences.map((ex) => (
                <option key={ex} value={ex}>{ex}</option>
              ))}
            </select>
          )}

          {activeExtraFilters.includes("source_name") && (
            <select
              value={sourceNameFilter}
              onChange={(e) => setSourceNameFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              <option value="all">Nguồn chi tiết: Tất cả</option>
              {sources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}

          {/* "+ Thêm lọc" dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddFilterMenu((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-dashed border-blue-400 text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm lọc
            </button>
            {showAddFilterMenu && (
              <div className="absolute right-0 mt-1 w-48 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#18181B] shadow-lg p-1.5 z-30 space-y-1">
                {extraFilterOptions.map((opt) => {
                  const enabled = activeExtraFilters.includes(opt.key);
                  return (
                    <label
                      key={opt.key}
                      className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() =>
                          setActiveExtraFilters((prev) =>
                            enabled
                              ? prev.filter((k) => k !== opt.key)
                              : [...prev, opt.key]
                          )
                        }
                      />
                      <Filter className="w-3 h-3 text-slate-400" />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Split view */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5 max-h-[75vh] overflow-y-auto pr-1">
          {filteredJds.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 text-sm text-slate-500">
              Không tìm thấy JD phù hợp bộ lọc.
            </div>
          ) : (
            filteredJds.map((jd) => {
              const active = !isCreating && selectedId === jd.id;
              return (
                <button
                  key={jd.id}
                  type="button"
                  onClick={() => openExisting(jd)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? "bg-blue-50/70 border-blue-400 dark:bg-blue-950/30 dark:border-blue-700"
                      : "bg-white dark:bg-[#111113] border-slate-200 dark:border-zinc-800 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100">
                      {jd.title}
                    </div>
                    {jd.is_blind && (
                      <span className="shrink-0 inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                        <EyeOff className="w-3 h-3" /> Ẩn danh
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      {jd.source_name}
                    </span>
                    {jd.industry && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800">
                        {jd.industry}
                      </span>
                    )}
                    {jd.location && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800">
                        {jd.location}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-8 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-zinc-200">
              <FileText className="w-4 h-4 text-[#2563EB]" />
              {isCreating ? "Soạn JD mới" : "Chi tiết & Chỉnh sửa JD"}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAiParse((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Bóc tách JD thô
              </button>
              <button
                type="button"
                onClick={handleExportDoc}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Xuất file Word (.doc)
              </button>
              {!isCreating && selectedJd && (
                <button
                  type="button"
                  onClick={() => {
                    softDeleteJd(selectedJd.id);
                    setSelectedId(null);
                    setIsCreating(true);
                    setForm(EMPTY_JD);
                    setFeedback("Đã chuyển JD vào Thùng rác.");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Xóa
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#2563EB] hover:bg-blue-700 text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Lưu JD
              </button>
            </div>
          </div>

          {feedback && (
            <div className="px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
              {feedback}
            </div>
          )}

          {showAiParse && (
            <div className="p-3.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2">
              <div className="text-xs font-medium text-indigo-900 dark:text-indigo-200">
                Dán nội dung JD thô (từ Email / Zalo / Google Sheet) để AI tự bóc tách:
              </div>
              <textarea
                rows={4}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder="Dán văn bản JD vào đây..."
                className="w-full p-2.5 text-sm rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-zinc-900"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAiParse(false)}
                  className="px-3 py-1 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiParse}
                  className="px-3 py-1 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {aiLoading ? "Đang bóc tách..." : "Bóc tách ngay"}
                </button>
              </div>
            </div>
          )}

          {/* Metadata with SmartComboboxes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Tiêu đề vị trí *
              </label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: Senior Backend Engineer (Node.js)"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Phân loại nguồn
              </label>
              <select
                value={form.source_type}
                onChange={(e) => {
                  const val = e.target.value as JdSourceType;
                  setForm({
                    ...form,
                    source_type: val,
                    is_blind: val === "external",
                  });
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <option value="internal">Công ty nội bộ</option>
                <option value="external">Nguồn ngoài (Đối tác / Agency)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Tên nguồn cụ thể (Chọn hoặc tự thêm mới)
              </label>
              <SmartCombobox
                value={form.source_name}
                onChange={(v) => setForm({ ...form, source_name: v })}
                options={sources}
                onAddOption={addSource}
                placeholder="Chọn hoặc gõ tên nguồn mới..."
                addLabel="Thêm nguồn mới"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Lĩnh vực (Xổ xuống chọn / Gõ gợi ý / Thêm mới)
              </label>
              <SmartCombobox
                value={form.domain}
                onChange={(v) => setForm({ ...form, domain: v })}
                options={domains}
                onAddOption={addDomain}
                placeholder="Chọn hoặc gõ lĩnh vực..."
                addLabel="Thêm lĩnh vực"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Ngành (Xổ xuống chọn / Gõ gợi ý / Thêm mới)
              </label>
              <SmartCombobox
                value={form.industry}
                onChange={(v) => setForm({ ...form, industry: v })}
                options={industries}
                onAddOption={addIndustry}
                placeholder="Chọn hoặc gõ ngành..."
                addLabel="Thêm ngành"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Địa điểm
              </label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="VD: TP. Hồ Chí Minh / Hà Nội / Remote"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Kinh nghiệm
              </label>
              <input
                value={form.experience_level}
                onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
                placeholder="VD: 2-3 năm / Senior"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Trạng thái
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as JdStatus })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <option value="urgent">Gấp (Urgent)</option>
                <option value="open">Đang tuyển</option>
                <option value="on_hold">Tạm dừng</option>
                <option value="closed">Đã đóng</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Mức lương hiển thị
              </label>
              <input
                value={form.salary_range ?? ""}
                onChange={(e) => setForm({ ...form, salary_range: e.target.value })}
                placeholder="VD: 25 - 40 triệu / Thỏa thuận"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Link Google Docs gốc (nếu có)
              </label>
              <div className="flex gap-1.5">
                <input
                  value={form.google_doc_url ?? ""}
                  onChange={(e) => setForm({ ...form, google_doc_url: e.target.value })}
                  placeholder="https://docs.google.com/document/d/..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                {form.google_doc_url && (
                  <a
                    href={form.google_doc_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 flex items-center rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    title="Mở Google Docs"
                  >
                    <ExternalLink className="w-4 h-4 text-[#2563EB]" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {form.source_type === "external" && (
            <div className="p-3.5 rounded-lg bg-purple-50/70 dark:bg-purple-950/25 border border-purple-200 dark:border-purple-900 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5" />
                  Lớp bảo mật Nguồn ngoài (Blind JD)
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs text-purple-800 dark:text-purple-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_blind}
                    onChange={(e) => setForm({ ...form, is_blind: e.target.checked })}
                  />
                  Tự động ẩn tên công ty khi AI viết bài
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  value={form.internal_company_name ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, internal_company_name: e.target.value })
                  }
                  placeholder="Tên công ty đối tác (CHỈ LƯU NỘI BỘ)"
                  className="px-3 py-1.5 text-xs rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-zinc-900"
                />
                <input
                  value={form.public_company_alias ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, public_company_alias: e.target.value })
                  }
                  placeholder="Tên hiển thị công khai (VD: Công ty Fintech Top đầu)"
                  className="px-3 py-1.5 text-xs rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-zinc-900"
                />
              </div>
              <input
                value={form.internal_notes ?? ""}
                onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
                placeholder="Ghi chú nội bộ (phí dịch vụ, người liên hệ — KHÔNG đưa vào bài đăng)"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-zinc-900"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
              Nội dung JD chi tiết (Chuẩn văn bản Google Docs / Markdown)
            </label>
            <textarea
              rows={11}
              value={form.content_markdown}
              onChange={(e) => setForm({ ...form, content_markdown: e.target.value })}
              placeholder="## Mô tả công việc&#10;- ...&#10;&#10;## Yêu cầu ứng viên&#10;- ...&#10;&#10;## Quyền lợi&#10;- ..."
              className="w-full p-4 text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/70 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
        </form>
      </div>

      {showSheetImport && (
        <JdSheetImportModal
          onClose={() => setShowSheetImport(false)}
          onImport={(items) => {
            items.forEach((item) => {
              if (item.domain) addDomain(item.domain);
              if (item.industry) addIndustry(item.industry);
              if (item.source_name) addSource(item.source_name);
              addJd(item);
            });
            setFeedback(`Đã nhập thành công ${items.length} JD từ Google Sheet vào Kho!`);
          }}
        />
      )}
    </div>
  );
}
