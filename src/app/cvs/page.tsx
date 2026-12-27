"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Folder,
  FolderPlus,
  MessageSquareText,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Star,
  Trash2,
  UploadCloud,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { CvSubmitTemplateModal } from "@/components/CvSubmitTemplateModal";
import { buildCvsCsv } from "@/lib/csv-export";
import { safeHttpUrl } from "@/lib/safe-url";
import { useWorkspace } from "@/lib/store";
import type {
  CommissionStatus,
  CvEvaluation,
  CvStage,
  CvVerdict,
} from "@/lib/types";

const VERDICT_META: Record<CvVerdict, { label: string; cls: string }> = {
  pass: {
    label: "Đạt",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  },
  review: {
    label: "Cần xem thêm",
    cls: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  },
  fail: {
    label: "Không đạt",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  },
};

const STAGE_LABEL: Record<CvStage, string> = {
  new: "Mới",
  contacted: "Đã phản hồi",
  interview: "Đi phỏng vấn",
  no_show: "Không đi PV",
  offer: "Đã gửi Offer",
  offer_declined: "Từ chối Offer",
  probation: "Đang thử việc",
  hired: "Đạt thử việc",
  rejected: "Loại",
};

type TreeSelection =
  | { kind: "all" }
  | { kind: "industry"; industry: string }
  | { kind: "jd"; jdId: string }
  | { kind: "folder"; folderId: string };

