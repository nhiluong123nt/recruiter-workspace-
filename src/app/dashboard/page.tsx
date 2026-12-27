"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  FilePlus2,
  Mail,
  Phone,
  Plus,
  Video,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";
import type { EventTone } from "@/lib/types";

const TONE_STYLES: Record<EventTone, string> = {
  lilac: "bg-[#EEDDFB] text-[#3B1D5E] dark:bg-purple-950/60 dark:text-purple-200",
  peach: "bg-[#FCE2DC] text-[#6B2618] dark:bg-orange-950/60 dark:text-orange-200",
  mint: "bg-[#DDF3C8] text-[#1D4B1E] dark:bg-emerald-950/60 dark:text-emerald-200",
  periwinkle: "bg-[#E4E6FA] text-[#282B6B] dark:bg-indigo-950/60 dark:text-indigo-200",
};

export default function DashboardPage() {
  const { jds, cvs, events, matchesActiveWorkspace, activeWorkspaceLabel } =
    useWorkspace();
  const [applicantTab, setApplicantTab] = useState<
    "all" | "pass" | "interview" | "talent_pool"
  >("all");

  const activeJds = useMemo(
    () => jds.filter((j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)),
    [jds, matchesActiveWorkspace]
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
  const scopedEvents = useMemo(
    () => events.filter((e) => matchesActiveWorkspace(e.workspace_id)),
    [events, matchesActiveWorkspace]
  );
  const jdMap = useMemo(
    () => new Map(activeJds.map((j) => [j.id, j])),
    [activeJds]
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayEvents = useMemo(
    () =>
      scopedEvents
        .filter((e) => e.date === todayStr && e.status !== "cancelled")
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [scopedEvents, todayStr]
  );

  const displayEvents =
    todayEvents.length > 0 ? todayEvents : scopedEvents.slice(0, 3);

  const filteredApplicants = useMemo(() => {
    if (applicantTab === "pass")
      return activeCvs.filter((c) => c.verdict === "pass");
    if (applicantTab === "interview")
      return activeCvs.filter((c) => c.stage === "interview");
    if (applicantTab === "talent_pool")
      return activeCvs.filter((c) => c.is_talent_pool);
    return activeCvs;
  }, [activeCvs, applicantTab]);

  const passCount = activeCvs.filter((c) => c.verdict === "pass").length;
  const interviewCount = activeCvs.filter((c) => c.stage === "interview").length;
  const talentPoolCount = activeCvs.filter((c) => c.is_talent_pool).length;
  const totalCv = Math.max(activeCvs.length, 1);

  // Real 6-month CV activity data for SVG chart
  const monthlyTrend = useMemo(() => {
    const now = new Date();
    const buckets: { label: string; year: number; month: number; count: number }[] = [];
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      buckets.push({
        label: `T${d.getMonth() + 1}`,
        year: d.getFullYear(),
        month: d.getMonth(),
        count: 0,
      });
    }
    for (const cv of activeCvs) {
      const dt = new Date(cv.created_at);
      const found = buckets.find(
        (b) => b.year === dt.getFullYear() && b.month === dt.getMonth()
      );
      if (found) found.count += 1;
    }
    const maxCount = Math.max(...buckets.map((b) => b.count), 1);
    const points = buckets.map((b, i) => {
      const x = Math.round((i / 5) * 300) + 10;
      const y = Math.round(92 - (b.count / maxCount) * 68);
      return { ...b, x, y };
    });
    const linePath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
      .join(" ");
    const areaPath = `${linePath} L ${points[points.length - 1].x} 105 L ${points[0].x} 105 Z`;
    return { points, linePath, areaPath };
  }, [activeCvs]);

  // Smart Alerts (Nhắc việc thông minh)
  const smartAlerts = useMemo(() => {
    const alerts: { id: string; text: string; href: string; tone: "warn" | "urgent" }[] = [];
    const nowMs = Date.now();

    // 1. Nhân sự thử việc còn <= 7 ngày hoặc quá hạn đánh giá
    for (const cv of activeCvs) {
      if (
        (cv.stage === "probation" || cv.probation_status === "in_probation") &&
        cv.probation_start_date
      ) {
        const days = cv.probation_days ?? 60;
        const endMs =
          new Date(cv.probation_start_date).getTime() + days * 24 * 60 * 60 * 1000;
        const remain = Math.ceil((endMs - nowMs) / (1000 * 60 * 60 * 24));
        if (remain <= 7) {
          alerts.push({
            id: `prob-${cv.id}`,
            text:
              remain > 0
                ? `Thử việc: ${cv.candidate_name || cv.cv_file_name} còn ${remain} ngày đến hạn đánh giá chính thức.`
                : `Thử việc: ${cv.candidate_name || cv.cv_file_name} đã đến hạn đánh giá chính thức!`,
            href: "/reports",
            tone: remain <= 0 ? "urgent" : "warn",
          });
        }
      }

      // 2b. Hoa hồng & Bảo hành CTV sắp đến hạn đối soát (<= 3 ngày)
      if (
        cv.warranty_end_date &&
        cv.commission_status !== "paid"
      ) {
        const remain = Math.ceil(
          (new Date(cv.warranty_end_date).getTime() - nowMs) /
            (1000 * 60 * 60 * 24)
        );
        if (remain <= 3) {
          alerts.push({
            id: `comm-${cv.id}`,
            text:
              remain > 0
                ? `Bảo hành CTV: ${cv.candidate_name || cv.cv_file_name} còn ${remain} ngày đủ điều kiện nhận hoa hồng.`
                : `Đối soát CTV: ${cv.candidate_name || cv.cv_file_name} đã hết hạn bảo hành — kiểm tra nhận hoa hồng!`,
            href: "/reports",
            tone: remain <= 0 ? "urgent" : "warn",
          });
        }
      }

      // 2. Ứng viên gửi Offer > 3 ngày chưa phản hồi
      if (cv.stage === "offer") {
        const daysSince = Math.floor(
          (nowMs - new Date(cv.updated_at).getTime()) / (1000 * 60 * 60 * 24)
        );
        if (daysSince >= 3) {
          alerts.push({
            id: `offer-${cv.id}`,
            text: `Offer: ${cv.candidate_name || cv.cv_file_name} đã gửi Offer ${daysSince} ngày chưa phản hồi — cần follow-up.`,
            href: `/replies?cvId=${cv.id}`,
            tone: "warn",
          });
        }
      }
    }

    // 3. JD đang mở sắp đến hạn (<= 5 ngày) hoặc quá hạn
    for (const jd of activeJds) {
      if (jd.status !== "closed" && jd.deadline) {
        const remain = Math.ceil(
          (new Date(jd.deadline).getTime() - nowMs) / (1000 * 60 * 60 * 24)
        );
        if (remain <= 5) {
          alerts.push({
            id: `jd-${jd.id}`,
            text:
              remain >= 0
                ? `JD "${jd.title}" còn ${remain} ngày đến hạn tuyển.`
                : `JD "${jd.title}" đã quá hạn tuyển ${Math.abs(remain)} ngày.`,
            href: "/jds",
            tone: remain < 0 ? "urgent" : "warn",
          });
        }
      }
    }
    return alerts;
  }, [activeCvs, activeJds]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111111] dark:text-zinc-100 flex flex-wrap items-center gap-2">
            <span>Dashboard Tuyển dụng</span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6]">
              {activeWorkspaceLabel}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
            Hôm nay, {new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/schedule"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-700 text-xs font-medium hover:border-slate-300"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm lịch PV
          </Link>
          <Link
            href="/jds"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] hover:opacity-90 text-white text-xs font-medium"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> Thêm JD mới
          </Link>
        </div>
      </div>

      {/* Smart Alerts Banner (only visible when there is an alert) */}
      {smartAlerts.length > 0 && (
        <div className="rounded-2xl bg-[#FCE2DC]/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 space-y-2">
          <div className="text-xs font-bold text-[#6B2618] dark:text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Nhắc việc quan trọng ({smartAlerts.length})
          </div>
          <div className="space-y-1.5">
            {smartAlerts.slice(0, 4).map((a) => (
              <Link
                key={a.id}
                href={a.href}
                className="block text-xs font-medium text-[#111111] dark:text-zinc-200 hover:underline"
              >
                • {a.text}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Dribbble 2-Column Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN (7 cols): Schedule Timeline + Applicants Bento */}
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Schedule Timeline */}
          <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#6C63FF]" />
                <h2 className="font-bold text-base text-[#111111] dark:text-zinc-100">
                  Lịch phỏng vấn & Hẹn hôm nay
                </h2>
              </div>
              <Link
                href="/schedule"
                className="text-xs font-medium text-[#5B5CE6] hover:underline"
              >
                Quản lý lịch →
              </Link>
            </div>

            {displayEvents.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Chưa có lịch hẹn nào hôm nay.
              </div>
            ) : (
              <div className="space-y-3">
                {displayEvents.map((evt) => (
                  <div key={evt.id} className="flex items-center gap-4">
                    <div className="w-14 shrink-0 text-xs font-medium text-slate-400 tabular-nums">
                      {evt.start_time}
                    </div>
                    <div
                      className={`flex-1 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl ${TONE_STYLES[evt.color_tone]}`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">
                          {evt.candidate_name}
                        </div>
                        <div className="text-xs opacity-80 truncate">
                          {evt.title} • {evt.start_time} – {evt.end_time}
                        </div>
                      </div>
                      <span className="shrink-0 w-8 h-8 rounded-full bg-white/80 dark:bg-black/25 flex items-center justify-center">
                        {evt.meeting_type === "phone" ? (
                          <Phone className="w-3.5 h-3.5" />
                        ) : (
                          <Video className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Applicants Bento Card with Black Active Pill Tabs */}
          <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-base text-[#111111] dark:text-zinc-100">
                Ứng viên gần đây
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "all", label: "Tất cả" },
                  { key: "pass", label: "Đạt CV" },
                  { key: "interview", label: "Phỏng vấn" },
                  { key: "talent_pool", label: "Talent Pool" },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() =>
                      setApplicantTab(
                        t.key as "all" | "pass" | "interview" | "talent_pool"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      applicantTab === t.key
                        ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredApplicants.slice(0, 4).map((cv, idx) => {
                const jd = jdMap.get(cv.jd_id);
                const highlighted = idx === 0;
                const initials = (cv.candidate_name || "UV")
                  .split(" ")
                  .slice(-2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase();
                return (
                  <div
                    key={cv.id}
                    className={`p-4 rounded-2xl border transition-colors space-y-3 ${
                      highlighted
                        ? "bg-[#ECEBFF]/80 border-[#D8D6FF] dark:bg-[#6C63FF]/15 dark:border-[#6C63FF]/40"
                        : "bg-[#F7F8FA] border-slate-100 dark:bg-zinc-900/70 dark:border-zinc-800"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-white dark:bg-zinc-800 font-bold text-xs text-[#5B5CE6] flex items-center justify-center shrink-0">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#111111] dark:text-zinc-100 truncate">
                            {cv.candidate_name || "(Chưa rõ tên)"}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {cv.candidate_email || cv.candidate_phone || cv.cv_file_name}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#5B5CE6]">
                        {cv.match_score}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-[#111111] text-white text-[11px] font-medium truncate max-w-[160px]">
                        {jd?.title || "Vị trí"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/replies?cvId=${cv.id}`}
                          className="w-7 h-7 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-[#6C63FF]"
                          title="Nhắn phản hồi"
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols): Trend Chart + Analytics Striped Bars + Urgent JDs */}
        <div className="lg:col-span-5 space-y-6">
          {/* Recruitment Activity Spline Card */}
          <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#111111] dark:text-zinc-100">
                Hiệu suất sàng lọc CV
              </h2>
              <span className="px-3 py-1 rounded-full bg-[#111111] text-white text-xs font-semibold">
                {activeCvs.length} CV
              </span>
            </div>

            {/* Dynamic 6-Month CV Trend SVG Chart */}
            <div className="h-32 w-full relative">
              <svg viewBox="0 0 320 110" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="splineFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6C63FF" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#6C63FF" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={monthlyTrend.areaPath} fill="url(#splineFill)" />
                <path
                  d={monthlyTrend.linePath}
                  fill="none"
                  stroke="#6C63FF"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {monthlyTrend.points.map((p) => (
                  <g key={`${p.year}-${p.month}`}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="4.5"
                      fill="#111111"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    >
                      <title>{`${p.label}/${p.year}: ${p.count} CV`}</title>
                    </circle>
                  </g>
                ))}
              </svg>
              <div className="flex justify-between text-[10px] text-slate-400 mt-1 px-1">
                {monthlyTrend.points.map((p) => (
                  <span key={`${p.year}-${p.month}`}>
                    {p.label} ({p.count})
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Analytics Striped Progress Bars (Dribbble style) */}
          <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#111111] dark:text-zinc-100">
                Tiến độ tuyển dụng
              </h2>
              <Link
                href="/reports"
                className="text-xs font-medium text-[#5B5CE6] hover:underline"
              >
                Xem báo cáo →
              </Link>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
                    {passCount}
                  </span>
                  <span className="text-xs text-slate-500">CV Đạt tiêu chí</span>
                </div>
                <div className="h-3.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full stripe-mint"
                    style={{ width: `${Math.max(12, Math.round((passCount / totalCv) * 100))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
                    {interviewCount}
                  </span>
                  <span className="text-xs text-slate-500">Đang phỏng vấn</span>
                </div>
                <div className="h-3.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full stripe-lavender"
                    style={{ width: `${Math.max(12, Math.round((interviewCount / totalCv) * 100))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
                    {talentPoolCount}
                  </span>
                  <span className="text-xs text-slate-500">Talent Pool (Lưu kho)</span>
                </div>
                <div className="h-3.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full stripe-peach"
                    style={{ width: `${Math.max(12, Math.round((talentPoolCount / totalCv) * 100))}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Urgent JDs & Deadlines */}
          <section className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-3">
            <h2 className="font-bold text-base text-[#111111] dark:text-zinc-100">
              JD Đang mở & Hạn tuyển
            </h2>
            <div className="space-y-2.5">
              {activeJds.slice(0, 3).map((jd) => (
                <div
                  key={jd.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-xs text-[#111111] dark:text-zinc-100 truncate">
                      {jd.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Cần: {jd.headcount ?? 1} người • Hạn:{" "}
                      {jd.deadline
                        ? new Date(jd.deadline).toLocaleDateString("vi-VN")
                        : "Linh hoạt"}
                    </div>
                  </div>
                  <Link
                    href="/jds"
                    className="shrink-0 px-3 py-1 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white text-[11px] font-medium"
                  >
                    Mở JD
                  </Link>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
