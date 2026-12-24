"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, Download, TrendingUp } from "lucide-react";
import { buildCvsCsv } from "@/lib/csv-export";
import { useWorkspace } from "@/lib/store";

type PeriodFilter = "week" | "month" | "quarter" | "all";

export default function ReportsPage() {
  const { jds, cvs, folders } = useWorkspace();
  const [period, setPeriod] = useState<PeriodFilter>("all");

  const activeJds = useMemo(() => jds.filter((j) => !j.deleted_at), [jds]);
  const activeFolders = useMemo(
    () => folders.filter((f) => !f.deleted_at),
    [folders]
  );

  const scopedCvs = useMemo(() => {
    const now = Date.now();
    const daysMap: Record<Exclude<PeriodFilter, "all">, number> = {
      week: 7,
      month: 30,
      quarter: 90,
    };
    return cvs.filter((c) => {
      if (c.deleted_at) return false;
      if (period === "all") return true;
      const diffDays = (now - new Date(c.created_at).getTime()) / (1000 * 60 * 60 * 24);
      return diffDays <= daysMap[period];
    });
  }, [cvs, period]);

  // Funnel stages (inspired by Lark HRM-ATS)
  const funnel = useMemo(() => {
    const total = scopedCvs.length;
    const pass = scopedCvs.filter((c) => c.verdict === "pass").length;
    const interview = scopedCvs.filter((c) =>
      ["interview", "offer", "hired"].includes(c.stage)
    ).length;
    const offer = scopedCvs.filter((c) =>
      ["offer", "hired"].includes(c.stage)
    ).length;
    const hired = scopedCvs.filter((c) => c.stage === "hired").length;
    const talentPool = scopedCvs.filter((c) => c.is_talent_pool).length;
    return { total, pass, interview, offer, hired, talentPool };
  }, [scopedCvs]);

  // Channel effectiveness table (Threads / Facebook / LinkedIn / Other)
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
      if (["interview", "offer", "hired"].includes(cv.stage)) cur.interview += 1;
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

  // Progress per JD
  const jdProgress = useMemo(() => {
    return activeJds.map((jd) => {
      const list = scopedCvs.filter((c) => c.jd_id === jd.id);
      const pass = list.filter((c) => c.verdict === "pass").length;
      const hired = list.filter((c) => c.stage === "hired").length;
      return {
        jd,
        totalCv: list.length,
        passCv: pass,
        hired,
        target: jd.headcount ?? 1,
      };
    });
  }, [activeJds, scopedCvs]);

  const handleExportReport = () => {
    const csv = buildCvsCsv(scopedCvs, activeJds, activeFolders);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao_cao_tuyen_dung_${period}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const passRateAll = funnel.total
    ? Math.round((funnel.pass / funnel.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
            Báo cáo & Hiệu suất Tuyển dụng
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Phễu chuyển đổi CV, so sánh hiệu suất các kênh (Threads / Facebook / LinkedIn) và tiến độ từng vị trí.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 bg-white dark:bg-[#111113] p-1 rounded-full border border-slate-200 dark:border-zinc-800">
            {[
              { key: "week", label: "7 ngày" },
              { key: "month", label: "30 ngày" },
              { key: "quarter", label: "Quý" },
              { key: "all", label: "Toàn bộ" },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key as PeriodFilter)}
                className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                  period === p.key
                    ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                    : "text-slate-600 dark:text-zinc-400"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#6C63FF] hover:bg-[#5B5CE6] text-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Xuất báo cáo Excel
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Tổng CV tiếp nhận", val: funnel.total, sub: "Trong kỳ đã chọn", tone: "bg-[#ECEBFF] text-[#5B5CE6]" },
          { label: "Tỷ lệ CV Đạt", val: `${passRateAll}%`, sub: `${funnel.pass} CV đạt tiêu chí`, tone: "bg-[#DDF3C8] text-[#1D4B1E]" },
          { label: "Phỏng vấn & Offer", val: `${funnel.interview} / ${funnel.offer}`, sub: "Đang đi tiếp phễu", tone: "bg-[#FCE2DC] text-[#6B2618]" },
          { label: "Talent Pool", val: funnel.talentPool, sub: "Hồ sơ tiềm năng lưu kho", tone: "bg-[#EEDDFB] text-[#3B1D5E]" },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-2"
          >
            <span className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${k.tone}`}>
              {k.label}
            </span>
            <div className="text-3xl font-bold text-[#111111] dark:text-zinc-100">
              {k.val}
            </div>
            <div className="text-xs text-slate-400">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Funnel + Channel Effectiveness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
            <TrendingUp className="w-4 h-4 text-[#6C63FF]" />
            Phễu chuyển đổi (Recruitment Funnel)
          </div>

          <div className="space-y-3.5">
            {[
              { label: "1. Tổng CV nhận", count: funnel.total, cls: "stripe-lavender" },
              { label: "2. CV Đạt (Pass)", count: funnel.pass, cls: "stripe-mint" },
              { label: "3. Tham gia Phỏng vấn", count: funnel.interview, cls: "stripe-lavender" },
              { label: "4. Gửi Offer", count: funnel.offer, cls: "stripe-peach" },
              { label: "5. Nhận việc (Hired)", count: funnel.hired, cls: "stripe-mint" },
            ].map((step) => {
              const pct = funnel.total
                ? Math.round((step.count / funnel.total) * 100)
                : 0;
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-zinc-300">
                      {step.label}
                    </span>
                    <span className="font-bold text-[#111111] dark:text-zinc-100">
                      {step.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${step.cls}`}
                      style={{ width: `${Math.max(step.count > 0 ? 10 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
            <BarChart3 className="w-4 h-4 text-[#6C63FF]" />
            Hiệu suất Kênh tuyển dụng (Threads / FB / LinkedIn...)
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
                  <th className="py-2.5 font-medium text-right">Phỏng vấn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {channelStats.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      Chưa có dữ liệu CV trong kỳ này.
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

      {/* JD Progress vs Target */}
      <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
        <h2 className="font-bold text-base text-[#111111] dark:text-zinc-100">
          Tiến độ theo từng vị trí JD
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500">
                <th className="py-2.5 font-medium">Vị trí tuyển dụng</th>
                <th className="py-2.5 font-medium">Ngành</th>
                <th className="py-2.5 font-medium">Hạn tuyển</th>
                <th className="py-2.5 font-medium text-right">Tổng CV</th>
                <th className="py-2.5 font-medium text-right">CV Đạt</th>
                <th className="py-2.5 font-medium text-right">Đã tuyển / Mục tiêu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {jdProgress.map(({ jd, totalCv, passCv, hired, target }) => (
                <tr key={jd.id}>
                  <td className="py-3 font-semibold text-[#111111] dark:text-zinc-100">
                    {jd.title}
                  </td>
                  <td className="py-3 text-slate-500">{jd.industry || "—"}</td>
                  <td className="py-3 text-slate-500">
                    {jd.deadline
                      ? new Date(jd.deadline).toLocaleDateString("vi-VN")
                      : "Linh hoạt"}
                  </td>
                  <td className="py-3 text-right">{totalCv}</td>
                  <td className="py-3 text-right font-semibold text-emerald-600">
                    {passCv}
                  </td>
                  <td className="py-3 text-right font-bold">
                    {hired} / {target}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
