"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  FolderKanban,
  MessageSquareText,
  Share2,
  XCircle,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";

export default function DashboardPage() {
  const { jds, cvs, posts, replies } = useWorkspace();

  const activeJds = jds.filter((j) => !j.deleted_at);
  const urgentJds = activeJds.filter((j) => j.status === "urgent");
  const activeCvs = cvs.filter((c) => !c.deleted_at);
  const passCvs = activeCvs.filter((c) => c.verdict === "pass");
  const failCvs = activeCvs.filter((c) => c.verdict === "fail");
  const activePosts = posts.filter((p) => !p.deleted_at);
  const activeReplies = replies.filter((r) => !r.deleted_at);

  const jdMap = new Map(activeJds.map((j) => [j.id, j.title]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
            Tổng quan Tuyển dụng
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Theo dõi nhanh JD đang mở, kết quả đánh giá CV và truy cập tức thì kho nội dung.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/jds?new=1"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-medium transition-colors"
          >
            <FilePlus2 className="w-4 h-4" />
            Thêm JD mới
          </Link>
          <Link
            href="/cvs"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-sm font-medium transition-colors"
          >
            <FolderKanban className="w-4 h-4 text-[#2563EB]" />
            Chấm CV nhanh
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            JD Đang quản lý
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-slate-900 dark:text-zinc-100">
              {activeJds.length}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <AlertCircle className="w-3.5 h-3.5" />
              {urgentJds.length} Gấp
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            CV Đã đánh giá
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-slate-900 dark:text-zinc-100">
              {activeCvs.length}
            </span>
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> {passCvs.length} Đạt
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                <XCircle className="w-3.5 h-3.5" /> {failCvs.length} Loại
              </span>
            </div>
          </div>
        </div>

        <Link
          href="/posts"
          className="p-5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400 flex items-center justify-between">
            <span>Kho Bài đăng MXH</span>
            <Share2 className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-zinc-100">
            {activePosts.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Threads • Facebook • LinkedIn
          </div>
        </Link>

        <Link
          href="/replies"
          className="p-5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400 flex items-center justify-between">
            <span>Kho Mẫu Trả lời</span>
            <MessageSquareText className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-zinc-100">
            {activeReplies.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Có biến tự điền & AI tối ưu
          </div>
        </Link>
      </div>

      {/* Two columns: Recent JDs & Recent CVs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 dark:text-zinc-100">
              JD Đang tuyển gần đây
            </h2>
            <Link href="/jds" className="text-xs font-medium text-[#2563EB] hover:underline">
              Xem tất cả →
            </Link>
          </div>
          <div className="space-y-3">
            {activeJds.slice(0, 5).map((jd) => (
              <Link
                key={jd.id}
                href={`/jds?id=${jd.id}`}
                className="block p-3.5 rounded-lg border border-slate-100 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-sm text-slate-900 dark:text-zinc-100 truncate">
                    {jd.title}
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      jd.status === "urgent"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        : "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                    }`}
                  >
                    {jd.status === "urgent" ? "Gấp" : "Đang tuyển"}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-zinc-400">
                  <span>{jd.source_type === "external" ? "Nguồn ngoài (Ẩn danh)" : "Nội bộ"}</span>
                  <span>•</span>
                  <span>{jd.location || "Chưa rõ địa điểm"}</span>
                  <span>•</span>
                  <span>{jd.experience_level || "Linh hoạt"}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 dark:text-zinc-100">
              CV Mới đánh giá
            </h2>
            <Link href="/cvs" className="text-xs font-medium text-[#2563EB] hover:underline">
              Mở Kho CV →
            </Link>
          </div>
          <div className="space-y-3">
            {activeCvs.slice(0, 5).map((cv) => (
              <Link
                key={cv.id}
                href="/cvs"
                className="block p-3.5 rounded-lg border border-slate-100 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-sm text-slate-900 dark:text-zinc-100">
                    {cv.candidate_name || "(Chưa rõ tên — nhập tay)"}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      {cv.match_score}%
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                        cv.verdict === "pass"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : cv.verdict === "fail"
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                      }`}
                    >
                      {cv.verdict === "pass"
                        ? "Đạt"
                        : cv.verdict === "fail"
                        ? "Không đạt"
                        : "Xem thêm"}
                    </span>
                  </div>
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400 truncate">
                  {jdMap.get(cv.jd_id) || "JD"} • {new Date(cv.created_at).toLocaleDateString("vi-VN")}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
