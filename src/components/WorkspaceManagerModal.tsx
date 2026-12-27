"use client";

import React, { useState } from "react";
import {
  Building2,
  Handshake,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";

export function WorkspaceManagerModal({ onClose }: { onClose: () => void }) {
  const {
    workspaces,
    addWorkspace,
    updateWorkspace,
    deleteWorkspace,
    syncWorkspaceSheet,
    sheetSyncing,
    syncNotice,
  } = useWorkspace();

  const [newName, setNewName] = useState("");
  const [newSheetUrl, setNewSheetUrl] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const handleAddCtv = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addWorkspace(newName.trim(), "ctv", newSheetUrl.trim() || null);
    setNewName("");
    setNewSheetUrl("");
    setMsg("Đã thêm đối tác CTV mới!");
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111113] rounded-3xl border border-slate-200 dark:border-zinc-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5 text-xs">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div>
            <h3 className="font-bold text-base text-[#111111] dark:text-zinc-100">
              Quản lý Đối tác CTV & Google Sheet Thời gian thực
            </h3>
            <p className="text-slate-500 mt-0.5">
              Gắn link Google Sheet (chế độ Ai có link đều xem được) cho từng đối tác CTV để tự động kéo JD mới & cập nhật trạng thái mà không ghi đè bản JD bạn đã sửa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(msg || syncNotice) && (
          <div className="p-3 rounded-xl bg-[#ECEBFF] text-[#5B5CE6] font-medium">
            {syncNotice || msg}
          </div>
        )}

        {/* Existing CTV Workspaces */}
        <div className="space-y-3">
          {workspaces
            .filter((ws) => ws.kind === "ctv")
            .map((ws) => (
            <div
              key={ws.id}
              className="p-4 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-[#111111] dark:text-zinc-100">
                  {ws.kind === "company" ? (
                    <Building2 className="w-4 h-4 text-[#5B5CE6]" />
                  ) : (
                    <Handshake className="w-4 h-4 text-emerald-600" />
                  )}
                  <span>{ws.name}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-zinc-800 text-slate-500">
                    {ws.kind === "company" ? "Công ty chính" : "Đối tác CTV"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sheetSyncing || !ws.sheet_url}
                    onClick={async () => {
                      const res = await syncWorkspaceSheet(ws.id);
                      if (res.error) setMsg(res.error);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${sheetSyncing ? "animate-spin" : ""}`}
                    />
                    Đồng bộ ngay
                  </button>
                  {ws.id !== "ws-company" && (
                    <button
                      type="button"
                      onClick={() => deleteWorkspace(ws.id)}
                      className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="Xóa đối tác CTV này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  value={ws.sheet_url ?? ""}
                  onChange={(e) =>
                    updateWorkspace(ws.id, { sheet_url: e.target.value || null })
                  }
                  placeholder="Dán link Google Sheet nguồn JD của bên này (https://docs.google.com/spreadsheets/d/...)"
                  className="sm:col-span-9 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
                <label className="sm:col-span-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-purple-700 dark:text-purple-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ws.auto_blind}
                    onChange={(e) =>
                      updateWorkspace(ws.id, { auto_blind: e.target.checked })
                    }
                  />
                  Tự ẩn tên (Blind)
                </label>
              </div>

              {ws.last_synced_at && (
                <div className="text-[11px] text-slate-400">
                  Đồng bộ gần nhất:{" "}
                  {new Date(ws.last_synced_at).toLocaleString("vi-VN")}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Add new CTV Partner */}
        <form
          onSubmit={handleAddCtv}
          className="p-4 rounded-2xl border border-dashed border-[#6C63FF]/50 bg-[#ECEBFF]/30 dark:bg-[#6C63FF]/10 space-y-2.5"
        >
          <div className="font-semibold text-[#5B5CE6] flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Thêm đối tác CTV mới (VD: CTV Công ty C)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên đối tác (VD: CTV Công ty C)"
              className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            />
            <input
              value={newSheetUrl}
              onChange={(e) => setNewSheetUrl(e.target.value)}
              placeholder="(Tùy chọn) Dán sẵn link Google Sheet của đối tác..."
              className="sm:col-span-6 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold cursor-pointer"
            >
              Thêm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
