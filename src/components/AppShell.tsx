"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  BarChart3,
  Bell,
  Briefcase,
  CalendarClock,
  Cloud,
  CloudOff,
  Download,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Moon,
  Search,
  Share2,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    jds,
    cvs,
    events,
    cloudStatus,
    cloudError,
    darkMode,
    toggleDarkMode,
    signOut,
    exportBackupJson,
    importBackupJson,
  } = useWorkspace();
  const [backupNotice, setBackupNotice] = React.useState<string | null>(null);

  if (pathname === "/login") {
    return <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#09090B]">{children}</div>;
  }

  const urgentJdIds = new Set(
    jds.filter((x) => !x.deleted_at && x.status === "urgent").map((x) => x.id)
  );
  const urgentJdsCount = urgentJdIds.size;
  const urgentCvsCount = cvs.filter(
    (c) =>
      !c.deleted_at &&
      !c.archived_at &&
      c.stage === "new" &&
      urgentJdIds.has(c.jd_id)
  ).length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayEvents = events.filter(
    (e) => e.date === todayStr && e.status === "scheduled"
  ).length;

  const navItems: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: { text: string; tone: "urgent" | "today" } | null;
  }[] = [
    { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
    {
      href: "/jds",
      label: "Kho JD",
      icon: FileText,
      badge: urgentJdsCount > 0 ? { text: `${urgentJdsCount} Gấp`, tone: "urgent" } : null,
    },
    {
      href: "/cvs",
      label: "Ứng viên & CV",
      icon: FolderKanban,
      badge: urgentCvsCount > 0 ? { text: `${urgentCvsCount} Gấp`, tone: "urgent" } : null,
    },
    {
      href: "/schedule",
      label: "Lịch & Thời gian",
      icon: CalendarClock,
      badge: todayEvents > 0 ? { text: `${todayEvents} Hôm nay`, tone: "today" } : null,
    },
    { href: "/reports", label: "Báo cáo & Thống kê", icon: BarChart3 },
    { href: "/posts", label: "Kho Bài đăng MXH", icon: Share2 },
    { href: "/posters", label: "Poster Studio", icon: ImageIcon },
    { href: "/replies", label: "Kho Trả lời", icon: MessageSquareText },
    { href: "/archive", label: "Kho Lưu trữ CV", icon: Archive },
    { href: "/trash", label: "Thùng rác", icon: Trash2 },
  ];

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#09090B]">
      {/* Dribbble RecruitApp-inspired Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#111113] flex flex-col">
        <div className="h-18 px-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#111111] dark:bg-[#6C63FF] text-white flex items-center justify-center shadow-xs">
            <Briefcase className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-base tracking-tight text-[#111111] dark:text-zinc-100">
              RecruitApp
            </div>
            <div className="text-[11px] text-slate-400">AI HR Workspace</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-full text-sm font-medium transition-all ${
                  active
                    ? "bg-[#ECEBFF] text-[#5B5CE6] dark:bg-[#6C63FF]/20 dark:text-[#A5A1FF]"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-[#111111] dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                      item.badge.tone === "urgent"
                        ? "bg-[#FCE2DC] text-[#B42318] dark:bg-rose-950/70 dark:text-rose-300"
                        : "bg-[#6C63FF] text-white"
                    }`}
                  >
                    {item.badge.text}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 space-y-2">
          {/* Cloud Sync Status Indicator */}
          <div
            title={cloudError ?? undefined}
            className={`px-3 py-1.5 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 ${
              cloudStatus === "synced"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                : cloudStatus === "saving" || cloudStatus === "loading"
                ? "bg-[#ECEBFF] text-[#5B5CE6]"
                : cloudStatus === "error"
                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                : "bg-slate-100 text-slate-500 dark:bg-zinc-900 dark:text-zinc-400"
            }`}
          >
            {cloudStatus === "error" || cloudStatus === "local" ? (
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Cloud className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {cloudStatus === "synced"
                ? "Đã lưu Cloud vĩnh viễn"
                : cloudStatus === "saving"
                ? "Đang lưu lên Cloud..."
                : cloudStatus === "loading"
                ? "Đang tải từ Cloud..."
                : cloudStatus === "error"
                ? "Cần chạy SQL 002"
                : "Đang lưu cục bộ"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                const json = exportBackupJson();
                const blob = new Blob([json], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `recruitapp_backup_${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setBackupNotice("Đã tải file sao lưu JSON!");
                setTimeout(() => setBackupNotice(null), 2500);
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-full text-[11px] font-medium bg-[#F7F8FA] dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 cursor-pointer"
              title="Sao lưu toàn bộ dữ liệu ra file JSON"
            >
              <Download className="w-3 h-3 text-[#5B5CE6]" /> Sao lưu
            </button>
            <label
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-full text-[11px] font-medium bg-[#F7F8FA] dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 cursor-pointer"
              title="Khôi phục dữ liệu từ file JSON"
            >
              <Upload className="w-3 h-3 text-[#5B5CE6]" /> Khôi phục
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const res = importBackupJson(String(reader.result ?? ""));
                    setBackupNotice(
                      res.ok ? "Đã khôi phục dữ liệu!" : res.error || "Lỗi file"
                    );
                    setTimeout(() => setBackupNotice(null), 3000);
                  };
                  reader.readAsText(file, "utf-8");
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
          </div>
          {backupNotice && (
            <div className="text-[10px] text-center font-medium text-[#5B5CE6]">
              {backupNotice}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? "Sáng" : "Tối"}
            </button>
            {cloudStatus !== "local" && (
              <button
                type="button"
                onClick={signOut}
                className="flex items-center justify-center gap-1 px-3 py-2 rounded-full text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Đăng xuất"
              >
                <LogOut className="w-3.5 h-3.5" /> Thoát
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main area with Dribbble-style Topbar */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-6 md:px-8 flex items-center justify-between gap-4 bg-[#F7F8FA]/80 dark:bg-[#09090B]/80 backdrop-blur-sm sticky top-0 z-20">
          <Link
            href="/jds"
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-zinc-800 text-xs text-slate-400 w-72 hover:border-slate-300 transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm nhanh JD, ứng viên, bài đăng...</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/schedule"
              className="relative w-9 h-9 rounded-full bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:border-slate-300"
              title="Lịch hôm nay"
            >
              <Bell className="w-4 h-4" />
              {todayEvents > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#6C63FF]" />
              )}
            </Link>
            <div className="flex items-center gap-2.5 pl-2">
              <div className="w-9 h-9 rounded-full bg-[#ECEBFF] text-[#5B5CE6] font-bold text-xs flex items-center justify-center">
                HR
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-semibold text-[#111111] dark:text-zinc-100">
                  HR Manager
                </div>
                <div className="text-[11px] text-slate-400">Cá nhân • Free Tier</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-6 md:px-8 pb-10">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
