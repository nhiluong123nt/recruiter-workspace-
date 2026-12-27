"use client";

import React from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useWorkspace } from "@/lib/store";

export default function TrashPage() {
  const {
    jds,
    folders,
    cvs,
    posts,
    replies,
    matchesActiveWorkspace,
    activeWorkspaceLabel,
    restoreJd,
    purgeJd,
    restoreFolder,
    purgeFolder,
    restoreCv,
    purgeCv,
    restorePost,
    purgePost,
    restoreReply,
    purgeReply,
    purgeAllTrash,
  } = useWorkspace();

  const trashedItems = [
    ...jds
      .filter((x) => x.deleted_at && matchesActiveWorkspace(x.workspace_id))
      .map((x) => ({
        key: `jd-${x.id}`,
        type: "JD",
        title: x.title,
        deleted_at: x.deleted_at!,
        onRestore: () => restoreJd(x.id),
        onPurge: () => purgeJd(x.id),
      })),
    ...folders
      .filter((x) => x.deleted_at && matchesActiveWorkspace(x.workspace_id))
      .map((x) => ({
        key: `folder-${x.id}`,
        type: "Thư mục CV",
        title: x.name,
        deleted_at: x.deleted_at!,
        onRestore: () => restoreFolder(x.id),
        onPurge: () => purgeFolder(x.id),
      })),
    ...cvs
      .filter((x) => x.deleted_at && matchesActiveWorkspace(x.workspace_id))
      .map((x) => ({
        key: `cv-${x.id}`,
        type: "CV Ứng viên",
        title: x.candidate_name || x.cv_file_name,
        deleted_at: x.deleted_at!,
        onRestore: () => restoreCv(x.id),
        onPurge: () => purgeCv(x.id),
      })),
    ...posts
      .filter((x) => x.deleted_at && matchesActiveWorkspace(x.workspace_id))
      .map((x) => ({
        key: `post-${x.id}`,
        type: "Bài đăng MXH",
        title: x.title,
        deleted_at: x.deleted_at!,
        onRestore: () => restorePost(x.id),
        onPurge: () => purgePost(x.id),
      })),
    ...replies
      .filter((x) => x.deleted_at)
      .map((x) => ({
        key: `reply-${x.id}`,
        type: "Mẫu trả lời",
        title: x.title,
        deleted_at: x.deleted_at!,
        onRestore: () => restoreReply(x.id),
        onPurge: () => purgeReply(x.id),
      })),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100 flex flex-wrap items-center gap-2">
            <span>Thùng rác an toàn</span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6]">
              {activeWorkspaceLabel}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Mọi mục đã xóa thuộc không gian hiện tại được giữ tạm tại đây để khôi phục nếu bấm nhầm, hoặc xóa vĩnh viễn khi bạn chắc chắn.
          </p>
        </div>
        {trashedItems.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  `Xóa vĩnh viễn toàn bộ ${trashedItems.length} mục trong Thùng rác? Thao tác này không thể khôi phục.`
                )
              ) {
                purgeAllTrash();
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Dọn sạch Thùng rác ({trashedItems.length})
          </button>
        )}
      </div>

      {trashedItems.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 text-sm text-slate-500">
          Thùng rác đang trống.
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 divide-y divide-slate-100 dark:divide-zinc-800">
          {trashedItems.map((item) => (
            <div
              key={item.key}
              className="p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                    {item.type}
                  </span>
                  <span className="font-medium text-sm text-slate-900 dark:text-zinc-100">
                    {item.title}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Đã xóa lúc: {new Date(item.deleted_at).toLocaleString("vi-VN")}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={item.onRestore}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-[#2563EB] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Khôi phục
                </button>
                <button
                  type="button"
                  onClick={item.onPurge}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Xóa vĩnh viễn
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
