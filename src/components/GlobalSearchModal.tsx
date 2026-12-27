"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  FileText,
  MessageSquareText,
  Search,
  Share2,
  Users,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";

interface GlobalSearchModalProps {
  onClose: () => void;
}

interface SearchHit {
  id: string;
  group: "JD" | "Ứng viên (CV)" | "Bài đăng MXH" | "Mẫu trả lời";
  title: string;
  subtitle: string;
  href: string;
}

export function GlobalSearchModal({ onClose }: GlobalSearchModalProps) {
  const router = useRouter();
  const { jds, cvs, posts, replies, matchesActiveWorkspace, activeWorkspaceLabel } =
    useWorkspace();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchHit[] = [];

    const activeJds = jds.filter(
      (j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)
    );
    const jdTitleMap = new Map(activeJds.map((j) => [j.id, j.title]));

    for (const j of activeJds) {
      const hay = `${j.title} ${j.internal_company_name ?? ""} ${j.location} ${j.industry} ${j.job_code ?? ""}`.toLowerCase();
      if (!q || hay.includes(q)) {
        out.push({
          id: `jd-${j.id}`,
          group: "JD",
          title: j.title,
          subtitle: [j.source_name, j.location, j.salary_range]
            .filter(Boolean)
            .join(" • "),
          href: `/jds?jdId=${encodeURIComponent(j.id)}`,
        });
      }
      if (out.length >= 6 && !q) break;
    }

    const activeCvs = cvs.filter(
      (c) => !c.deleted_at && matchesActiveWorkspace(c.workspace_id)
    );
    for (const c of activeCvs) {
      const hay = `${c.candidate_name ?? ""} ${c.candidate_phone ?? ""} ${c.candidate_email ?? ""} ${c.applicant_code ?? ""} ${c.cv_file_name}`.toLowerCase();
      if (!q || hay.includes(q)) {
        out.push({
          id: `cv-${c.id}`,
          group: "Ứng viên (CV)",
          title: c.candidate_name || c.cv_file_name,
          subtitle: [
            c.candidate_phone,
            jdTitleMap.get(c.jd_id),
            `${c.match_score}%`,
            c.archived_at ? "Đã lưu trữ" : null,
          ]
            .filter(Boolean)
            .join(" • "),
          href: c.archived_at ? "/archive" : `/cvs?cvId=${encodeURIComponent(c.id)}`,
        });
      }
      if (out.length >= 14 && !q) break;
    }

    if (q) {
      for (const p of posts.filter(
        (p) => !p.deleted_at && matchesActiveWorkspace(p.workspace_id)
      )) {
        if (`${p.title} ${p.content}`.toLowerCase().includes(q)) {
          out.push({
            id: `post-${p.id}`,
            group: "Bài đăng MXH",
            title: p.title,
            subtitle: p.platform,
            href: "/posts",
          });
        }
      }

      for (const r of replies.filter((r) => !r.deleted_at)) {
        if (`${r.title} ${r.body_template}`.toLowerCase().includes(q)) {
          out.push({
            id: `reply-${r.id}`,
            group: "Mẫu trả lời",
            title: r.title,
            subtitle: r.category,
            href: "/replies",
          });
        }
      }
    }

    return out.slice(0, 20);
  }, [query, jds, cvs, posts, replies, matchesActiveWorkspace]);

  const iconFor = (group: SearchHit["group"]) => {
    if (group === "JD") return <FileText className="w-4 h-4 text-[#5B5CE6]" />;
    if (group === "Ứng viên (CV)") return <Users className="w-4 h-4 text-emerald-600" />;
    if (group === "Bài đăng MXH") return <Share2 className="w-4 h-4 text-blue-600" />;
    return <MessageSquareText className="w-4 h-4 text-amber-600" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-start justify-center pt-16 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 dark:border-zinc-800">
          <Search className="w-4 h-4 text-[#5B5CE6] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Tìm nhanh JD, tên/SĐT ứng viên, bài đăng trong [${activeWorkspaceLabel}]...`}
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-zinc-100 focus:outline-none"
          />
          <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-400 font-mono">
            ESC
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
          {hits.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Không tìm thấy kết quả khớp &quot;{query}&quot; trong {activeWorkspaceLabel}.
            </div>
          ) : (
            hits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                onClick={() => {
                  router.push(hit.href);
                  onClose();
                }}
                className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-zinc-900 flex items-center gap-3 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                  {iconFor(hit.group)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-slate-900 dark:text-zinc-100 truncate">
                      {hit.title}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 shrink-0">
                      {hit.group}
                    </span>
                  </div>
                  {hit.subtitle && (
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {hit.subtitle}
                    </div>
                  )}
                </div>
                <Briefcase className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
