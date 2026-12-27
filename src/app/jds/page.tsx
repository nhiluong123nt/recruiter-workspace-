"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Filter,
  Link2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CtvPlaybookModal } from "@/components/CtvPlaybookModal";
import { JdSheetImportModal } from "@/components/JdSheetImportModal";
import { SmartCombobox } from "@/components/SmartCombobox";
import {
  buildCleanJdText,
  DEFAULT_JD_SECTION_ORDER,
  exportCleanJdPdf,
  exportCleanJdWord,
} from "@/lib/jd-export";
import { safeHttpUrl } from "@/lib/safe-url";
import { useWorkspace } from "@/lib/store";
import type {
  JdJobCategory,
  JdOutputSectionKey,
  JdSourceType,
  JdStatus,
  JobDescription,
} from "@/lib/types";

const JD_SECTION_LABELS: Record<JdOutputSectionKey, string> = {
  header_info: "1. Thông tin chung (Vị trí, Đơn vị/Ẩn danh, Địa điểm, Lương, KN)",
  responsibilities: "2. Mô tả công việc & Yêu cầu ứng viên",
  requirements: "Yêu cầu ứng viên (nếu tách riêng)",
  working_hours: "3. Thời gian làm việc",
  benefits: "4. Đãi ngộ & Phúc lợi",
  apply_info: "5. Thông tin & Mẫu yêu cầu ứng tuyển của bạn",
};

const EMPTY_JD: Omit<
  JobDescription,
  "id" | "deleted_at" | "created_at" | "updated_at"
> = {
  title: "",
  job_category: "office",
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
  working_hours: "",
  benefits: "",
  apply_instruction: "",
  headcount: 1,
  deadline: "",
  status: "open",
  content_markdown: "",
  google_doc_url: "",
  public_share_slug: null,
  public_share_url: null,
  last_synced_at: null,
};

type ExtraFilterKey = "industry" | "location" | "experience" | "source_name";

