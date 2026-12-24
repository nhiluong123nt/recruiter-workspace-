"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  FileText,
  FolderKanban,
  LayoutDashboard,
  MessageSquareText,
  Moon,
  Share2,
  Sun,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { jds, cvs, posts, replies, folders, darkMode, toggleDarkMode } =
    useWorkspace();

  const activeJds = jds.filter((x) => !x.deleted_at).length;
  const activeCvs = cvs.filter((x) => !x.deleted_at).length;
  const activePosts = posts.filter((x) => !x.deleted_at).length;
  const activeReplies = replies.filter((x) => !x.deleted_at).length;
  const trashCount =
    jds.filter((x) => x.deleted_at).length +
    cvs.filter((x) => x.deleted_at).length +
    folders.filter((x) => x.deleted_at).length +
    posts.filter((x) => x.deleted_at).length +
    replies.filter((x) => x.deleted_at).length;

  const navItems = [
    { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard, count: null },
    { href: "/jds", label: "Kho JD", icon: FileText, count: activeJds },
    { href: "/cvs", label: "Kho CV & Thư mục", icon: FolderKanban, count: activeCvs },
    { href: "/posts", label: "Kho Bài đăng MXH", icon: Share2, count: activePosts },
    { href: "/replies", label: "Kho Trả lời Ứng viên", icon: MessageSquareText, count: activeReplies },
    { href: "/trash", label: "Thùng rác", icon: Trash2, count: trashCount },
  ];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#09090B]">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#111113] flex flex-col">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-zinc-800">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
            <Briefcase className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-sm leading-tight text-slate-900 dark:text-zinc-100">
              Recruiter Hub
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400">
              AI Workspace • R1
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.count !== null && item.count > 0 && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      active
                        ? "bg-blue-100 text-[#2563EB] dark:bg-blue-900/60 dark:text-blue-300"
                        : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-zinc-800 space-y-2">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {darkMode ? "Chế độ Sáng" : "Chế độ Tối"}
            </span>
          </button>
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-zinc-900 text-[11px] text-slate-500 dark:text-zinc-400">
            Lưu trữ cục bộ sẵn sàng • Kết nối Supabase & Gemini qua <code className="font-mono">.env.local</code>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-6 md:p-8">{children}</div>
      </main>
    </div>
  );
}