export default function CvsPage() {
  const {
    workspaces,
    jds,
    folders,
    cvs,
    matchesActiveWorkspace,
    activeWorkspaceLabel,
    addFolder,
    softDeleteFolder,
    addCv,
    updateCv,
    archiveCv,
    archiveAllFailedCvs,
    softDeleteCv,
  } = useWorkspace();

  const activeJds = useMemo(
    () => jds.filter((j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)),
    [jds, matchesActiveWorkspace]
  );
  const activeFolders = useMemo(
    () =>
      folders.filter(
        (f) => !f.deleted_at && matchesActiveWorkspace(f.workspace_id)
      ),
    [folders, matchesActiveWorkspace]
  );
  const activeCvs = useMemo(
    () =>
      cvs.filter(
        (c) =>
          !c.deleted_at &&
          !c.archived_at &&
          matchesActiveWorkspace(c.workspace_id)
      ),
    [cvs, matchesActiveWorkspace]
  );

  // Tree navigation (Industry -> Position/JD + Custom Folders)
  const [selection, setSelection] = useState<TreeSelection>({ kind: "all" });

  // Inside-node filters (Verdict quick tabs + "+ Thêm lọc")
  const [verdictFilter, setVerdictFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [duplicateAlert, setDuplicateAlert] = useState<string | null>(null);
  const [minScore, setMinScore] = useState<number>(0);
  const [dateFrom, setDateFrom] = useState<string>("");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [showExtraFilters, setShowExtraFilters] = useState(false);

  // New custom folder
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);

  // Upload & Evaluate CV
  const [uploadJdId, setUploadJdId] = useState<string>(activeJds[0]?.id ?? "");
  const [uploadFolderId, setUploadFolderId] = useState<string>("");
  const [uploadSource, setUploadSource] = useState<string>("");
  const [evaluating, setEvaluating] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [pitchCopied, setPitchCopied] = useState(false);

  // Edit / Inspect CV modal & Quick-add LĐPT (no-CV) modal
  const [editingCv, setEditingCv] = useState<CvEvaluation | null>(null);
  const [submittingCv, setSubmittingCv] = useState<CvEvaluation | null>(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [timelineInput, setTimelineInput] = useState("");
  const [crossJdId, setCrossJdId] = useState("");
  const [qaName, setQaName] = useState("");
  const [qaBirthYear, setQaBirthYear] = useState("");
  const [qaPhone, setQaPhone] = useState("");
  const [qaLocation, setQaLocation] = useState("");
  const [qaSource, setQaSource] = useState("Zalo / Facebook");
  const [qaSalary, setQaSalary] = useState("");
  const [qaNotes, setQaNotes] = useState("");
  const [qaJdId, setQaJdId] = useState<string>("");

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const cvIdParam = new URLSearchParams(window.location.search).get("cvId");
    if (cvIdParam) {
      const target = activeCvs.find((c) => c.id === cvIdParam);
      if (target) setEditingCv(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCvs.length]);

  React.useEffect(() => {
    setSelection({ kind: "all" });
    setUploadFolderId("");
    setEditingCv(null);
    setSubmittingCv(null);
    setShowQuickAdd(false);
    setUploadJdId(activeJds[0]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchesActiveWorkspace]);

  const handleQuickAddCandidate = (openSubmitModalAfter = false) => {
    const targetJdId = qaJdId || uploadJdId || activeJds[0]?.id;
    if (!qaName.trim() || !targetJdId) return;

    const cleanPhone = qaPhone.replace(/\D/g, "");
    if (cleanPhone.length >= 9) {
      const dup = cvs.find(
        (c) =>
          !c.deleted_at &&
          c.candidate_phone &&
          c.candidate_phone.replace(/\D/g, "") === cleanPhone
      );
      if (dup) {
        const dupWs = workspaces.find((w) => w.id === dup.workspace_id)?.name;
        const dupJd = jds.find((j) => j.id === dup.jd_id)?.title;
        setDuplicateAlert(
          `Cảnh báo trùng SĐT: "${qaName.trim()}" (${qaPhone}) trùng với hồ sơ "${dup.candidate_name || dup.cv_file_name}"${dupWs ? ` (${dupWs}` : ""}${dupJd ? ` — ${dupJd})` : dupWs ? ")" : ""}!`
        );
      }
    }

    const parsedYear = qaBirthYear.trim() ? Number(qaBirthYear.trim()) : null;
    const created = addCv({
      jd_id: targetJdId,
      folder_id: uploadFolderId || null,
      candidate_name: qaName.trim(),
      birth_year: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null,
      age:
        parsedYear && !Number.isNaN(parsedYear)
          ? new Date().getFullYear() - parsedYear
          : null,
      candidate_phone: qaPhone.trim() || null,
      candidate_email: null,
      living_location: qaLocation.trim() || null,
      expected_salary: qaSalary.trim() || null,
      candidate_source: qaSource.trim() || null,
      experience_summary: null,
      cv_file_name: "Nhập tay (LĐPT / Không CV)",
      verdict: "pass",
      match_score: 100,
      matched_criteria: ["Nhập nhanh trực tiếp từ Zalo/Facebook"],
      missing_criteria: [],
      red_flags: [],
      summary: qaNotes.trim() || "Ứng viên nhập nhanh (không cần file CV).",
      suggested_questions: [],
      stage: "new",
      recruiter_notes: qaNotes.trim() || null,
    });

    setQaName("");
    setQaBirthYear("");
    setQaPhone("");
    setQaLocation("");
    setQaSalary("");
    setQaNotes("");
    setShowQuickAdd(false);
    setUploadMsg(`Đã thêm nhanh ứng viên "${created.candidate_name}" vào Kho!`);
    if (openSubmitModalAfter) {
      setSubmittingCv(created);
    }
  };

  const jdMap = useMemo(
    () => new Map(activeJds.map((j) => [j.id, j])),
    [activeJds]
  );

  // Live duplicate detector across ALL CTV workspaces (including archived CVs)
  const findDuplicateMatches = (
    phone?: string | null,
    email?: string | null,
    excludeId?: string
  ) => {
    const cleanPhone = (phone || "").replace(/\D/g, "");
    const cleanEmail = (email || "").trim().toLowerCase();
    if (cleanPhone.length < 9 && !cleanEmail) return [];
    return cvs.filter((c) => {
      if (c.deleted_at || (excludeId && c.id === excludeId)) return false;
      const pMatch =
        cleanPhone.length >= 9 &&
        (c.candidate_phone || "").replace(/\D/g, "") === cleanPhone;
      const eMatch =
        Boolean(cleanEmail) &&
        (c.candidate_email || "").trim().toLowerCase() === cleanEmail;
      return pMatch || eMatch;
    });
  };

  const quickAddDuplicates = useMemo(
    () => findDuplicateMatches(qaPhone, null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qaPhone, cvs]
  );

  const editingDuplicates = useMemo(
    () =>
      editingCv
        ? findDuplicateMatches(
            editingCv.candidate_phone,
            editingCv.candidate_email,
            editingCv.id
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editingCv?.id, editingCv?.candidate_phone, editingCv?.candidate_email, cvs]
  );

  const handleAppendTimeline = (text: string) => {
    if (!editingCv || !text.trim()) return;
    const entry = {
      id: `act-${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      text: text.trim(),
    };
    const nextLog = [entry, ...(editingCv.activity_log ?? [])];
    const updated = { ...editingCv, activity_log: nextLog };
    setEditingCv(updated);
    updateCv(editingCv.id, { activity_log: nextLog });
    setTimelineInput("");
  };

  const handleCrossSubmitToJd = () => {
    if (!editingCv || !crossJdId) return;
    const targetJd = jds.find((j) => j.id === crossJdId && !j.deleted_at);
    if (!targetJd) return;
    const sourceJdTitle =
      jds.find((j) => j.id === editingCv.jd_id)?.title || "JD cũ";
    const cloned = addCv({
      workspace_id: targetJd.workspace_id,
      jd_id: targetJd.id,
      folder_id: null,
      candidate_name: editingCv.candidate_name,
      birth_year: editingCv.birth_year,
      age: editingCv.age,
      candidate_phone: editingCv.candidate_phone,
      candidate_email: editingCv.candidate_email,
      social_link: editingCv.social_link,
      living_location: editingCv.living_location,
      expected_salary: editingCv.expected_salary,
      candidate_source: editingCv.candidate_source,
      experience_summary: editingCv.experience_summary,
      cv_file_name: editingCv.cv_file_name,
      verdict: "review",
      match_score: editingCv.match_score,
      matched_criteria: editingCv.matched_criteria,
      missing_criteria: editingCv.missing_criteria,
      red_flags: editingCv.red_flags,
      summary: editingCv.summary,
      suggested_questions: editingCv.suggested_questions,
      stage: "new",
      recruiter_notes: editingCv.recruiter_notes,
      activity_log: [
        {
          id: `act-${Date.now().toString(36)}`,
          at: new Date().toISOString(),
          text: `Đẩy hồ sơ từ "${sourceJdTitle}" sang "${targetJd.title}"`,
        },
        ...(editingCv.activity_log ?? []),
      ],
    });
    setCrossJdId("");
    setEditingCv(cloned);
    setUploadMsg(
      `Đã đẩy ứng viên "${cloned.candidate_name || cloned.cv_file_name}" sang JD "${targetJd.title}"!`
    );
  };
  const folderMap = useMemo(
    () => new Map(activeFolders.map((f) => [f.id, f.name])),
    [activeFolders]
  );

  // Group JDs by Industry for Tree Sidebar
  const industryTree = useMemo(() => {
    const groups = new Map<string, typeof activeJds>();
    for (const jd of activeJds) {
      const ind = jd.industry?.trim() || "Ngành khác";
      const list = groups.get(ind) ?? [];
      list.push(jd);
      groups.set(ind, list);
    }
    return Array.from(groups.entries());
  }, [activeJds]);

  // CVs scoped to selected Industry / Position / Folder (before verdict tab)
  const scopedCvs = useMemo(() => {
    return activeCvs.filter((cv) => {
      if (selection.kind === "industry") {
        const jd = jdMap.get(cv.jd_id);
        const ind = jd?.industry?.trim() || "Ngành khác";
        return ind === selection.industry;
      }
      if (selection.kind === "jd") {
        return cv.jd_id === selection.jdId;
      }
      if (selection.kind === "folder") {
        return cv.folder_id === selection.folderId;
      }
      return true;
    });
  }, [activeCvs, selection, jdMap]);

  // Verdict counts inside current Industry / Position / Folder
  const counts = useMemo(
    () => ({
      all: scopedCvs.length,
      pass: scopedCvs.filter((c) => c.verdict === "pass").length,
      review: scopedCvs.filter((c) => c.verdict === "review").length,
      fail: scopedCvs.filter((c) => c.verdict === "fail").length,
    }),
    [scopedCvs]
  );

  const filteredCvs = useMemo(() => {
    return scopedCvs.filter((cv) => {
      if (verdictFilter !== "all" && cv.verdict !== verdictFilter) return false;
      if (cv.match_score < minScore) return false;
      if (dateFrom && cv.created_at.slice(0, 10) < dateFrom) return false;
      if (stageFilter !== "all" && cv.stage !== stageFilter) return false;
      if (
        sourceFilter.trim() &&
        !(cv.candidate_source ?? "")
          .toLowerCase()
          .includes(sourceFilter.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [scopedCvs, verdictFilter, minScore, dateFrom, stageFilter, sourceFilter]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const targetJd = activeJds.find((j) => j.id === uploadJdId) ?? activeJds[0];
    if (!targetJd) {
      setUploadMsg("Bạn cần tạo ít nhất 1 JD trong Kho JD trước khi chấm CV.");
      return;
    }

    setEvaluating(true);
    setUploadMsg(null);
    setDuplicateAlert(null);

    const otherOpenJds = activeJds
      .filter((j) => j.id !== targetJd.id && j.status !== "closed")
      .map((j) => ({
        id: j.id,
        title: j.title,
        domain: j.domain,
        industry: j.industry,
        experience_level: j.experience_level,
        location: j.location,
      }));

    let lastCreated: CvEvaluation | null = null;
    let successCount = 0;
    const dupMessages: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setBatchProgress(
          files.length > 1
            ? `Đang chấm ${i + 1}/${files.length}: ${file.name}...`
            : `AI đang chấm: ${file.name}...`
        );

        const fd = new FormData();
        fd.append("file", file);
        fd.append("jd", JSON.stringify(targetJd));
        fd.append("otherJds", JSON.stringify(otherOpenJds));

        const res = await fetch("/api/ai/evaluate-cv", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) throw new Error(`${file.name}: ${json.error || "Lỗi chấm CV"}`);

        const d = json.data;
        const normPhone = (d.candidate_phone ?? "").replace(/\s+/g, "").toLowerCase();
        const normEmail = (d.candidate_email ?? "").trim().toLowerCase();
        const dup = activeCvs.find((existing) => {
          const ep = (existing.candidate_phone ?? "").replace(/\s+/g, "").toLowerCase();
          const ee = (existing.candidate_email ?? "").trim().toLowerCase();
          return (
            (normPhone && ep && normPhone === ep) ||
            (normEmail && ee && normEmail === ee)
          );
        });
        if (dup) {
          const dupJd = jdMap.get(dup.jd_id)?.title || "JD khác";
          dupMessages.push(
            `⚠️ Trùng hồ sơ: "${dup.candidate_name || dup.cv_file_name}" từng nộp "${dupJd}" (${VERDICT_META[dup.verdict].label} — ${dup.match_score}%).`
          );
        }

        lastCreated = addCv({
          jd_id: targetJd.id,
          folder_id: uploadFolderId || null,
          candidate_name: d.candidate_name ?? null,
          birth_year: d.birth_year ?? null,
          age: d.age ?? null,
          candidate_phone: d.candidate_phone ?? null,
          candidate_email: d.candidate_email ?? null,
          living_location: d.living_location ?? null,
          expected_salary: d.expected_salary ?? null,
          candidate_source: uploadSource.trim() || null,
          experience_summary: d.experience_summary ?? null,
          cv_file_name: file.name,
          verdict: d.verdict ?? "review",
          match_score: d.match_score ?? 0,
          matched_criteria: d.matched_criteria ?? [],
          missing_criteria: d.missing_criteria ?? [],
          red_flags: d.red_flags ?? [],
          summary: d.summary ?? "",
          suggested_questions: d.suggested_questions ?? [],
          suggested_other_jds: d.suggested_other_jds ?? [],
          stage: "new",
          probation_status: "none",
          recruiter_notes: null,
        });
        successCount += 1;
      }

      if (dupMessages.length > 0) setDuplicateAlert(dupMessages.join(" | "));
      if (files.length === 1 && lastCreated) {
        setEditingCv(lastCreated);
      }
      setUploadMsg(
        files.length > 1
          ? `Đã chấm hàng loạt xong ${successCount}/${files.length} CV! Các mục CV không ghi được để trống để bạn nhập tay.`
          : `Đã chấm xong "${files[0].name}" (${lastCreated?.match_score ?? 0}%). Các mục CV không ghi được để trống để bạn nhập tay.`
      );
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : "Lỗi upload CV");
    } finally {
      setEvaluating(false);
      setBatchProgress(null);
      e.target.value = "";
    }
  };

  const handleCopyCandidatePitch = async (cv: CvEvaluation) => {
    const jd = jdMap.get(cv.jd_id);
    const sc = cv.interview_scorecard;
    const avgScore = sc
      ? ((sc.technical + sc.attitude + sc.communication + sc.culture_fit) / 4).toFixed(1)
      : null;

    const lines = [
      `GIỚI THIỆU ỨNG VIÊN — ${jd?.title || "Vị trí tuyển dụng"}`,
      `• Mã hồ sơ: ${cv.applicant_code || "UV"}`,
      `• Họ tên: ${cv.candidate_name || "(Chưa cập nhật)"}`,
      cv.birth_year || cv.age
        ? `• Năm sinh / Tuổi: ${cv.birth_year ?? "—"} (${cv.age ?? "—"} tuổi)`
        : null,
      cv.experience_summary ? `• Kinh nghiệm: ${cv.experience_summary}` : null,
      cv.living_location ? `• Khu vực sống: ${cv.living_location}` : null,
      cv.expected_salary ? `• Mức lương mong muốn: ${cv.expected_salary}` : null,
      `• Đánh giá hồ sơ (AI): ${cv.match_score}% (${VERDICT_META[cv.verdict].label})`,
      cv.matched_criteria.length > 0
        ? `• Điểm mạnh khớp JD:\n  - ${cv.matched_criteria.join("\n  - ")}`
        : null,
      cv.summary ? `• Tóm tắt nhanh: ${cv.summary}` : null,
      sc && sc.result !== "pending"
        ? `• Kết quả phỏng vấn: ${avgScore}/5.0 (${sc.result === "pass" ? "Đạt PV" : sc.result === "consider" ? "Cân nhắc" : "Chưa đạt"})${sc.agreed_salary ? ` — Lương đề xuất: ${sc.agreed_salary}` : ""}`
        : null,
      cv.recruiter_notes ? `• Ghi chú HR: ${cv.recruiter_notes}` : null,
    ].filter(Boolean);

    await navigator.clipboard.writeText(lines.join("\n"));
    setPitchCopied(true);
    setTimeout(() => setPitchCopied(false), 1800);
  };

  const handleExportCsv = () => {
    const csv = buildCvsCsv(filteredCvs, activeJds, activeFolders);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `danh_sach_cv_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100 flex flex-wrap items-center gap-2">
            <span>Kho CV & Thư mục theo Ngành / Vị trí</span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6]">
              {activeWorkspaceLabel}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Xếp cây thư mục theo Ngành → Vị trí tuyển dụng, lọc nhanh Đạt / Không đạt / % / Thời gian & xuất Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQaJdId(
                selection.kind === "jd"
                  ? selection.jdId
                  : uploadJdId || activeJds[0]?.id || ""
              );
              setShowQuickAdd(true);
            }}
            disabled={activeJds.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Nhập nhanh UV (LĐPT / Không CV)
          </button>
          <button
            type="button"
            onClick={() => {
              const moved = archiveAllFailedCvs(
                selection.kind === "jd" ? selection.jdId : undefined
              );
              setUploadMsg(
                moved > 0
                  ? `Đã chuyển ${moved} CV Không đạt sang Kho Lưu trữ (có thể lục lại bất cứ lúc nào).`
                  : "Không có CV Không đạt nào cần lưu trữ trong mục hiện tại."
              );
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5 text-[#5B5CE6]" />
            Cất nhanh CV Không đạt
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#5B5CE6]" />
            Xuất Excel / CSV ({filteredCvs.length})
          </button>
        </div>
      </div>

      {/* Upload & AI Screening bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">
          Tải lên & AI Đánh giá CV mới (PDF / DOCX ≤ 5MB)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <select
            value={uploadJdId}
            onChange={(e) => setUploadJdId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            {activeJds.map((j) => (
              <option key={j.id} value={j.id}>
                Vị trí: {j.title}
              </option>
            ))}
          </select>
          <select
            value={uploadFolderId}
            onChange={(e) => setUploadFolderId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            <option value="">Thư mục phụ: (Tự động theo Vị trí)</option>
            {activeFolders.map((f) => (
              <option key={f.id} value={f.id}>
                Thư mục: {f.name}
              </option>
            ))}
          </select>
          <input
            value={uploadSource}
            onChange={(e) => setUploadSource(e.target.value)}
            placeholder="Nguồn ứng viên (Threads, FB, LinkedIn...)"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          />
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] hover:opacity-90 text-white text-xs font-semibold cursor-pointer">
            <UploadCloud className="w-4 h-4" />
            {evaluating ? batchProgress || "AI đang chấm..." : "Chọn 1 hoặc nhiều CV & Chấm"}
            <input
              type="file"
              accept=".pdf,.docx"
              multiple
              disabled={evaluating}
              onChange={handleUploadFile}
              className="hidden"
            />
          </label>
        </div>
        {uploadMsg && (
          <div className="text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 rounded-lg">
            {uploadMsg}
          </div>
        )}
        {duplicateAlert && (
          <div className="text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 px-3 py-2 rounded-lg">
            {duplicateAlert}
          </div>
        )}
      </div>

      {/* Main grid: Industry/Position Tree + CV Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-3 space-y-4">
          {/* Tree 1: By Industry -> Position */}
          <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Xếp theo Ngành & Vị trí
            </div>

            <button
              type="button"
              onClick={() => setSelection({ kind: "all" })}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                selection.kind === "all"
                  ? "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400"
                  : "text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
              }`}
            >
              <span className="flex items-center gap-2">
                <Folder className="w-3.5 h-3.5" /> Tất cả CV
              </span>
              <span>{activeCvs.length}</span>
            </button>

            <div className="space-y-2 pt-1">
              {industryTree.map(([industry, industryJds]) => {
                const indCount = activeCvs.filter((c) =>
                  industryJds.some((j) => j.id === c.jd_id)
                ).length;
                const isIndSelected =
                  selection.kind === "industry" && selection.industry === industry;

                return (
                  <div key={industry} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setSelection({ kind: "industry", industry })}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        isIndSelected
                          ? "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400"
                          : "text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{industry}</span>
                      </span>
                      <span className="text-[11px] text-slate-400">{indCount}</span>
                    </button>

                    <div className="pl-3 space-y-0.5 border-l border-slate-200 dark:border-zinc-800 ml-3">
                      {industryJds.map((jd) => {
                        const jdCount = activeCvs.filter(
                          (c) => c.jd_id === jd.id
                        ).length;
                        const isJdSelected =
                          selection.kind === "jd" && selection.jdId === jd.id;
                        return (
                          <button
                            key={jd.id}
                            type="button"
                            onClick={() => setSelection({ kind: "jd", jdId: jd.id })}
                            className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs cursor-pointer ${
                              isJdSelected
                                ? "bg-blue-50 text-[#2563EB] font-medium dark:bg-blue-950/50 dark:text-blue-400"
                                : "text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
                            }`}
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <Briefcase className="w-3 h-3 shrink-0" />
                              <span className="truncate">{jd.title}</span>
                            </span>
                            <span className="text-[11px]">{jdCount}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tree 2: Custom Folders */}
          <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Thư mục tự tạo
              </span>
              <button
                type="button"
                onClick={() => setShowNewFolder((v) => !v)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-[#2563EB] cursor-pointer"
                title="Tạo thư mục riêng"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </div>

            {showNewFolder && (
              <div className="flex gap-1.5">
                <input
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Tên thư mục..."
                  className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newFolderName.trim()) return;
                    addFolder(newFolderName.trim(), null);
                    setNewFolderName("");
                    setShowNewFolder(false);
                  }}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#2563EB] text-white cursor-pointer"
                >
                  Tạo
                </button>
              </div>
            )}

            <div className="space-y-1">
              {activeFolders.map((f) => {
                const count = activeCvs.filter((c) => c.folder_id === f.id).length;
                const active =
                  selection.kind === "folder" && selection.folderId === f.id;
                return (
                  <div
                    key={f.id}
                    className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                      active
                        ? "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400"
                        : "text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelection({ kind: "folder", folderId: f.id })}
                      className="flex items-center gap-2 truncate flex-1 text-left cursor-pointer"
                    >
                      <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: f.color }} />
                      <span className="truncate">{f.name}</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <span>{count}</span>
                      <button
                        type="button"
                        onClick={() => softDeleteFolder(f.id)}
                        className="opacity-0 group-hover:opacity-100 text-rose-500 cursor-pointer"
                        title="Xóa thư mục vào Thùng rác"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Quick Verdict Tabs + Dynamic Filters + Table */}
        <div className="lg:col-span-9 space-y-3">
          <div className="p-3 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Verdict Quick Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "all", label: `Tất cả (${counts.all})` },
                  { key: "pass", label: `Đạt (${counts.pass})` },
                  { key: "review", label: `Cần xem thêm (${counts.review})` },
                  { key: "fail", label: `Không đạt (${counts.fail})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setVerdictFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      verdictFilter === tab.key
                        ? "bg-[#2563EB] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex rounded-full bg-slate-100 dark:bg-zinc-800 p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={`px-2.5 py-1 rounded-full cursor-pointer ${
                      viewMode === "table"
                        ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                        : "text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    Bảng
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("kanban")}
                    className={`px-2.5 py-1 rounded-full cursor-pointer ${
                      viewMode === "kanban"
                        ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                        : "text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    Kanban
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExtraFilters((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-dashed border-blue-400 text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm lọc
                </button>
                {(minScore > 0 || dateFrom || stageFilter !== "all" || sourceFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMinScore(0);
                      setDateFrom("");
                      setStageFilter("all");
                      setSourceFilter("");
                    }}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Xóa lọc
                  </button>
                )}
              </div>
            </div>

            {showExtraFilters && (
              <div className="flex flex-wrap gap-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800 items-center text-xs">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
                  <span>Đạt tối thiểu:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={minScore}
                    onChange={(e) => setMinScore(Number(e.target.value) || 0)}
                    className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                  <span>%</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
                  <span>Từ ngày:</span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="all">Trạng thái: Tất cả</option>
                  {Object.entries(STAGE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <input
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  placeholder="Lọc theo nguồn (Threads, FB...)"
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
            )}
          </div>

          {viewMode === "kanban" ? (
            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
              {(Object.entries(STAGE_LABEL) as [CvStage, string][]).map(
                ([stageKey, stageTitle]) => {
                  const stageCvs = filteredCvs.filter((c) => c.stage === stageKey);
                  return (
                    <div
                      key={stageKey}
                      className="rounded-2xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[#111111] dark:text-zinc-100">
                        <span>{stageTitle}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#ECEBFF] text-[#5B5CE6] text-[10px]">
                          {stageCvs.length}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {stageCvs.map((cv) => (
                          <div
                            key={cv.id}
                            onClick={() => setEditingCv(cv)}
                            className="p-2.5 rounded-xl bg-[#F7F8FA] dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 hover:border-[#6C63FF] cursor-pointer space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-mono text-slate-400">
                                {cv.applicant_code || "UV"}
                              </span>
                              <span className="text-[11px] font-bold text-[#5B5CE6]">
                                {cv.match_score}%
                              </span>
                            </div>
                            <div className="font-semibold text-xs text-[#111111] dark:text-zinc-100 truncate">
                              {cv.candidate_name || "(Trống)"}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {jdMap.get(cv.jd_id)?.title || "JD"}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${VERDICT_META[cv.verdict].cls}`}>
                                {VERDICT_META[cv.verdict].label}
                              </span>
                              {cv.is_talent_pool && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#EEDDFB] text-[#3B1D5E]">
                                  Talent Pool
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          ) : (
          <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 text-slate-500 dark:text-zinc-400">
                  <th className="p-3 font-medium whitespace-nowrap">Thời gian</th>
                  <th className="p-3 font-medium whitespace-nowrap">Họ tên</th>
                  <th className="p-3 font-medium whitespace-nowrap">Năm sinh / Tuổi</th>
                  <th className="p-3 font-medium whitespace-nowrap">Kết quả & % Đạt</th>
                  <th className="p-3 font-medium whitespace-nowrap">Range lương JD (Công ty)</th>
                  <th className="p-3 font-medium whitespace-nowrap">Lương ứng viên mong muốn</th>
                  <th className="p-3 font-medium whitespace-nowrap">Nguồn</th>
                  <th className="p-3 font-medium whitespace-nowrap">Địa điểm sống</th>
                  <th className="p-3 font-medium whitespace-nowrap">Vị trí / Ngành</th>
                  <th className="p-3 font-medium whitespace-nowrap">Trạng thái</th>
                  <th className="p-3 font-medium text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {filteredCvs.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500">
                      Chưa có CV nào trong mục này.
                    </td>
                  </tr>
                ) : (
                  filteredCvs.map((cv) => {
                    const jd = jdMap.get(cv.jd_id);
                    const barColor =
                      cv.match_score >= 75
                        ? "bg-emerald-500"
                        : cv.match_score >= 50
                        ? "bg-amber-500"
                        : "bg-rose-500";
                    return (
                      <tr
                        key={cv.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/50 transition-colors"
                      >
                        <td className="p-3 whitespace-nowrap text-slate-500">
                          {new Date(cv.created_at).toLocaleDateString("vi-VN")}
                        </td>
                        <td className="p-3 font-medium text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                          <div>{cv.candidate_name || <span className="text-slate-400 italic">(Trống)</span>}</div>
                          <div className="text-[11px] text-slate-400 font-normal">
                            {cv.candidate_phone || cv.candidate_email || cv.cv_file_name}
                          </div>
                        </td>
                        <td className="p-3 whitespace-nowrap text-slate-600 dark:text-zinc-300">
                          {cv.birth_year || cv.age
                            ? `${cv.birth_year ?? "—"} (${cv.age ?? "—"}t)`
                            : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-full font-medium ${VERDICT_META[cv.verdict].cls}`}>
                              {VERDICT_META[cv.verdict].label}
                            </span>
                            <span className="font-semibold text-slate-800 dark:text-zinc-200">
                              {cv.match_score}%
                            </span>
                          </div>
                          <div className="mt-1 w-24 h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${cv.match_score}%` }}
                            />
                          </div>
                        </td>
                        <td className="p-3 whitespace-nowrap text-slate-600 dark:text-zinc-300 font-medium">
                          {jd?.salary_range || <span className="text-slate-400">Thỏa thuận</span>}
                        </td>
                        <td className="p-3 whitespace-nowrap text-slate-600 dark:text-zinc-300">
                          {cv.expected_salary || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="p-3 whitespace-nowrap text-slate-600 dark:text-zinc-300">
                          {cv.candidate_source || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="p-3 whitespace-nowrap text-slate-600 dark:text-zinc-300">
                          {cv.living_location || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="p-3 max-w-[180px]">
                          <div className="truncate font-medium text-slate-700 dark:text-zinc-200">
                            {jd?.title || "JD"}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {jd?.industry || "—"}
                            {cv.folder_id ? ` • ${folderMap.get(cv.folder_id)}` : ""}
                          </div>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                            {STAGE_LABEL[cv.stage]}
                          </span>
                        </td>
                        <td className="p-3 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={() => setEditingCv(cv)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-blue-50 text-[#5B5CE6] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Chi tiết
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubmittingCv(cv)}
                            className="inline-flex items-center p-1 rounded hover:bg-emerald-50 text-emerald-600 ml-1 cursor-pointer"
                            title="Gửi UV theo mẫu yêu cầu của bên CTV"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              archiveCv(
                                cv.id,
                                cv.verdict === "fail"
                                  ? "CV Không đạt — Lưu trữ lâu dài"
                                  : "Lưu trữ tạm để gọn danh sách"
                              )
                            }
                            className="inline-flex items-center p-1 rounded hover:bg-purple-50 text-[#5B5CE6] ml-1 cursor-pointer"
                            title="Cất vào Kho Lưu trữ dài hạn (lục lại sau)"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => softDeleteCv(cv.id)}
                            className="inline-flex items-center p-1 rounded hover:bg-rose-50 text-rose-500 ml-1 cursor-pointer"
                            title="Chuyển vào Thùng rác"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          )}
        </div>
      </div>

      {/* CV Detail & Manual Edit Modal */}
      {editingCv && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111113] rounded-2xl border border-slate-200 dark:border-zinc-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-zinc-100">
                  Hồ sơ CV: {editingCv.candidate_name || "(Chưa rõ tên — nhập tay bên dưới)"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  File: {editingCv.cv_file_name} • Điểm AI: <strong>{editingCv.match_score}%</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubmittingCv(editingCv)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Gửi theo mẫu bên CTV
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyCandidatePitch(editingCv)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#ECEBFF] text-[#5B5CE6] hover:bg-[#6C63FF] hover:text-white transition-colors cursor-pointer"
                >
                  {pitchCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Đã Copy Pitch!
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-3.5 h-3.5" /> Copy gửi Sếp / Đối tác
                    </>
                  )}
                </button>
                <Link
                  href={`/replies?cvId=${editingCv.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  <MessageSquareText className="w-3.5 h-3.5" /> Phản hồi ứng viên
                </Link>
                <button
                  type="button"
                  onClick={() => setEditingCv(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Họ tên ứng viên</label>
                <input
                  value={editingCv.candidate_name ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, candidate_name: e.target.value || null })
                  }
                  placeholder="Để trống nếu chưa có"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Năm sinh</label>
                <input
                  type="number"
                  value={editingCv.birth_year ?? ""}
                  onChange={(e) => {
                    const y = e.target.value ? Number(e.target.value) : null;
                    setEditingCv({
                      ...editingCv,
                      birth_year: y,
                      age: y ? new Date().getFullYear() - y : editingCv.age,
                    });
                  }}
                  placeholder="VD: 1997"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Tuổi</label>
                <input
                  type="number"
                  value={editingCv.age ?? ""}
                  onChange={(e) =>
                    setEditingCv({
                      ...editingCv,
                      age: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="Tự tính hoặc nhập tay"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Số điện thoại</label>
                <input
                  value={editingCv.candidate_phone ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, candidate_phone: e.target.value || null })
                  }
                  placeholder="Để trống nếu chưa có"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Email</label>
                <input
                  value={editingCv.candidate_email ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, candidate_email: e.target.value || null })
                  }
                  placeholder="Để trống nếu chưa có"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Địa điểm sống</label>
                <input
                  value={editingCv.living_location ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, living_location: e.target.value || null })
                  }
                  placeholder="VD: Quận 7, TP.HCM"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Mức lương mong muốn</label>
                <input
                  value={editingCv.expected_salary ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, expected_salary: e.target.value || null })
                  }
                  placeholder="VD: 30 triệu gross"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Nguồn ứng viên</label>
                <input
                  value={editingCv.candidate_source ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, candidate_source: e.target.value || null })
                  }
                  placeholder="Threads / Facebook / LinkedIn..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Thư mục phụ</label>
                <select
                  value={editingCv.folder_id ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, folder_id: e.target.value || null })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="">(Theo Vị trí & Ngành)</option>
                  {activeFolders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Kết quả</label>
                <select
                  value={editingCv.verdict}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, verdict: e.target.value as CvVerdict })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="pass">Đạt</option>
                  <option value="review">Cần xem thêm</option>
                  <option value="fail">Không đạt</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Trạng thái xử lý</label>
                <select
                  value={editingCv.stage}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, stage: e.target.value as CvStage })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  {Object.entries(STAGE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Kinh nghiệm</label>
                <input
                  value={editingCv.experience_summary ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, experience_summary: e.target.value || null })
                  }
                  placeholder="VD: 3 năm - Middle"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-slate-500 mb-1">
                  Link Facebook / LinkedIn / Portfolio ứng viên (để trống nếu không có)
                </label>
                <div className="flex gap-2">
                  <input
                    value={editingCv.social_link ?? ""}
                    onChange={(e) =>
                      setEditingCv({ ...editingCv, social_link: e.target.value || null })
                    }
                    placeholder="https://facebook.com/... hoặc https://linkedin.com/in/..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                  {safeHttpUrl(editingCv.social_link) && (
                    <a
                      href={safeHttpUrl(editingCv.social_link)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#ECEBFF] text-[#5B5CE6] font-medium hover:bg-[#6C63FF] hover:text-white transition-colors"
                    >
                      Mở link
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900/70 space-y-3 text-xs">
              <div className="font-semibold text-slate-800 dark:text-zinc-200">
                Phân tích AI: {editingCv.summary}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Tiêu chí Đạt
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-zinc-300">
                    {editingCv.matched_criteria.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
                <div>
                  <div className="font-medium text-rose-700 dark:text-rose-400 flex items-center gap-1 mb-1">
                    <XCircle className="w-3.5 h-3.5" /> Tiêu chí Thiếu / Red flags
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-zinc-300">
                    {[...editingCv.missing_criteria, ...editingCv.red_flags].map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              </div>
              {editingCv.suggested_questions.length > 0 && (
                <div>
                  <div className="font-medium text-[#2563EB] mb-1">Câu hỏi phỏng vấn gợi ý:</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-zinc-300">
                    {editingCv.suggested_questions.map((q, i) => <li key={i}>{q}</li>)}
                  </ul>
                </div>
              )}

              {/* Cross-JD Recommendation */}
              {editingCv.suggested_other_jds && editingCv.suggested_other_jds.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-[#5B5CE6]">
                    Gợi ý phù hợp với vị trí JD khác đang có trong Kho:
                  </div>
                  {editingCv.suggested_other_jds.map((s) => (
                    <div
                      key={s.jd_id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800"
                    >
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-zinc-100">
                          {s.jd_title} ({s.match_score}%)
                        </span>
                        <div className="text-[11px] text-slate-500">{s.reason}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingCv({ ...editingCv, jd_id: s.jd_id })
                        }
                        className="px-2.5 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6] font-semibold text-[11px] cursor-pointer hover:bg-[#6C63FF] hover:text-white transition-colors"
                      >
                        Chuyển sang JD này
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Interview Scorecard (Phiếu đánh giá sau Phỏng vấn) */}
            <div className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-500" />
                  Phiếu Đánh giá sau Phỏng vấn (Thang 1–5)
                </span>
                {editingCv.interview_scorecard && (
                  <span className="font-bold text-amber-800 dark:text-amber-300">
                    TB:{" "}
                    {(
                      (editingCv.interview_scorecard.technical +
                        editingCv.interview_scorecard.attitude +
                        editingCv.interview_scorecard.communication +
                        editingCv.interview_scorecard.culture_fit) /
                      4
                    ).toFixed(1)}
                    /5.0
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    { key: "technical", label: "Chuyên môn" },
                    { key: "attitude", label: "Thái độ" },
                    { key: "communication", label: "Giao tiếp" },
                    { key: "culture_fit", label: "Hợp văn hóa" },
                  ] as const
                ).map((item) => {
                  const sc = editingCv.interview_scorecard ?? {
                    technical: 3,
                    attitude: 3,
                    communication: 3,
                    culture_fit: 3,
                    result: "pending" as const,
                    agreed_salary: null,
                    interviewer_notes: null,
                  };
                  return (
                    <div key={item.key}>
                      <label className="block text-slate-600 dark:text-zinc-400 mb-1">
                        {item.label} (1-5)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={sc[item.key]}
                        onChange={(e) =>
                          setEditingCv({
                            ...editingCv,
                            interview_scorecard: {
                              ...sc,
                              [item.key]: Math.min(5, Math.max(1, Number(e.target.value) || 1)),
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-zinc-900"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={editingCv.interview_scorecard?.result ?? "pending"}
                  onChange={(e) => {
                    const sc = editingCv.interview_scorecard ?? {
                      technical: 3,
                      attitude: 3,
                      communication: 3,
                      culture_fit: 3,
                      result: "pending" as const,
                      agreed_salary: null,
                      interviewer_notes: null,
                    };
                    setEditingCv({
                      ...editingCv,
                      interview_scorecard: {
                        ...sc,
                        result: e.target.value as "pending" | "pass" | "consider" | "fail",
                      },
                    });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-zinc-900"
                >
                  <option value="pending">Kết luận PV: Chưa phỏng vấn</option>
                  <option value="pass">Kết luận PV: Đạt phỏng vấn</option>
                  <option value="consider">Kết luận PV: Cân nhắc thêm</option>
                  <option value="fail">Kết luận PV: Không đạt phỏng vấn</option>
                </select>
                <input
                  value={editingCv.interview_scorecard?.agreed_salary ?? ""}
                  onChange={(e) => {
                    const sc = editingCv.interview_scorecard ?? {
                      technical: 3,
                      attitude: 3,
                      communication: 3,
                      culture_fit: 3,
                      result: "pending" as const,
                      agreed_salary: null,
                      interviewer_notes: null,
                    };
                    setEditingCv({
                      ...editingCv,
                      interview_scorecard: {
                        ...sc,
                        agreed_salary: e.target.value || null,
                      },
                    });
                  }}
                  placeholder="Mức lương chốt / đề xuất sau PV (nếu có)"
                  className="px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-zinc-900"
                />
              </div>
            </div>

            {/* Probation Tracking Fields */}
            <div className="p-3.5 rounded-xl bg-[#ECEBFF]/50 dark:bg-[#6C63FF]/10 border border-[#D8D6FF] dark:border-[#6C63FF]/30 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Ngày bắt đầu thử việc
                </label>
                <input
                  type="date"
                  value={editingCv.probation_start_date ?? ""}
                  onChange={(e) =>
                    setEditingCv({
                      ...editingCv,
                      probation_start_date: e.target.value || null,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Thời gian thử việc (ngày)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingCv.probation_days ?? ""}
                  onChange={(e) =>
                    setEditingCv({
                      ...editingCv,
                      probation_days: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="VD: 30 hoặc 60"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Kết quả thử việc
                </label>
                <select
                  value={editingCv.probation_status ?? "none"}
                  onChange={(e) =>
                    setEditingCv({
                      ...editingCv,
                      probation_status: e.target.value as
                        | "none"
                        | "in_probation"
                        | "passed"
                        | "failed",
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="none">Chưa vào thử việc</option>
                  <option value="in_probation">Đang trong thời gian thử việc</option>
                  <option value="passed">Đã đạt thử việc (Chính thức)</option>
                  <option value="failed">Không đạt thử việc</option>
                </select>
              </div>
            </div>

            {/* CTV Commission & Warranty Tracking */}
            <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-emerald-800 dark:text-emerald-300">
                  Đối soát Hoa hồng & Bảo hành CTV (tự tổng hợp sang Báo cáo)
                </span>
                {editingCv.submitted_to_partner_at && (
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Đã gửi đối tác:{" "}
                    {new Date(editingCv.submitted_to_partner_at).toLocaleDateString("vi-VN")}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                    Hoa hồng dự kiến (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={editingCv.commission_amount ?? ""}
                    onChange={(e) =>
                      setEditingCv({
                        ...editingCv,
                        commission_amount: e.target.value
                          ? Number(e.target.value)
                          : null,
                      })
                    }
                    placeholder="VD: 1500000"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                    Trạng thái đối soát
                  </label>
                  <select
                    value={editingCv.commission_status ?? "none"}
                    onChange={(e) =>
                      setEditingCv({
                        ...editingCv,
                        commission_status: e.target.value as CommissionStatus,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    <option value="none">Chưa phát sinh</option>
                    <option value="submitted">Đã gửi đối tác</option>
                    <option value="warranty">Đang bảo hành / Đếm công</option>
                    <option value="eligible">Đủ điều kiện thanh toán</option>
                    <option value="paid">Đã nhận tiền HH</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                    Ngày hết bảo hành / đủ công
                  </label>
                  <input
                    type="date"
                    value={editingCv.warranty_end_date ?? ""}
                    onChange={(e) =>
                      setEditingCv({
                        ...editingCv,
                        warranty_end_date: e.target.value || null,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                    Ngày đã nhận tiền
                  </label>
                  <input
                    type="date"
                    value={editingCv.commission_paid_at ?? ""}
                    onChange={(e) =>
                      setEditingCv({
                        ...editingCv,
                        commission_paid_at: e.target.value || null,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  />
                </div>
              </div>
            </div>

            {/* Duplicate Conflict Warning across all CTV partners */}
            {editingDuplicates.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs space-y-1">
                <div className="font-bold text-rose-700 dark:text-rose-300">
                  ⚠ Cảnh báo trùng SĐT / Email (Chống gửi đúp mất hoa hồng):
                </div>
                {editingDuplicates.slice(0, 3).map((d) => {
                  const dWs = workspaces.find((w) => w.id === d.workspace_id)?.name;
                  const dJd = jds.find((j) => j.id === d.jd_id)?.title;
                  return (
                    <div key={d.id} className="text-[11px] text-rose-800 dark:text-rose-200">
                      • Đã có trong <strong>{dWs || "Đối tác"}</strong> — {dJd || "JD"} ({STAGE_LABEL[d.stage]}
                      {d.submitted_to_partner_at
                        ? `, gửi đối tác ${new Date(d.submitted_to_partner_at).toLocaleDateString("vi-VN")}`
                        : ""}
                      )
                    </div>
                  );
                })}
              </div>
            )}

            {/* 1-Click Cross-Submit to another JD */}
            <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200/80 dark:border-sky-900/60 space-y-2 text-xs">
              <div className="font-semibold text-sky-900 dark:text-sky-200">
                Đẩy ứng viên này sang JD khác (1-click, không cần nhập lại)
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={crossJdId}
                  onChange={(e) => setCrossJdId(e.target.value)}
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="">-- Chọn JD muốn đẩy ứng viên sang --</option>
                  {jds
                    .filter((j) => !j.deleted_at && j.status !== "closed" && j.id !== editingCv.jd_id)
                    .map((j) => {
                      const wsName = workspaces.find((w) => w.id === j.workspace_id)?.name;
                      return (
                        <option key={j.id} value={j.id}>
                          {wsName ? `[${wsName}] ` : ""}{j.title}
                        </option>
                      );
                    })}
                </select>
                <button
                  type="button"
                  disabled={!crossJdId}
                  onClick={handleCrossSubmitToJd}
                  className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Đẩy sang JD này
                </button>
              </div>
            </div>

            {/* Candidate Activity Timeline */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 space-y-2.5 text-xs">
              <div className="font-semibold text-slate-800 dark:text-zinc-200">
                Nhật ký chăm sóc ứng viên (Timeline)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Đã gọi sơ vấn",
                  "Đã gửi JD qua Zalo",
                  "Đã gửi CV cho đối tác",
                  "Đã hẹn phỏng vấn",
                  "Đã nhắc lịch đi PV",
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleAppendTimeline(chip)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#6C63FF] hover:text-[#5B5CE6] cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={timelineInput}
                  onChange={(e) => setTimelineInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAppendTimeline(timelineInput);
                    }
                  }}
                  placeholder="Ghi thêm nhật ký tương tác (nhấn Enter để lưu)..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
                <button
                  type="button"
                  disabled={!timelineInput.trim()}
                  onClick={() => handleAppendTimeline(timelineInput)}
                  className="px-3 py-1.5 rounded-lg bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Ghi log
                </button>
              </div>
              {(editingCv.activity_log ?? []).length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto pt-1">
                  {(editingCv.activity_log ?? []).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 text-[11px] bg-white dark:bg-zinc-950 px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-zinc-800"
                    >
                      <span className="text-slate-700 dark:text-zinc-200">{item.text}</span>
                      <span className="text-slate-400 shrink-0">
                        {new Date(item.at).toLocaleString("vi-VN", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Ghi chú cá nhân</label>
              <textarea
                rows={2}
                value={editingCv.recruiter_notes ?? ""}
                onChange={(e) =>
                  setEditingCv({ ...editingCv, recruiter_notes: e.target.value || null })
                }
                placeholder="Ghi chú sau khi gọi điện / phỏng vấn..."
                className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#5B5CE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingCv.is_talent_pool)}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, is_talent_pool: e.target.checked })
                  }
                />
                Lưu vào Talent Pool (Hồ sơ tiềm năng cho đợt tuyển sau)
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCv(null)}
                  className="px-4 py-2 text-xs font-medium rounded-full border border-slate-200 dark:border-zinc-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateCv(editingCv.id, editingCv);
                    setEditingCv(null);
                  }}
                  className="px-4 py-2 text-xs font-medium rounded-full bg-[#111111] dark:bg-[#6C63FF] hover:opacity-90 text-white cursor-pointer"
                >
                  Lưu thay đổi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showQuickAdd && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111113] rounded-2xl border border-slate-200 dark:border-zinc-800 w-full max-w-lg p-5 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  Nhập nhanh Ứng viên (LĐPT / Không cần file CV)
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Dành cho ứng viên nhắn tin qua Zalo/FB — lưu xong có thể gửi ngay theo mẫu bên CTV.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickAdd(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Vị trí ứng tuyển (JD) *
                </label>
                <select
                  value={qaJdId}
                  onChange={(e) => setQaJdId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  {activeJds.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Họ và tên ứng viên *
                </label>
                <input
                  value={qaName}
                  onChange={(e) => setQaName(e.target.value)}
                  placeholder="VD: Nguyễn Văn A"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Số điện thoại (tự check trùng)
                </label>
                <input
                  value={qaPhone}
                  onChange={(e) => setQaPhone(e.target.value)}
                  placeholder="VD: 0912345678"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                {quickAddDuplicates.length > 0 && (
                  <div className="mt-1.5 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                    ⚠ Trùng SĐT với {quickAddDuplicates.length} hồ sơ đã lưu (
                    {workspaces.find((w) => w.id === quickAddDuplicates[0].workspace_id)?.name || "CTV"} —{" "}
                    {jds.find((j) => j.id === quickAddDuplicates[0].jd_id)?.title || "JD"}). Kiểm tra kỹ tránh gửi trùng mất hoa hồng!
                  </div>
                )}
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Năm sinh
                </label>
                <input
                  type="number"
                  value={qaBirthYear}
                  onChange={(e) => setQaBirthYear(e.target.value)}
                  placeholder="VD: 1998"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Nơi ở hiện tại
                </label>
                <input
                  value={qaLocation}
                  onChange={(e) => setQaLocation(e.target.value)}
                  placeholder="VD: Nhà Bè, TP.HCM"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Nguồn ứng viên
                </label>
                <input
                  value={qaSource}
                  onChange={(e) => setQaSource(e.target.value)}
                  placeholder="VD: Facebook Group / Zalo"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Mức lương mong muốn (nếu có)
                </label>
                <input
                  value={qaSalary}
                  onChange={(e) => setQaSalary(e.target.value)}
                  placeholder="VD: 10 - 12 triệu"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-600 dark:text-zinc-300 font-medium mb-1">
                  Ngày giờ hẹn phỏng vấn / Ghi chú
                </label>
                <textarea
                  rows={2}
                  value={qaNotes}
                  onChange={(e) => setQaNotes(e.target.value)}
                  placeholder="VD: Hẹn PV 8h00 sáng thứ 2 (đã nhắc mang CCCD/VNeID cấp 2)..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowQuickAdd(false)}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-zinc-700 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!qaName.trim()}
                onClick={() => handleQuickAddCandidate(false)}
                className="px-4 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                Lưu ứng viên
              </button>
              <button
                type="button"
                disabled={!qaName.trim()}
                onClick={() => handleQuickAddCandidate(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Lưu & Gửi theo mẫu CTV
              </button>
            </div>
          </div>
        </div>
      )}

      {submittingCv && (
        <CvSubmitTemplateModal
          cv={submittingCv}
          jd={jdMap.get(submittingCv.jd_id) ?? null}
          workspace={
            workspaces.find(
              (w) =>
                w.id ===
                (submittingCv.workspace_id ||
                  jdMap.get(submittingCv.jd_id)?.workspace_id)
            ) ?? workspaces[0] ?? null
          }
          onMarkSubmitted={() => {
            const now = new Date().toISOString();
            const targetJdTitle =
              jds.find((j) => j.id === submittingCv.jd_id)?.title || "JD";
            const nextLog = [
              {
                id: `act-${Date.now().toString(36)}`,
                at: now,
                text: `Đã gửi hồ sơ cho đối tác (${targetJdTitle})`,
              },
              ...(submittingCv.activity_log ?? []),
            ];
            const patch = {
              submitted_to_partner_at: now,
              activity_log: nextLog,
              commission_status:
                !submittingCv.commission_status ||
                submittingCv.commission_status === "none"
                  ? ("submitted" as const)
                  : submittingCv.commission_status,
            };
            updateCv(submittingCv.id, patch);
            setSubmittingCv((prev) => (prev ? { ...prev, ...patch } : null));
            if (editingCv?.id === submittingCv.id) {
              setEditingCv((prev) => (prev ? { ...prev, ...patch } : null));
            }
          }}
          onClose={() => setSubmittingCv(null)}
        />
      )}
    </div>
  );
}