export default function JdsPage() {
  const {
    workspaces,
    activeWorkspaceId,
    jds,
    domains,
    industries,
    sources,
    activeProfile: recruiterProfile,
    activeWorkspaceLabel,
    matchesActiveWorkspace,
    getDefaultWorkspaceIdForNewItem,
    updateWorkspace,
    updateRecruiterProfile,
    addDomain,
    addIndustry,
    addSource,
    addJd,
    upsertJdsFromSheetRows,
    mergeWorkspacePlaybookAndTemplates,
    applyProfileToWorkspaceJds,
    updateJd,
    softDeleteJd,
    softDeleteJds,
    purgeJds,
  } = useWorkspace();

  const currentWorkspace = useMemo(() => {
    const targetId = getDefaultWorkspaceIdForNewItem();
    return workspaces.find((w) => w.id === targetId) ?? workspaces[0] ?? null;
  }, [workspaces, getDefaultWorkspaceIdForNewItem]);

  const activeJds = useMemo(
    () => jds.filter((j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)),
    [jds, matchesActiveWorkspace]
  );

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
  const [stripSensitive, setStripSensitive] = useState(true);
  const [removedSensitive, setRemovedSensitive] = useState<string[]>([]);
  const [showSheetImport, setShowSheetImport] = useState(false);
  const [showPlaybookModal, setShowPlaybookModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [copiedCleanJd, setCopiedCleanJd] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [sharingLink, setSharingLink] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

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

  const visibleCheckedIds = useMemo(() => {
    const visibleSet = new Set(filteredJds.map((j) => j.id));
    return checkedIds.filter((id) => visibleSet.has(id));
  }, [checkedIds, filteredJds]);

  const allVisibleChecked =
    filteredJds.length > 0 && visibleCheckedIds.length === filteredJds.length;

  const toggleCheckAllVisible = () => {
    if (allVisibleChecked) {
      setCheckedIds([]);
    } else {
      setCheckedIds(filteredJds.map((j) => j.id));
    }
  };

  const toggleCheckOne = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkSoftDelete = () => {
    if (visibleCheckedIds.length === 0) return;
    if (
      !window.confirm(
        `Chuyển ${visibleCheckedIds.length} JD đã chọn vào Thùng rác? (Bạn vẫn có thể khôi phục trong mục Thùng rác)`
      )
    ) {
      return;
    }
    softDeleteJds(visibleCheckedIds);
    if (selectedId && visibleCheckedIds.includes(selectedId)) {
      setSelectedId(null);
      setIsCreating(true);
      setForm(EMPTY_JD);
    }
    setCheckedIds([]);
    setFeedback(`Đã chuyển ${visibleCheckedIds.length} JD vào Thùng rác.`);
  };

  const handleBulkPurge = () => {
    if (visibleCheckedIds.length === 0) return;
    if (
      !window.confirm(
        `XÓA VĨNH VIỄN ${visibleCheckedIds.length} JD đã chọn? Thao tác này không thể khôi phục.`
      )
    ) {
      return;
    }
    purgeJds(visibleCheckedIds);
    if (selectedId && visibleCheckedIds.includes(selectedId)) {
      setSelectedId(null);
      setIsCreating(true);
      setForm(EMPTY_JD);
    }
    setCheckedIds([]);
    setFeedback(`Đã xóa vĩnh viễn ${visibleCheckedIds.length} JD.`);
  };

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
      job_category: jd.job_category ?? "office",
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
      working_hours: jd.working_hours ?? "",
      benefits: jd.benefits ?? "",
      apply_instruction:
        jd.apply_instruction ??
        (jd.job_category === "labor" &&
        recruiterProfile.apply_instruction_labor?.trim()
          ? recruiterProfile.apply_instruction_labor.trim()
          : recruiterProfile.apply_instruction),
      headcount: jd.headcount ?? 1,
      deadline: jd.deadline ?? "",
      status: jd.status,
      content_markdown: jd.content_markdown,
      google_doc_url: jd.google_doc_url ?? "",
      public_share_slug: jd.public_share_slug ?? null,
      public_share_url: jd.public_share_url ?? null,
      last_synced_at: jd.last_synced_at,
    });
    setRemovedSensitive([]);
    setFeedback(null);
  };

  const startCreate = () => {
    setIsCreating(true);
    setSelectedId(null);
    setForm({
      ...EMPTY_JD,
      working_hours: recruiterProfile.default_working_hours,
      benefits: recruiterProfile.default_benefits,
      apply_instruction: recruiterProfile.apply_instruction,
    });
    setRemovedSensitive([]);
    setFeedback("Đã điền sẵn Giờ làm, Đãi ngộ chung & Mẫu ứng tuyển của bạn!");
  };

  const activeSectionOrder: JdOutputSectionKey[] =
    recruiterProfile.jd_section_order && recruiterProfile.jd_section_order.length > 0
      ? recruiterProfile.jd_section_order
      : DEFAULT_JD_SECTION_ORDER;
  const hiddenSectionSet = new Set<JdOutputSectionKey>(
    recruiterProfile.jd_hidden_sections ?? []
  );

  const moveSectionOrder = (idx: number, dir: -1 | 1) => {
    const next = [...activeSectionOrder];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    updateRecruiterProfile({ jd_section_order: next });
  };

  const toggleSectionHidden = (key: JdOutputSectionKey) => {
    const next = new Set(hiddenSectionSet);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    updateRecruiterProfile({ jd_hidden_sections: Array.from(next) });
  };

  const handleCopyCleanJd = async () => {
    const text = buildCleanJdText(form, recruiterProfile, true);
    await navigator.clipboard.writeText(text);
    setCopiedCleanJd(true);
    setFeedback(
      "Đã copy JD gọn chuẩn (Tên công ty, Địa chỉ, Link JD, Thời gian làm việc & Cách ứng tuyển Email/Zalo)!"
    );
    setTimeout(() => setCopiedCleanJd(false), 1800);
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
      headcount: Number(form.headcount) || 1,
      deadline: form.deadline?.trim() || null,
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

  const applyParsedJdToForm = (
    data: {
      title?: string;
      domain?: string;
      industry?: string;
      location?: string;
      experience_level?: string;
      salary_range?: string | null;
      working_hours?: string | null;
      benefits?: string | null;
      content_markdown?: string;
      removed_sensitive_items?: string[];
      demo_mode?: boolean;
    },
    sourceLabel: string
  ) => {
    setForm((prev) => ({
      ...prev,
      title: data.title || prev.title,
      domain: data.domain || prev.domain,
      industry: data.industry || prev.industry,
      location: data.location || prev.location,
      experience_level: data.experience_level || prev.experience_level,
      salary_range: data.salary_range ?? prev.salary_range,
      working_hours:
        data.working_hours ||
        prev.working_hours ||
        (prev.source_type === "internal"
          ? recruiterProfile.default_working_hours
          : ""),
      benefits:
        data.benefits ||
        prev.benefits ||
        (prev.source_type === "internal" ? recruiterProfile.default_benefits : ""),
      apply_instruction:
        prev.apply_instruction || recruiterProfile.apply_instruction,
      content_markdown: data.content_markdown || prev.content_markdown,
    }));
    setRemovedSensitive(data.removed_sensitive_items ?? []);
    setShowAiParse(false);
    setRawPaste("");
    setFeedback(
      data.demo_mode
        ? `Đã đọc & sắp xếp nội dung từ ${sourceLabel} (Chế độ Demo). Thêm GEMINI_API_KEY để AI phân tích sâu hơn!`
        : `AI đã đọc ${sourceLabel}, lọc nhạy cảm & sắp xếp lại đúng thứ tự mẫu của bạn!`
    );
  };

  const handleAiParse = async () => {
    if (!rawPaste.trim()) return;
    setAiLoading(true);
    setFeedback(null);
    try {
      const orderLabels = activeSectionOrder
        .filter((k) => !hiddenSectionSet.has(k))
        .map((k) => JD_SECTION_LABELS[k]);
      const res = await fetch("/api/ai/parse-jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: rawPaste,
          stripSensitive,
          sectionOrder: orderLabels,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi AI");
      applyParsedJdToForm(json.data, "văn bản JD vừa dán");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Lỗi gọi AI");
    } finally {
      setAiLoading(false);
    }
  };

  const handleUploadJdFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiLoading(true);
    setFeedback(null);
    try {
      const orderLabels = activeSectionOrder
        .filter((k) => !hiddenSectionSet.has(k))
        .map((k) => JD_SECTION_LABELS[k]);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("stripSensitive", String(stripSensitive));
      fd.append("sectionOrder", JSON.stringify(orderLabels));

      const res = await fetch("/api/ai/parse-jd", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không đọc được file JD");
      applyParsedJdToForm(json.data, `file "${file.name}"`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Lỗi đọc file JD");
    } finally {
      setAiLoading(false);
      e.target.value = "";
    }
  };

  const handleNormalizeCurrentJd = async () => {
    const combined = [
      form.title,
      form.location ? `Địa điểm: ${form.location}` : "",
      form.salary_range ? `Mức lương: ${form.salary_range}` : "",
      form.experience_level ? `Kinh nghiệm: ${form.experience_level}` : "",
      form.working_hours ? `Thời gian làm việc: ${form.working_hours}` : "",
      form.content_markdown,
      form.benefits ? `Quyền lợi:\n${form.benefits}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    if (!combined.trim()) {
      setFeedback("JD hiện tại chưa có nội dung để lọc và sắp xếp.");
      return;
    }
    setAiLoading(true);
    setFeedback(null);
    try {
      const orderLabels = activeSectionOrder
        .filter((k) => !hiddenSectionSet.has(k))
        .map((k) => JD_SECTION_LABELS[k]);
      const res = await fetch("/api/ai/parse-jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: combined,
          stripSensitive,
          sectionOrder: orderLabels,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi chuẩn hóa JD");
      applyParsedJdToForm(json.data, "JD đang mở trong Kho");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Lỗi chuẩn hóa JD");
    } finally {
      setAiLoading(false);
    }
  };

  const handlePublishPublicLink = async () => {
    if (!form.title.trim()) {
      setFeedback("Vui lòng nhập tiêu đề JD trước khi tạo link công khai.");
      return;
    }
    setSharingLink(true);
    setFeedback(null);
    try {
      const targetJd: JobDescription = {
        ...form,
        id: selectedJd?.id || `jd-draft-${Date.now()}`,
        deleted_at: null,
        created_at: selectedJd?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const res = await fetch("/api/public-jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jd: targetJd, profile: recruiterProfile }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không tạo được link công khai.");

      const { slug, url } = json.data as { slug: string; url: string };
      setForm((prev) => ({
        ...prev,
        public_share_slug: slug,
        public_share_url: url,
      }));
      if (selectedJd) {
        updateJd(selectedJd.id, {
          public_share_slug: slug,
          public_share_url: url,
        });
      }
      await navigator.clipboard.writeText(url);
      setFeedback(
        `Đã tạo & copy Link JD công khai sạch: ${url} (tự động gắn vào nút Copy JD gửi ứng viên)!`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Lỗi tạo Link JD.");
    } finally {
      setSharingLink(false);
    }
  };

  const handleRevokePublicLink = async () => {
    if (!form.public_share_slug) return;
    setSharingLink(true);
    try {
      await fetch("/api/public-jd", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: form.public_share_slug }),
      });
      setForm((prev) => ({
        ...prev,
        public_share_slug: null,
        public_share_url: null,
      }));
      if (selectedJd) {
        updateJd(selectedJd.id, {
          public_share_slug: null,
          public_share_url: null,
        });
      }
      setFeedback("Đã thu hồi Link JD công khai — người ngoài không còn truy cập được nữa.");
    } finally {
      setSharingLink(false);
    }
  };

  const handleExportDoc = () => {
    exportCleanJdWord(form, recruiterProfile);
    setFeedback(
      "Đã tự tạo & tải file Word (.doc) sạch theo đúng mẫu của bạn (ẩn thông tin nội bộ & hoa hồng CTV)!"
    );
  };

  const handleExportPdf = () => {
    const ok = exportCleanJdPdf(form, recruiterProfile);
    setFeedback(
      ok
        ? "Đã mở bản in PDF A4 sạch theo đúng mẫu của bạn — chọn 'Lưu dưới dạng PDF (Save as PDF)' để gửi ứng viên!"
        : "Trình duyệt đang chặn cửa sổ bật lên (Popup). Hãy cho phép Popup để tự tạo PDF nhé!"
    );
  };

  // Tự động đồng bộ khung chi tiết bên phải & reset bộ lọc khi đổi Workspace
  React.useEffect(() => {
    setCheckedIds([]);
    resetFilters();
    if (activeJds.length > 0) {
      const stillExists = activeJds.find((j) => j.id === selectedId);
      if (stillExists) {
        openExisting(stillExists);
      } else {
        openExisting(activeJds[0]);
      }
    } else {
      setSelectedId(null);
      setIsCreating(true);
      setForm({
        ...EMPTY_JD,
        working_hours: recruiterProfile.default_working_hours,
        benefits: recruiterProfile.default_benefits,
        apply_instruction: recruiterProfile.apply_instruction,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const jdIdParam = new URLSearchParams(window.location.search).get("jdId");
    if (jdIdParam) {
      const target = activeJds.find((j) => j.id === jdIdParam);
      if (target) openExisting(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJds.length]);

  React.useEffect(() => {
    if (!isCreating && selectedJd) {
      openExisting(selectedJd);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedJd?.id, selectedJd?.updated_at]);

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
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100 flex flex-wrap items-center gap-2">
            <span>Kho JD (Kiểu Google Docs)</span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6]">
              {activeWorkspaceLabel}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Chọn & gõ gợi ý Lĩnh vực / Ngành / Nguồn (tự bổ sung mới), bộ lọc đa chiều linh hoạt và bảo vệ Blind JD.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {currentWorkspace && (
            <button
              type="button"
              onClick={() => setShowPlaybookModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D8D6FF] bg-[#ECEBFF]/70 dark:bg-indigo-950/40 dark:border-indigo-800 hover:bg-[#ECEBFF] text-[#5B5CE6] dark:text-indigo-300 text-xs font-semibold cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Sổ tay & Mẫu gửi ({currentWorkspace.submission_templates?.length ?? 0})
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-semibold cursor-pointer"
          >
            <Settings2 className="w-4 h-4 text-[#5B5CE6]" />
            Cấu hình Mẫu của tôi
          </button>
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
        <div className="lg:col-span-4 space-y-2.5 max-h-[75vh] overflow-y-auto overflow-x-hidden pr-1">
          {filteredJds.length > 0 && (
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white/95 dark:bg-[#111113]/95 backdrop-blur border border-slate-200 dark:border-zinc-800">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allVisibleChecked}
                  onChange={toggleCheckAllVisible}
                  className="w-4 h-4 rounded accent-[#5B5CE6] cursor-pointer"
                />
                <span>
                  {allVisibleChecked
                    ? `Bỏ chọn tất cả (${filteredJds.length})`
                    : `Chọn tất cả (${filteredJds.length})`}
                </span>
              </label>

              {visibleCheckedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleBulkSoftDelete}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Thùng rác ({visibleCheckedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkPurge}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Xóa hẳn ({visibleCheckedIds.length})
                  </button>
                </div>
              )}
            </div>
          )}

          {filteredJds.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 text-sm text-slate-500">
              Không tìm thấy JD phù hợp bộ lọc.
            </div>
          ) : (
            filteredJds.map((jd) => {
              const active = !isCreating && selectedId === jd.id;
              const isChecked = visibleCheckedIds.includes(jd.id);
              return (
                <div
                  key={jd.id}
                  onClick={() => openExisting(jd)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openExisting(jd);
                    }
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                    isChecked
                      ? "bg-rose-50/50 border-rose-300 dark:bg-rose-950/20 dark:border-rose-800"
                      : active
                      ? "bg-blue-50/70 border-blue-400 dark:bg-blue-950/30 dark:border-blue-700"
                      : "bg-white dark:bg-[#111113] border-slate-200 dark:border-zinc-800 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleCheckOne(jd.id)}
                    aria-label={`Chọn JD ${jd.title}`}
                    className="mt-0.5 w-4 h-4 shrink-0 rounded accent-[#5B5CE6] cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100 break-words">
                        {jd.title}
                      </div>
                      <div className="flex flex-wrap gap-1 justify-end">
                        {jd.is_new_from_sheet && (
                          <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold">
                            Mới từ Sheet
                          </span>
                        )}
                        {jd.is_edited_by_me && jd.sheet_row_key && (
                          <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-semibold">
                            Bản đã sửa
                          </span>
                        )}
                        {jd.is_blind && (
                          <span className="shrink-0 inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                            <EyeOff className="w-3 h-3" /> Ẩn danh
                          </span>
                        )}
                      </div>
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
                        <span
                          title={jd.location}
                          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 max-w-full truncate inline-block"
                        >
                          {jd.location}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#ECEBFF] text-[#5B5CE6] hover:bg-[#6C63FF] hover:text-white transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Phân tích JD có sẵn
              </button>
              <button
                type="button"
                onClick={handleCopyCleanJd}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-pointer"
              >
                {copiedCleanJd ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Đã Copy JD sạch
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy JD gửi ứng viên
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={sharingLink}
                onClick={handlePublishPublicLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
                title="Tự tạo link trang JD sạch trên web của bạn (ẩn danh Blind JD & có sẵn nút nhắn Zalo/Email)"
              >
                <Link2 className="w-3.5 h-3.5" />
                {sharingLink
                  ? "Đang tạo link..."
                  : form.public_share_url
                  ? "Cập nhật & Copy Link JD"
                  : "Tạo Link JD gửi UV"}
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 cursor-pointer"
              >
                Xuất PDF (Tự tạo)
              </button>
              <button
                type="button"
                onClick={handleExportDoc}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Xuất Word (.doc)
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

          {form.public_share_url && (
            <div className="px-3.5 py-2.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-semibold text-blue-900 dark:text-blue-200 shrink-0">
                  Link JD công khai:
                </span>
                <a
                  href={form.public_share_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 dark:text-blue-300 underline truncate"
                >
                  {form.public_share_url}
                </a>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(form.public_share_url!);
                    setFeedback("Đã copy Link JD công khai!");
                  }}
                  className="px-2.5 py-1 rounded-full bg-white dark:bg-zinc-900 border border-blue-200 text-blue-700 font-semibold cursor-pointer"
                >
                  Copy Link
                </button>
                <button
                  type="button"
                  disabled={sharingLink}
                  onClick={handleRevokePublicLink}
                  className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold cursor-pointer"
                >
                  Thu hồi link
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <div className="px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
              {feedback}
            </div>
          )}

          {showAiParse && (
            <div className="p-3.5 rounded-2xl bg-[#ECEBFF]/60 dark:bg-indigo-950/30 border border-[#D8D6FF] dark:border-indigo-900 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#111111] dark:text-indigo-200">
                  Đọc file JD (.DOCX / .PDF / .TXT), chuẩn hóa JD đang mở, hoặc dán text để lọc & sắp xếp theo thứ tự mẫu:
                </span>
                <label className="inline-flex items-center gap-1.5 font-medium text-[#5B5CE6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stripSensitive}
                    onChange={(e) => setStripSensitive(e.target.checked)}
                  />
                  Tự động xóa thông tin nhạy cảm (tên công ty, SĐT/email/link cũ)
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {aiLoading ? "Đang đọc file..." : "Tải file JD (.DOCX / .PDF / .TXT)"}
                  <input
                    type="file"
                    accept=".docx,.pdf,.txt,.md"
                    disabled={aiLoading}
                    onChange={handleUploadJdFile}
                    className="hidden"
                  />
                </label>
                {!isCreating && selectedJd && (
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleNormalizeCurrentJd}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-[#5B5CE6] text-[#5B5CE6] hover:bg-[#ECEBFF] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Lọc & Sắp xếp lại JD đang mở
                  </button>
                )}
              </div>

              <textarea
                rows={4}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder="Hoặc dán nguyên văn JD từ Google Docs / Sheet / Email / Zalo vào đây..."
                className="w-full p-2.5 text-sm rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-zinc-900"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAiParse(false)}
                  className="px-3 py-1.5 text-xs rounded-full border border-slate-200 dark:border-zinc-700 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={aiLoading || !rawPaste.trim()}
                  onClick={handleAiParse}
                  className="px-4 py-1.5 text-xs font-semibold rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white disabled:opacity-50 cursor-pointer"
                >
                  {aiLoading ? "Đang phân tích & lọc..." : "Phân tích & Sắp xếp theo mẫu"}
                </button>
              </div>
            </div>
          )}

          {removedSensitive.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>Đã tự động loại bỏ thông tin nhạy cảm:</strong>{" "}
                {removedSensitive.join(" • ")}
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
                Nhóm vị trí (tự chọn đúng mẫu yêu cầu gửi hồ sơ)
              </label>
              <select
                value={form.job_category ?? "office"}
                onChange={(e) => {
                  const cat = e.target.value as JdJobCategory;
                  const nextInstruction =
                    cat === "labor" && recruiterProfile.apply_instruction_labor?.trim()
                      ? recruiterProfile.apply_instruction_labor.trim()
                      : recruiterProfile.apply_instruction;
                  setForm({
                    ...form,
                    job_category: cat,
                    apply_instruction: nextInstruction,
                  });
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <option value="office">Việc làm Văn phòng (Yêu cầu CV)</option>
                <option value="labor">Việc làm Phổ thông / LĐPT (Họ tên, SĐT, Năm sinh, CCCD...)</option>
              </select>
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

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Số lượng cần tuyển
              </label>
              <input
                type="number"
                min={1}
                value={form.headcount ?? 1}
                onChange={(e) =>
                  setForm({ ...form, headcount: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Hạn tuyển (Deadline)
              </label>
              <input
                type="date"
                value={form.deadline ?? ""}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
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
                {safeHttpUrl(form.google_doc_url) && (
                  <a
                    href={safeHttpUrl(form.google_doc_url)!}
                    target="_blank"
                    rel="noopener noreferrer"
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
              <textarea
                rows={3}
                value={form.internal_notes ?? ""}
                onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
                placeholder="Ghi chú nội bộ (hoa hồng, bảo hành, người liên hệ PV — KHÔNG đưa vào bài đăng)"
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-zinc-900"
              />
            </div>
          )}

          {!isCreating && selectedJd?.sheet_raw_content && (
            <details className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs">
              <summary className="font-semibold text-slate-700 dark:text-zinc-300 cursor-pointer">
                Xem bản gốc từ Google Sheet (Chỉ để đối chiếu — bản JD bạn sửa bên dưới luôn được bảo vệ, không bị ghi đè khi đồng bộ)
              </summary>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-slate-500 dark:text-zinc-400">
                {selectedJd.sheet_raw_content}
              </pre>
            </details>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
              Nội dung Mô tả công việc & Yêu cầu
            </label>
            <textarea
              rows={9}
              value={form.content_markdown}
              onChange={(e) => setForm({ ...form, content_markdown: e.target.value })}
              placeholder="Mô tả công việc:&#10;• ...&#10;&#10;Yêu cầu ứng viên:&#10;• ..."
              className="w-full p-4 text-sm leading-relaxed rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/70 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          {/* Standard JD Sections: Working Hours, Benefits, Application Instructions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Giờ làm việc (tự điền theo Mẫu của bạn)
              </label>
              <textarea
                rows={3}
                value={form.working_hours ?? ""}
                onChange={(e) => setForm({ ...form, working_hours: e.target.value })}
                placeholder="VD: Thứ 2 – Thứ 6 (08:30 – 17:30)"
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Yêu cầu gửi hồ sơ theo mẫu (kèm mail/Zalo của bạn khi Copy)
              </label>
              <textarea
                rows={3}
                value={form.apply_instruction ?? ""}
                onChange={(e) =>
                  setForm({ ...form, apply_instruction: e.target.value })
                }
                placeholder="VD: Gửi CV PDF tiêu đề [Vị trí] - [Họ tên] kèm Portfolio..."
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Đãi ngộ & Phúc lợi (tự điền theo Mẫu của bạn)
              </label>
              <textarea
                rows={3}
                value={form.benefits ?? ""}
                onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                placeholder="• Lương tháng 13, thưởng KPI&#10;• BHXH đầy đủ..."
                className="w-full p-3 text-xs leading-relaxed rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
          </div>
        </form>
      </div>

      {/* My Recruiter Profile / Default JD Template Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111113] rounded-3xl border border-slate-200 dark:border-zinc-800 w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
              <div className="font-bold text-base text-[#111111] dark:text-zinc-100">
                Cấu hình Mẫu JD & Yêu cầu gửi — {currentWorkspace?.name || activeWorkspaceLabel}
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-500">
              Cấu hình này được <strong>lưu riêng cho từng Công ty / CTV</strong> ({currentWorkspace?.name || activeWorkspaceLabel}). Mọi JD mới, bản Copy hoặc file PDF/Word xuất ra sẽ tự động áp dụng đúng mẫu yêu cầu của bên này.
            </p>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-500 mb-1">Tên / Danh xưng Recruiter</label>
                  <input
                    value={recruiterProfile.recruiter_name}
                    onChange={(e) =>
                      updateRecruiterProfile({ recruiter_name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Email nhận CV của bạn</label>
                  <input
                    value={recruiterProfile.apply_email}
                    onChange={(e) =>
                      updateRecruiterProfile({ apply_email: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-500 mb-1">SĐT / Zalo nhận CV</label>
                  <input
                    value={recruiterProfile.apply_phone_zalo}
                    onChange={(e) =>
                      updateRecruiterProfile({ apply_phone_zalo: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Giờ làm việc mặc định</label>
                  <input
                    value={recruiterProfile.default_working_hours}
                    onChange={(e) =>
                      updateRecruiterProfile({
                        default_working_hours: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  Yêu cầu gửi hồ sơ — <strong>Việc làm Văn phòng</strong>
                </label>
                <textarea
                  rows={2}
                  value={recruiterProfile.apply_instruction}
                  onChange={(e) =>
                    updateRecruiterProfile({ apply_instruction: e.target.value })
                  }
                  placeholder="VD: CV ứng viên (bắt buộc) • Ngày giờ phỏng vấn (bắt buộc)"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  Yêu cầu gửi hồ sơ — <strong>Việc làm Phổ thông (LĐPT)</strong>
                </label>
                <textarea
                  rows={2}
                  value={recruiterProfile.apply_instruction_labor ?? ""}
                  onChange={(e) =>
                    updateRecruiterProfile({
                      apply_instruction_labor: e.target.value,
                    })
                  }
                  placeholder="VD: Họ tên, năm sinh, SĐT (bắt buộc) • Ngày giờ PV • Mang CCCD/VNeID cấp 2 khi đi PV"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Đãi ngộ / Phúc lợi chung mặc định</label>
                <textarea
                  rows={2}
                  value={recruiterProfile.default_benefits}
                  onChange={(e) =>
                    updateRecruiterProfile({ default_benefits: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  Dòng tiêu đề mở đầu khi xuất / Copy JD gửi ứng viên
                </label>
                <input
                  value={recruiterProfile.jd_header_prefix ?? "THÔNG TIN TUYỂN DỤNG:"}
                  onChange={(e) =>
                    updateRecruiterProfile({ jd_header_prefix: e.target.value })
                  }
                  placeholder="VD: THÔNG TIN TUYỂN DỤNG: hoặc [TUYỂN DỤNG GẤP]"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-2">
                <div className="font-semibold text-slate-800 dark:text-zinc-200">
                  Thứ tự các mục khi Lọc JD & Copy JD gửi đi (bấm ↑ / ↓ để đổi thứ tự):
                </div>
                <div className="space-y-1.5">
                  {activeSectionOrder.map((secKey, idx) => {
                    const enabled = !hiddenSectionSet.has(secKey);
                    return (
                      <div
                        key={secKey}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800"
                      >
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => toggleSectionHidden(secKey)}
                            className="accent-[#5B5CE6]"
                          />
                          <span
                            className={
                              enabled
                                ? "font-medium text-slate-800 dark:text-zinc-100"
                                : "line-through text-slate-400"
                            }
                          >
                            {JD_SECTION_LABELS[secKey]}
                          </span>
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSectionOrder(idx, -1)}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                            title="Đưa lên trên"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeSectionOrder.length - 1}
                            onClick={() => moveSectionOrder(idx, 1)}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                            title="Đưa xuống dưới"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {currentWorkspace && (
                <button
                  type="button"
                  onClick={() => {
                    const updatedCount = applyProfileToWorkspaceJds(currentWorkspace.id);
                    setForm((prev) => ({
                      ...prev,
                      apply_instruction:
                        prev.job_category === "labor" &&
                        recruiterProfile.apply_instruction_labor?.trim()
                          ? recruiterProfile.apply_instruction_labor.trim()
                          : recruiterProfile.apply_instruction,
                    }));
                    setShowProfileModal(false);
                    setFeedback(
                      `Đã cập nhật Yêu cầu gửi hồ sơ (phân biệt Văn phòng & LĐPT) của [${currentWorkspace.name}] cho toàn bộ ${updatedCount} JD hiện có!`
                    );
                  }}
                  className="px-4 py-2 rounded-full border border-[#5B5CE6] text-[#5B5CE6] hover:bg-[#ECEBFF] font-semibold cursor-pointer"
                >
                  Cập nhật cho tất cả JD của {currentWorkspace.name}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowProfileModal(false);
                  setFeedback(
                    `Đã lưu Cấu hình Mẫu JD & Yêu cầu gửi riêng cho [${currentWorkspace?.name || activeWorkspaceLabel}]!`
                  );
                }}
                className="px-5 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold cursor-pointer"
              >
                Xong & Lưu mẫu
              </button>
            </div>
          </div>
        </div>
      )}

      {showPlaybookModal && currentWorkspace && (
        <CtvPlaybookModal
          key={currentWorkspace.id}
          workspace={currentWorkspace}
          onClose={() => setShowPlaybookModal(false)}
          onSaveWorkspace={(patch) => updateWorkspace(currentWorkspace.id, patch)}
          onSyncApplyInstruction={(instruction) => {
            updateRecruiterProfile({ apply_instruction: instruction });
            applyProfileToWorkspaceJds(currentWorkspace.id);
            setForm((prev) => ({ ...prev, apply_instruction: instruction }));
          }}
        />
      )}

      {showSheetImport && (
        <JdSheetImportModal
          defaultSourceName={currentWorkspace?.name || "Google Sheet nguồn ngoài"}
          defaultBlind={currentWorkspace ? currentWorkspace.auto_blind : true}
          workspaceName={currentWorkspace?.name || activeWorkspaceLabel}
          onClose={() => setShowSheetImport(false)}
          onImport={(payload) => {
            const { added, updated } = upsertJdsFromSheetRows(payload.jds);
            let tplCount = 0;
            if (
              currentWorkspace &&
              (payload.playbook ||
                payload.adminContact ||
                payload.applyInstruction ||
                payload.applyInstructionLabor ||
                payload.templates.length > 0)
            ) {
              const res = mergeWorkspacePlaybookAndTemplates(currentWorkspace.id, {
                playbook: payload.playbook,
                adminContact: payload.adminContact,
                applyInstruction: payload.applyInstruction,
                applyInstructionLabor: payload.applyInstructionLabor,
                templates: payload.templates,
              });
              tplCount = res.addedTemplates;
            }
            setFeedback(
              `Đã nhập xong cho [${currentWorkspace?.name || activeWorkspaceLabel}]: +${added} JD mới, cập nhật ${updated} JD cũ${
                tplCount > 0 || payload.playbook
                  ? ` • Đã lưu Sổ tay & +${tplCount} mẫu gửi theo yêu cầu bên này!`
                  : "!"
              }`
            );
          }}
        />
      )}
    </div>
  );
}
