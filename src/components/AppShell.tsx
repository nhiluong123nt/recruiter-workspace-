"use client";

import React, { useState } from "react";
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
  Menu,
  MessageSquareText,
  Moon,
  RefreshCw,
  Search,
  Settings2,
  Share2,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { GlobalSearchModal } from "@/components/GlobalSearchModal";
import { WorkspaceManagerModal } from "@/components/WorkspaceManagerModal";
import { useWorkspace } from "@/lib/store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    matchesActiveWorkspace,
    sheetSyncing,
    syncNotice,
    syncAllSheets,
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
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showWsModal, setShowWsModal] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (pathname === "/login" || pathname.startsWith("/p/jd/")) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#09090B]">
        {children}
      </div>
    );
  }

  const urgentJdIds = new Set(
    jds
      .filter(
        (x) =>
          !x.deleted_at &&
          x.status === "urgent" &&
          matchesActiveWorkspace(x.workspace_id)
      )
      .map((x) => x.id)
  );
  const urgentJdsCount = urgentJdIds.size;
  const urgentCvsCount = cvs.filter(
    (c) =>
      !c.deleted_at &&
      !c.archived_at &&
      c.stage === "new" &&
      matchesActiveWorkspace(c.workspace_id) &&
      urgentJdIds.has(c.jd_id)
  ).length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayEvents = events.filter(
    (e) =>
      e.date === todayStr &&
      e.status === "scheduled" &&
      matchesActiveWorkspace(e.workspace_id)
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
      badge:
        urgentJdsCount > 0
          ? { text: `${urgentJdsCount} Gấp`, tone: "urgent" }
          : null,
    },
    {
      href: "/cvs",
      label: "Ứng viên & CV",
      icon: FolderKanban,
      badge:
        urgentCvsCount > 0
          ? { text: `${urgentCvsCount} Gấp`, tone: "urgent" }
          : null,
    },
    {
      href: "/schedule",
      label: "Lịch & Thời gian",
      icon: CalendarClock,
      badge:
        todayEvents > 0
          ? { text: `${todayEvents} Hôm nay`, tone: "today" }
          : null,
    },
    { href: "/reports", label: "Báo cáo & Thống kê", icon: BarChart3 },
    { href: "/posts", label: "Kho Bài đăng MXH", icon: Share2 },
    { href: "/posters", label: "Poster Studio", icon: ImageIcon },
    { href: "/replies", label: "Kho Trả lời", icon: MessageSquareText },
    { href: "/archive", label: "Kho Lưu trữ CV", icon: Archive },
    { href: "/trash", label: "Thùng rác", icon: Trash2 },
  ];

  const mobileBottomTabs = [
    { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/jds", label: "Kho JD", icon: FileText },
    { href: "/cvs", label: "CV", icon: FolderKanban },
    { href: "/schedule", label: "Lịch PV", icon: CalendarClock },
    { href: "/posts", label: "Bài đăng", icon: Share2 },
  ];

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      <div className="h-16 px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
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
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="lg:hidden p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Workspace Switcher (v2: Công ty tôi vs CTV A / B) */}
      <div className="px-3 pb-2 space-y-1.5">
        <select
          value={activeWorkspaceId}
          onChange={(e) => setActiveWorkspaceId(e.target.value)}
          className="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECEBFF]/80 dark:bg-[#6C63FF]/20 text-[#111111] dark:text-zinc-100 border border-[#D8D6FF] dark:border-[#6C63FF]/40 cursor-pointer"
          title="Chuyển không gian làm việc (tách biệt hoàn toàn JD, CV, Lịch & Báo cáo)"
        >
          <option value="ws-company">🏢 Công ty tôi (Nội bộ)</option>
          <option value="ctv_all">🤝 Tất cả đối tác CTV</option>
          {workspaces
            .filter((w) => w.kind === "ctv")
            .map((w) => (
              <option key={w.id} value={w.id}>
                &nbsp;&nbsp;↳ {w.name}
              </option>
            ))}
          <option value="all">🌐 Tổng hợp (Công ty + CTV)</option>
        </select>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={sheetSyncing}
            onClick={() => syncAllSheets()}
            className="flex items-center justify-center gap-1 py-1.5 rounded-full text-[11px] font-medium bg-[#F7F8FA] dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 cursor-pointer disabled:opacity-50"
            title="Kéo JD mới & trạng thái từ Google Sheet"
          >
            <RefreshCw className={`w-3 h-3 text-emerald-600 ${sheetSyncing ? "animate-spin" : ""}`} />
            Đồng bộ Sheet
          </button>
          <button
            type="button"
            onClick={() => setShowWsModal(true)}
            className="flex items-center justify-center gap-1 py-1.5 rounded-full text-[11px] font-medium bg-[#F7F8FA] dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 cursor-pointer"
            title="Gắn link Google Sheet & thêm đối tác CTV"
          >
            <Settings2 className="w-3 h-3 text-[#5B5CE6]" />
            Nguồn & Sheet
          </button>
        </div>
        {syncNotice && (
          <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] leading-snug">
            {syncNotice}
          </div>
        )}
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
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

      <div className="p-4 space-y-2 border-t border-slate-100 dark:border-zinc-800/80">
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
              ? cloudError || "Lỗi đồng bộ Cloud"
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
          >
            <Download className="w-3 h-3 text-[#5B5CE6]" /> Sao lưu
          </button>
          <label className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-full text-[11px] font-medium bg-[#F7F8FA] dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 cursor-pointer">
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
            {darkMode ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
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
    </>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#09090B] overflow-x-hidden">
      {/* Desktop Sidebar (lg and up) */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#111113] flex-col sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile & iPad Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-[#111113] flex flex-col shadow-2xl">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sm:h-16 px-4 sm:px-6 md:px-8 flex items-center justify-between gap-3 bg-[#F7F8FA]/90 dark:bg-[#09090B]/90 backdrop-blur-sm sticky top-0 z-20 border-b border-slate-200/60 dark:border-zinc-800/60 lg:border-b-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-9 h-9 rounded-full bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-[#111111] dark:text-zinc-100 shrink-0 cursor-pointer"
              aria-label="Mở menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-zinc-800 text-xs text-slate-400 w-full max-w-[260px] sm:max-w-xs hover:border-[#6C63FF] transition-colors truncate cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Tìm nhanh JD, ứng viên, SĐT...</span>
              </span>
              <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-400 font-mono shrink-0">
                Ctrl+K
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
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
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-[#ECEBFF] text-[#5B5CE6] font-bold text-xs flex items-center justify-center">
                HR
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-semibold text-[#111111] dark:text-zinc-100">
                  HR Manager
                </div>
                <div className="text-[11px] text-slate-400">Cá nhân • Cloud</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 pt-4 pb-24 lg:pb-10">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile & iPad Portrait Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#111113]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-zinc-800 px-2 py-1.5">
        <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {mobileBottomTabs.map((tab) => {
            const active =
              pathname === tab.href ||
              (tab.href !== "/dashboard" && pathname.startsWith(tab.href));
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium transition-colors ${
                  active
                    ? "text-[#5B5CE6] bg-[#ECEBFF]/70 dark:bg-[#6C63FF]/20 dark:text-[#A5A1FF]"
                    : "text-slate-500 dark:text-zinc-400"
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {showWsModal && (
        <WorkspaceManagerModal onClose={() => setShowWsModal(false)} />
      )}
      {searchOpen && (
        <GlobalSearchModal onClose={() => setSearchOpen(false)} />
      )}
    </div>
  );
}
