"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Download,
  Printer,
  UserCheck,
} from "lucide-react";
import { buildCvsCsv } from "@/lib/csv-export";
import { useWorkspace } from "@/lib/store";

const COMMISSION_STATUS_META = {
  none: { label: "Chưa phát sinh", cls: "bg-slate-100 text-slate-600" },
  submitted: { label: "Đã gửi đối tác", cls: "bg-blue-100 text-blue-700" },
  warranty: { label: "Đang bảo hành", cls: "bg-amber-100 text-amber-700" },
  eligible: { label: "Chờ thanh toán", cls: "bg-[#ECEBFF] text-[#5B5CE6]" },
  paid: { label: "Đã nhận tiền", cls: "bg-[#DDF3C8] text-[#1D4B1E]" },
} as const;

function fmtVnd(amount: number): string {
  return `${amount.toLocaleString("vi-VN")}đ`;
}

export default function ReportsPage() {
  const {
    jds,
    cvs,
    folders,
    matchesActiveWorkspace,
    activeWorkspaceLabel,
    updateCv,
  } = useWorkspace();
  const currentYear = new Date().getFullYear();
  const [periodMode, setPeriodMode] = useState<"year" | "quarter" | "month" | "week">("year");
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedQuarter, setSelectedQuarter] = useState<number>(
    Math.floor(new Date().getMonth() / 3) + 1
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(
    new Date().getMonth() + 1
  );
  const [weekOffset, setWeekOffset] = useState<number>(0);

  const weekRange = useMemo(() => {
    const now = new Date();
    const day = now.getDay();
    const diff = (day === 0 ? -6 : 1) - day + weekOffset * 7;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    const fmt = (d: Date) =>
      `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { start, end, label: `${fmt(start)} – ${fmt(end)}/${end.getFullYear()}` };
  }, [weekOffset]);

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
    () => new Map(activeJds.map((j) => [j.id, j])),
    [activeJds]
  );

  // Filter CVs by Workspace + Period (Week / Month / Quarter / Year)
  const scopedCvs = useMemo(() => {
    return cvs.filter((c) => {
      if (c.deleted_at) return false;
      if (!matchesActiveWorkspace(c.workspace_id)) return false;
      const dt = new Date(c.created_at);
      if (Number.isNaN(dt.getTime())) return false;
      if (periodMode === "week") {
        return dt >= weekRange.start && dt <= weekRange.end;
      }
      if (dt.getFullYear() !== selectedYear) return false;
      if (periodMode === "quarter") {
        const q = Math.floor(dt.getMonth() / 3) + 1;
        return q === selectedQuarter;
      }
      if (periodMode === "month") {
        return dt.getMonth() + 1 === selectedMonth;
      }
      return true;
    });
  }, [
    cvs,
    periodMode,
    weekRange,
    selectedYear,
    selectedQuarter,
    selectedMonth,
    matchesActiveWorkspace,
  ]);

  // Comprehensive Recruitment Ratios
  const stats = useMemo(() => {
    const total = scopedCvs.length;
    const passCv = scopedCvs.filter((c) => c.verdict === "pass").length;
    const failCv = scopedCvs.filter((c) => c.verdict === "fail").length;

    const attendedInterview = scopedCvs.filter((c) =>
      ["interview", "offer", "offer_declined", "probation", "hired"].includes(
        c.stage
      )
    ).length;
    const noShowInterview = scopedCvs.filter((c) => c.stage === "no_show").length;
    const totalInvited = attendedInterview + noShowInterview;

    const offerSent = scopedCvs.filter((c) =>
      ["offer", "offer_declined", "probation", "hired"].includes(c.stage)
    ).length;
    const offerDeclined = scopedCvs.filter(
      (c) => c.stage === "offer_declined"
    ).length;
    const onboarded = scopedCvs.filter((c) =>
      ["probation", "hired"].includes(c.stage)
    ).length;

    const inProbation = scopedCvs.filter(
      (c) => c.probation_status === "in_probation" || c.stage === "probation"
    );
    const passedProbation = scopedCvs.filter(
      (c) => c.probation_status === "passed" || c.stage === "hired"
    );
    const failedProbation = scopedCvs.filter(
      (c) => c.probation_status === "failed"
    );
    const finishedProbation = passedProbation.length + failedProbation.length;

    const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

    return {
      total,
      passCv,
      failCv,
      passCvRate: pct(passCv, total),
      failCvRate: pct(failCv, total),
      attendedInterview,
      noShowInterview,
      attendedRate: pct(attendedInterview, totalInvited),
      noShowRate: pct(noShowInterview, totalInvited),
      offerSent,
      offerDeclined,
      onboarded,
      offerDeclinedRate: pct(offerDeclined, offerSent),
      onboardRate: pct(onboarded, offerSent),
      inProbation,
      passedProbation,
      failedProbation,
      probationPassRate: pct(passedProbation.length, finishedProbation),
    };
  }, [scopedCvs]);

  // Probation remaining days calculator (isolated by Workspace)
  const probationList = useMemo(() => {
    const allProbation = cvs.filter(
      (c) =>
        !c.deleted_at &&
        matchesActiveWorkspace(c.workspace_id) &&
        (c.stage === "probation" ||
          c.stage === "hired" ||
          (c.probation_status && c.probation_status !== "none"))
    );
    return allProbation.map((cv) => {
      const days = cv.probation_days ?? 60;
      let endDateStr = "Chưa nhập ngày bắt đầu";
      let daysRemaining: number | null = null;
      if (cv.probation_start_date) {
        const start = new Date(cv.probation_start_date);
        const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
        endDateStr = end.toLocaleDateString("vi-VN");
        daysRemaining = Math.ceil(
          (end.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        );
      }
      return { cv, days, endDateStr, daysRemaining };
    });
  }, [cvs, matchesActiveWorkspace]);

  // CTV Commission & Warranty Tracker (isolated by Workspace)
  const commissionTracker = useMemo(() => {
    const items = cvs.filter(
      (c) =>
        !c.deleted_at &&
        matchesActiveWorkspace(c.workspace_id) &&
        ((c.commission_amount && c.commission_amount > 0) ||
          (c.commission_status && c.commission_status !== "none") ||
          Boolean(c.submitted_to_partner_at))
    );
    let expectedTotal = 0;
    let eligibleTotal = 0;
    let paidTotal = 0;
    for (const c of items) {
      const amt = c.commission_amount ?? 0;
      if (c.commission_status === "paid") paidTotal += amt;
      else if (c.commission_status === "eligible") eligibleTotal += amt;
      else expectedTotal += amt;
    }
    return { items, expectedTotal, eligibleTotal, paidTotal };
  }, [cvs, matchesActiveWorkspace]);

  // Channel effectiveness
  const channelStats = useMemo(() => {
    const map = new Map<
      string,
      { total: number; pass: number; interview: number; scoreSum: number }
    >();
    for (const cv of scopedCvs) {
      const ch = cv.candidate_source?.trim() || "Chưa gắn nguồn";
      const cur = map.get(ch) ?? { total: 0, pass: 0, interview: 0, scoreSum: 0 };
      cur.total += 1;
      if (cv.verdict === "pass") cur.pass += 1;
      if (["interview", "offer", "probation", "hired"].includes(cv.stage))
        cur.interview += 1;
      cur.scoreSum += cv.match_score;
      map.set(ch, cur);
    }
    return Array.from(map.entries())
      .map(([channel, s]) => ({
        channel,
        ...s,
        passRate: s.total ? Math.round((s.pass / s.total) * 100) : 0,
        avgScore: s.total ? Math.round(s.scoreSum / s.total) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [scopedCvs]);

  const handleExportReport = () => {
    const csv = buildCvsCsv(scopedCvs, activeJds, activeFolders);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao_cao_tuyen_dung_${selectedYear}_T${selectedMonth || "All"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111111] dark:text-zinc-100 flex flex-wrap items-center gap-2">
            <span>Báo cáo & Thống kê Tuyển dụng</span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6]">
              {activeWorkspaceLabel}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Theo dõi tỷ lệ Đạt/Fail CV, Đi PV/Không đi PV, Gửi Offer/Từ chối/Nhận việc & Tiến độ Thử việc theo từng tháng.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3.5 py-2 rounded-full text-xs font-semibold bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-700"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>Năm {y}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> In / PDF
          </button>
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#6C63FF] hover:bg-[#5B5CE6] text-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Xuất Excel
          </button>
        </div>
      </div>

      {/* Period Selector: Week / Month / Quarter / Year */}
      <div className="p-3 rounded-2xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "week", label: "Theo Tuần" },
              { id: "month", label: "Theo Tháng" },
              { id: "quarter", label: "Theo Quý" },
              { id: "year", label: `Cả năm ${selectedYear}` },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setPeriodMode(mode.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                periodMode === mode.id
                  ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              {mode.label}
            </button>
          ))}

          {periodMode === "week" && (
            <div className="inline-flex items-center gap-1.5 ml-2">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="p-1.5 rounded-full border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6] text-xs font-semibold">
                {weekOffset === 0 ? "Tuần này" : `Tuần ${weekOffset > 0 ? `+${weekOffset}` : weekOffset}`} · {weekRange.label}
              </span>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="p-1.5 rounded-full border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {periodMode === "quarter" && (
            <div className="flex flex-wrap gap-1.5 ml-2">
              {[1, 2, 3, 4].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setSelectedQuarter(q)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    selectedQuarter === q
                      ? "bg-[#6C63FF] text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  Quý {q} (T{q * 3 - 2}–T{q * 3})
                </button>
              ))}
            </div>
          )}
        </div>

        {periodMode === "month" && (
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-zinc-800">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMonth(m)}
                className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                  selectedMonth === m
                    ? "bg-[#6C63FF] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                Tháng {m}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Conversion Funnel */}
      <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-2.5">
        <div className="text-sm font-bold text-[#111111] dark:text-zinc-100">
          Phễu chuyển đổi tuyển dụng
        </div>
        {[
          { label: "Tổng CV", count: stats.total, base: stats.total, color: "bg-[#3B2F7F]" },
          { label: "Đạt sơ loại", count: stats.passCv, base: stats.total, color: "bg-[#5B5CE6]" },
          { label: "Đi phỏng vấn", count: stats.attendedInterview, base: stats.passCv || stats.total, color: "bg-sky-600" },
          { label: "Gửi Offer", count: stats.offerSent, base: stats.attendedInterview || stats.total, color: "bg-amber-600" },
          { label: "Nhận việc (OB)", count: stats.onboarded, base: stats.offerSent || stats.total, color: "bg-emerald-600" },
        ].map((step) => {
          const w =
            stats.total > 0
              ? Math.max(step.count > 0 ? 8 : 2, Math.round((step.count / stats.total) * 100))
              : 2;
          const rate = step.base > 0 ? ((step.count / step.base) * 100).toFixed(1) : "0.0";
          return (
            <div key={step.label} className="grid grid-cols-[115px_1fr_95px] items-center gap-3 text-xs">
              <span className="font-semibold text-slate-600 dark:text-zinc-300">{step.label}</span>
              <div className="h-6 rounded-lg bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-lg ${step.color} text-white font-bold flex items-center px-2`}
                  style={{ width: `${w}%` }}
                >
                  {step.count > 0 ? step.count : ""}
                </div>
              </div>
              <div className="text-right font-bold tabular-nums">
                {step.count} <span className="text-slate-400 font-normal">({rate}%)</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4 Core Ratio Groups */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-2">
          <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#ECEBFF] text-[#5B5CE6]">
            Sàng lọc CV ({stats.total} CV)
          </span>
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-2xl font-bold text-emerald-600">{stats.passCvRate}%</div>
              <div className="text-[11px] text-slate-500">Đạt ({stats.passCv})</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-rose-600">{stats.failCvRate}%</div>
              <div className="text-[11px] text-slate-500">Fail ({stats.failCv})</div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-2">
          <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EEDDFB] text-[#3B1D5E]">
            Tham gia Phỏng vấn
          </span>
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
                {stats.attendedRate}%
              </div>
              <div className="text-[11px] text-slate-500">Đi PV ({stats.attendedInterview})</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-amber-600">{stats.noShowRate}%</div>
              <div className="text-[11px] text-slate-500">Không đi PV ({stats.noShowInterview})</div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-2">
          <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FCE2DC] text-[#6B2618]">
            Offer & Nhận việc ({stats.offerSent} gửi)
          </span>
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-2xl font-bold text-emerald-600">{stats.onboardRate}%</div>
              <div className="text-[11px] text-slate-500">Nhận việc ({stats.onboarded})</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-rose-600">{stats.offerDeclinedRate}%</div>
              <div className="text-[11px] text-slate-500">Từ chối ({stats.offerDeclined})</div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-2">
          <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#DDF3C8] text-[#1D4B1E]">
            Kết quả Thử việc
          </span>
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {stats.probationPassRate}%
              </div>
              <div className="text-[11px] text-slate-500">
                Đạt ({stats.passedProbation.length}) / Chưa đạt ({stats.failedProbation.length})
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-[#5B5CE6]">
                {stats.inProbation.length}
              </div>
              <div className="text-[11px] text-slate-500">Đang thử việc</div>
            </div>
          </div>
        </div>
      </div>

      {/* Probation Tracker Table (Ai đang thử việc, còn bao lâu, ai đã đạt) */}
      <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
            <Clock className="w-4 h-4 text-[#6C63FF]" />
            Theo dõi Nhân sự Thử việc (Ai còn bao lâu • Ai đã đạt)
          </div>
          <span className="text-xs text-slate-500">
            Tổng {probationList.length} nhân sự nhận việc / thử việc
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500">
                <th className="py-2.5 font-medium">Ứng viên</th>
                <th className="py-2.5 font-medium">Vị trí tuyển dụng</th>
                <th className="py-2.5 font-medium">Ngày bắt đầu</th>
                <th className="py-2.5 font-medium">Thời hạn</th>
                <th className="py-2.5 font-medium">Ngày hết thử việc</th>
                <th className="py-2.5 font-medium">Thời gian còn lại</th>
                <th className="py-2.5 font-medium text-right">Trạng thái thử việc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {probationList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Chưa có nhân sự nào ở giai đoạn Thử việc / Nhận việc. (Cập nhật trạng thái trong Kho CV để theo dõi tại đây).
                  </td>
                </tr>
              ) : (
                probationList.map(({ cv, days, endDateStr, daysRemaining }) => {
                  const isPassed =
                    cv.probation_status === "passed" || cv.stage === "hired";
                  const isFailed = cv.probation_status === "failed";
                  return (
                    <tr key={cv.id}>
                      <td className="py-3 font-semibold text-[#111111] dark:text-zinc-100">
                        {cv.candidate_name || cv.cv_file_name}
                      </td>
                      <td className="py-3 text-slate-600 dark:text-zinc-300">
                        {jdMap.get(cv.jd_id)?.title || "JD"}
                      </td>
                      <td className="py-3 text-slate-500">
                        {cv.probation_start_date
                          ? new Date(cv.probation_start_date).toLocaleDateString("vi-VN")
                          : "—"}
                      </td>
                      <td className="py-3 text-slate-500">{days} ngày</td>
                      <td className="py-3 text-slate-500">{endDateStr}</td>
                      <td className="py-3 font-semibold">
                        {isPassed ? (
                          <span className="text-emerald-600 inline-flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5" /> Đã hoàn thành
                          </span>
                        ) : isFailed ? (
                          <span className="text-rose-600">Dừng thử việc</span>
                        ) : daysRemaining === null ? (
                          <span className="text-slate-400">Chưa nhập ngày</span>
                        ) : daysRemaining > 0 ? (
                          <span className="text-[#5B5CE6]">
                            Còn {daysRemaining} ngày
                          </span>
                        ) : (
                          <span className="text-amber-600">
                            Đến hạn đánh giá ({Math.abs(daysRemaining)} ngày trước)
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold ${
                            isPassed
                              ? "bg-[#DDF3C8] text-[#1D4B1E]"
                              : isFailed
                              ? "bg-rose-100 text-rose-700"
                              : "bg-[#ECEBFF] text-[#5B5CE6]"
                          }`}
                        >
                          {isPassed
                            ? "Đã đạt thử việc"
                            : isFailed
                            ? "Không đạt thử việc"
                            : "Đang thử việc"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* CTV Commission & Warranty Tracker */}
      <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
            <Coins className="w-4 h-4 text-emerald-600" />
            Đối soát Hoa hồng & Bảo hành CTV ({activeWorkspaceLabel})
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold">
              Dự kiến / Bảo hành: {fmtVnd(commissionTracker.expectedTotal)}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6] font-semibold">
              Chờ thanh toán: {fmtVnd(commissionTracker.eligibleTotal)}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#DDF3C8] text-[#1D4B1E] font-semibold">
              Đã nhận: {fmtVnd(commissionTracker.paidTotal)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500">
                <th className="py-2.5 font-medium">Ứng viên</th>
                <th className="py-2.5 font-medium">Vị trí</th>
                <th className="py-2.5 font-medium">Hết bảo hành / Đủ công</th>
                <th className="py-2.5 font-medium text-right">Hoa hồng</th>
                <th className="py-2.5 font-medium text-right">Trạng thái</th>
                <th className="py-2.5 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {commissionTracker.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có hồ sơ ghi nhận Hoa hồng CTV. Mở chi tiết 1 CV hoặc bấm &quot;Đánh dấu đã gửi cho đối tác&quot; để bắt đầu đối soát!
                  </td>
                </tr>
              ) : (
                commissionTracker.items.map((cv) => {
                  const status = cv.commission_status ?? "none";
                  const meta = COMMISSION_STATUS_META[status];
                  return (
                    <tr key={cv.id}>
                      <td className="py-3 font-semibold text-[#111111] dark:text-zinc-100">
                        {cv.candidate_name || cv.cv_file_name}
                      </td>
                      <td className="py-3 text-slate-600 dark:text-zinc-300">
                        {jdMap.get(cv.jd_id)?.title || "—"}
                      </td>
                      <td className="py-3 text-slate-500">
                        {cv.warranty_end_date
                          ? new Date(cv.warranty_end_date).toLocaleDateString("vi-VN")
                          : "—"}
                      </td>
                      <td className="py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                        {cv.commission_amount ? fmtVnd(cv.commission_amount) : "—"}
                      </td>
                      <td className="py-3 text-right">
                        <span className={`px-2.5 py-0.5 rounded-full font-semibold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {status !== "paid" ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateCv(cv.id, {
                                commission_status: "paid",
                                commission_paid_at: new Date().toISOString().slice(0, 10),
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Đã nhận tiền
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {cv.commission_paid_at
                              ? new Date(cv.commission_paid_at).toLocaleDateString("vi-VN")
                              : "Hoàn tất"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Channel Effectiveness */}
      <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
          <BarChart3 className="w-4 h-4 text-[#6C63FF]" />
          Hiệu suất Kênh tuyển dụng ({selectedMonth ? `Tháng ${selectedMonth}/${selectedYear}` : `Năm ${selectedYear}`})
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500">
                <th className="py-2.5 font-medium">Kênh / Nguồn</th>
                <th className="py-2.5 font-medium text-right">Tổng CV</th>
                <th className="py-2.5 font-medium text-right">CV Đạt</th>
                <th className="py-2.5 font-medium text-right">Tỷ lệ Đạt</th>
                <th className="py-2.5 font-medium text-right">Điểm TB</th>
                <th className="py-2.5 font-medium text-right">Đi PV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {channelStats.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có dữ liệu CV trong khoảng thời gian đã chọn.
                  </td>
                </tr>
              ) : (
                channelStats.map((row) => (
                  <tr key={row.channel}>
                    <td className="py-3 font-semibold text-[#111111] dark:text-zinc-100">
                      {row.channel}
                    </td>
                    <td className="py-3 text-right">{row.total}</td>
                    <td className="py-3 text-right font-semibold text-emerald-600">
                      {row.pass}
                    </td>
                    <td className="py-3 text-right">
                      <span className="px-2 py-0.5 rounded-full bg-[#ECEBFF] text-[#5B5CE6] font-semibold">
                        {row.passRate}%
                      </span>
                    </td>
                    <td className="py-3 text-right">{row.avgScore}%</td>
                    <td className="py-3 text-right">{row.interview}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
