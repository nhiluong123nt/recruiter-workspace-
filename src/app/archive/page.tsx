"use client";

import React, { useMemo, useState } from "react";
import {
  Archive,
  Download,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { buildCvsCsv } from "@/lib/csv-export";
import { useWorkspace } from "@/lib/store";

export default function ArchivePage() {
  const {
    cvs,
    jds,
    folders,
    matchesActiveWorkspace,
    unarchiveCv,
    softDeleteCv,
  } = useWorkspace();
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [verdictFilter, setVerdictFilter] = useState<string>("all");
  const [jdFilter, setJdFilter] = useState<string>("all");

  React.useEffect(() => {
    setJdFilter("all");
  }, [matchesActiveWorkspace]);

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
  const jdMap = useMemo(
    () => new Map(jds.map((j) => [j.id, j])),
    [jds]
  );

  const archivedCvs = useMemo(
    () =>
      cvs.filter(
        (c) =>
          !c.deleted_at &&
          Boolean(c.archived_at) &&
          matchesActiveWorkspace(c.workspace_id)
      ),
    [cvs, matchesActiveWorkspace]
  );

  const availableYears = useMemo(() => {
    const years = new Set(
      archivedCvs.map((c) => String(new Date(c.created_at).getFullYear()))
    );
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [archivedCvs]);

  const filtered = useMemo(() => {
    return archivedCvs.filter((cv) => {
      if (
        yearFilter !== "all" &&
        String(new Date(cv.created_at).getFullYear()) !== yearFilter
      ) {
        return false;
      }
      if (verdictFilter !== "all" && cv.verdict !== verdictFilter) return false;
      if (jdFilter !== "all" && cv.jd_id !== jdFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const jdTitle = jdMap.get(cv.jd_id)?.title ?? "";
        const hay = `${cv.candidate_name ?? ""} ${cv.candidate_phone ?? ""} ${cv.candidate_email ?? ""} ${cv.living_location ?? ""} ${cv.experience_summary ?? ""} ${cv.summary} ${jdTitle} ${cv.recruiter_notes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [archivedCvs, yearFilter, verdictFilter, jdFilter, search, jdMap]);

  const handleExport = () => {
    const csv = buildCvsCsv(filtered, activeJds, activeFolders);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kho_luu_tru_cv_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
            Kho Lưu trữ CV Dài hạn
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Cất gọn CV Không đạt hoặc CV cũ để màn hình làm việc luôn thoáng — vài tháng hay vài năm sau vẫn tìm & khôi phục lại 1-click.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white text-xs font-medium cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Xuất Excel Kho Lưu trữ ({filtered.length})
        </button>
      </div>

      {/* Search & Multi-year Filter Bar */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Lục lại CV theo tên, SĐT, email, kỹ năng, vị trí cũ..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-full border border-slate-200 dark:border-zinc-700 bg-[#F7F8FA] dark:bg-zinc-900"
          />
        </div>
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
        >
          <option value="all">Mọi năm</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>Năm {y}</option>
          ))}
        </select>
        <select
          value={verdictFilter}
          onChange={(e) => setVerdictFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
        >
          <option value="all">Mọi kết quả</option>
          <option value="fail">Không đạt</option>
          <option value="review">Cần xem thêm</option>
          <option value="pass">Đạt</option>
        </select>
        <select
          value={jdFilter}
          onChange={(e) => setJdFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
        >
          <option value="all">Mọi vị trí cũ</option>
          {activeJds.map((j) => (
            <option key={j.id} value={j.id}>{j.title}</option>
          ))}
        </select>
      </div>

      {/* Archived CV List */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 space-y-2">
          <Archive className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-medium text-slate-500">
            Chưa có CV nào trong Kho Lưu trữ.
          </div>
          <p className="text-xs text-slate-400">
            Trong mục &ldquo;Ứng viên & CV&rdquo;, bấm nút Cất nhanh CV Không đạt hoặc biểu tượng Lưu trữ ở từng dòng để cất vào đây.
          </p>
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 bg-[#F7F8FA] dark:bg-zinc-900/60 text-slate-500">
                <th className="p-3.5 font-medium">Ngày nộp / Lưu trữ</th>
                <th className="p-3.5 font-medium">Ứng viên</th>
                <th className="p-3.5 font-medium">Vị trí từng ứng tuyển</th>
                <th className="p-3.5 font-medium">Điểm & Kết quả</th>
                <th className="p-3.5 font-medium">Lý do lưu trữ & Tóm tắt</th>
                <th className="p-3.5 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {filtered.map((cv) => (
                <tr key={cv.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/50">
                  <td className="p-3.5 whitespace-nowrap text-slate-500">
                    <div>Nộp: {new Date(cv.created_at).toLocaleDateString("vi-VN")}</div>
                    <div className="text-[11px] text-slate-400">
                      Cất: {cv.archived_at ? new Date(cv.archived_at).toLocaleDateString("vi-VN") : "—"}
                    </div>
                  </td>
                  <td className="p-3.5 whitespace-nowrap">
                    <div className="font-semibold text-[#111111] dark:text-zinc-100">
                      {cv.candidate_name || "(Trống)"}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {cv.candidate_phone || cv.candidate_email || cv.cv_file_name}
                    </div>
                  </td>
                  <td className="p-3.5 max-w-[180px]">
                    <div className="font-medium truncate">
                      {jdMap.get(cv.jd_id)?.title || "JD cũ"}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {cv.experience_summary || "—"} • {cv.living_location || "—"}
                    </div>
                  </td>
                  <td className="p-3.5 whitespace-nowrap">
                    <span className="font-bold text-[#5B5CE6] mr-1.5">
                      {cv.match_score}%
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        cv.verdict === "pass"
                          ? "bg-emerald-100 text-emerald-700"
                          : cv.verdict === "fail"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {cv.verdict === "pass"
                        ? "Đạt"
                        : cv.verdict === "fail"
                        ? "Không đạt"
                        : "Xem thêm"}
                    </span>
                  </td>
                  <td className="p-3.5 max-w-[260px]">
                    <div className="text-[11px] font-medium text-[#5B5CE6]">
                      {cv.archive_reason || "Lưu trữ dài hạn"}
                    </div>
                    <div className="text-[11px] text-slate-500 line-clamp-2">
                      {cv.summary}
                    </div>
                  </td>
                  <td className="p-3.5 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => unarchiveCv(cv.id)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6] hover:bg-[#6C63FF] hover:text-white font-semibold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Đưa lại Kho CV
                    </button>
                    <button
                      type="button"
                      onClick={() => softDeleteCv(cv.id)}
                      className="inline-flex items-center p-1.5 rounded-full hover:bg-rose-50 text-rose-500 ml-1 cursor-pointer"
                      title="Xóa vào Thùng rác"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
