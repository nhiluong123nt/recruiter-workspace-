"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Folder,
  FolderPlus,
  Pencil,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import { buildCvsCsv } from "@/lib/csv-export";
import { useWorkspace } from "@/lib/store";
import type { CvEvaluation, CvStage, CvVerdict } from "@/lib/types";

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
  interview: "Phỏng vấn",
  offer: "Offer",
  hired: "Nhận việc",
  rejected: "Loại",
};

export default function CvsPage() {
  const {
    jds,
    folders,
    cvs,
    addFolder,
    softDeleteFolder,
    addCv,
    updateCv,
    softDeleteCv,
  } = useWorkspace();

  const activeJds = useMemo(() => jds.filter((j) => !j.deleted_at), [jds]);
  const activeFolders = useMemo(
    () => folders.filter((f) => !f.deleted_at),
    [folders]
  );
  const activeCvs = useMemo(() => cvs.filter((c) => !c.deleted_at), [cvs]);

  // Filters
  const [selectedFolderId, setSelectedFolderId] = useState<string>("all");
  const [verdictFilter, setVerdictFilter] = useState<string>("all");
  const [minScore, setMinScore] = useState<number>(0);
  const [dateFrom, setDateFrom] = useState<string>("");

  // New folder modal inline
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);

  // Upload & Evaluate CV
  const [uploadJdId, setUploadJdId] = useState<string>(activeJds[0]?.id ?? "");
  const [uploadFolderId, setUploadFolderId] = useState<string>("");
  const [uploadSource, setUploadSource] = useState<string>("");
  const [evaluating, setEvaluating] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  // Edit / Inspect CV modal
  const [editingCv, setEditingCv] = useState<CvEvaluation | null>(null);

  const jdMap = useMemo(
    () => new Map(activeJds.map((j) => [j.id, j.title])),
    [activeJds]
  );
  const folderMap = useMemo(
    () => new Map(activeFolders.map((f) => [f.id, f.name])),
    [activeFolders]
  );

  const filteredCvs = useMemo(() => {
    return activeCvs.filter((cv) => {
      if (selectedFolderId !== "all") {
        if (selectedFolderId === "unassigned" && cv.folder_id !== null) return false;
        if (selectedFolderId !== "unassigned" && cv.folder_id !== selectedFolderId)
          return false;
      }
      if (verdictFilter !== "all" && cv.verdict !== verdictFilter) return false;
      if (cv.match_score < minScore) return false;
      if (dateFrom) {
        const cvDate = cv.created_at.slice(0, 10);
        if (cvDate < dateFrom) return false;
      }
      return true;
    });
  }, [activeCvs, selectedFolderId, verdictFilter, minScore, dateFrom]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetJd = activeJds.find((j) => j.id === uploadJdId) ?? activeJds[0];
    if (!targetJd) {
      setUploadMsg("Bạn cần tạo ít nhất 1 JD trong Kho JD trước khi chấm CV.");
      return;
    }

    setEvaluating(true);
    setUploadMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("jd", JSON.stringify(targetJd));

      const res = await fetch("/api/ai/evaluate-cv", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi chấm CV");

      const d = json.data;
      const created = addCv({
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
        stage: "new",
        recruiter_notes: null,
      });
      setEditingCv(created);
      setUploadMsg(
        `Đã chấm xong "${file.name}" (${created.match_score}%). Các mục CV không ghi được để trống để bạn nhập tay.`
      );
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : "Lỗi upload CV");
    } finally {
      setEvaluating(false);
      e.target.value = "";
    }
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
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
            Kho CV & Thư mục Đánh giá
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Phân loại theo thư mục riêng, Đạt / Không đạt, % điểm & thời gian. Các mục CV không ghi được để trống để nhập tay.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-sm font-medium cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#2563EB]" />
          Xuất Excel / CSV ({filteredCvs.length})
        </button>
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
                JD: {j.title}
              </option>
            ))}
          </select>
          <select
            value={uploadFolderId}
            onChange={(e) => setUploadFolderId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            <option value="">Lưu vào thư mục: (Chưa xếp)</option>
            {activeFolders.map((f) => (
              <option key={f.id} value={f.id}>
                Thư mục: {f.name}
              </option>
            ))}
          </select>
          <input
            value={uploadSource}
            onChange={(e) => setUploadSource(e.target.value)}
            placeholder="Nguồn ứng viên (VD: Threads, FB, LinkedIn...)"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          />
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-medium cursor-pointer">
            <UploadCloud className="w-4 h-4" />
            {evaluating ? "AI đang chấm..." : "Chọn file CV & Chấm"}
            <input
              type="file"
              accept=".pdf,.docx"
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
      </div>

      {/* Main grid: Folders sidebar + CV Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Folders Tree */}
        <div className="lg:col-span-3 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-4 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Thư mục lưu trữ
            </span>
            <button
              type="button"
              onClick={() => setShowNewFolder((v) => !v)}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-[#2563EB] cursor-pointer"
              title="Tạo thư mục mới"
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
            <button
              type="button"
              onClick={() => setSelectedFolderId("all")}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                selectedFolderId === "all"
                  ? "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400"
                  : "text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
              }`}
            >
              <span className="flex items-center gap-2">
                <Folder className="w-3.5 h-3.5" /> Tất cả CV
              </span>
              <span>{activeCvs.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedFolderId("unassigned")}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                selectedFolderId === "unassigned"
                  ? "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400"
                  : "text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
              }`}
            >
              <span className="flex items-center gap-2">
                <Folder className="w-3.5 h-3.5 text-slate-400" /> Chưa xếp thư mục
              </span>
              <span>{activeCvs.filter((c) => !c.folder_id).length}</span>
            </button>

            {activeFolders.map((f) => {
              const count = activeCvs.filter((c) => c.folder_id === f.id).length;
              return (
                <div
                  key={f.id}
                  className={`group flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium ${
                    selectedFolderId === f.id
                      ? "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400"
                      : "text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId(f.id)}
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
                      className="opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-700 cursor-pointer"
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

        {/* CV Filters + Table */}
        <div className="lg:col-span-9 space-y-3">
          <div className="p-3 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 flex flex-wrap gap-2.5 items-center">
            <select
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              <option value="all">Tất cả kết quả</option>
              <option value="pass">Đạt</option>
              <option value="review">Cần xem thêm</option>
              <option value="fail">Không đạt</option>
            </select>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-400">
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
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-400">
              <span>Từ ngày:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 text-slate-500 dark:text-zinc-400">
                  <th className="p-3 font-medium whitespace-nowrap">Thời gian</th>
                  <th className="p-3 font-medium whitespace-nowrap">Họ tên</th>
                  <th className="p-3 font-medium whitespace-nowrap">Năm sinh / Tuổi</th>
                  <th className="p-3 font-medium whitespace-nowrap">Kết quả & %</th>
                  <th className="p-3 font-medium whitespace-nowrap">Mức lương mong muốn</th>
                  <th className="p-3 font-medium whitespace-nowrap">Nguồn</th>
                  <th className="p-3 font-medium whitespace-nowrap">Địa điểm sống</th>
                  <th className="p-3 font-medium whitespace-nowrap">Vị trí / Thư mục</th>
                  <th className="p-3 font-medium whitespace-nowrap">Trạng thái</th>
                  <th className="p-3 font-medium text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {filteredCvs.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500">
                      Chưa có CV nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredCvs.map((cv) => (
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
                          {jdMap.get(cv.jd_id) || "JD"}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {cv.folder_id ? folderMap.get(cv.folder_id) : "Chưa xếp thư mục"}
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
                          className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-blue-50 text-[#2563EB] cursor-pointer"
                          title="Xem phân tích & Sửa thông tin"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Chi tiết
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
                  ))
                )}
              </tbody>
            </table>
          </div>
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
              <button
                type="button"
                onClick={() => setEditingCv(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Editable fields (null-safe manual entry) */}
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
                <label className="block text-slate-500 mb-1">Thư mục lưu trữ</label>
                <select
                  value={editingCv.folder_id ?? ""}
                  onChange={(e) =>
                    setEditingCv({ ...editingCv, folder_id: e.target.value || null })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="">(Chưa xếp thư mục)</option>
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
            </div>

            {/* AI Analysis Summary */}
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

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCv(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  updateCv(editingCv.id, editingCv);
                  setEditingCv(null);
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white cursor-pointer"
              >
                Lưu thay đổi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
