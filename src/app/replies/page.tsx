"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";
import type { ReplyCategory, ReplyTemplate } from "@/lib/types";

const CATEGORY_LABEL: Record<ReplyCategory, string> = {
  invite: "Mời phỏng vấn",
  reject: "Từ chối khéo",
  offer: "Gửi Offer",
  followup: "Nhắc lịch / Follow-up",
  qa: "Hỏi bổ sung / Phỏng vấn",
  custom: "Mẫu khác",
};

const QUICK_REPLY_REQS = [
  "Hỏi bổ sung năm sinh, mức lương mong muốn & thời gian nhận việc",
  "Ứng viên deal lương cao hơn budget, trả lời khéo để vẫn mời phỏng vấn",
  "Nhắc lịch phỏng vấn online ngày mai kèm link họp",
  "Từ chối khéo léo nhưng giữ kết nối cho vị trí sau",
];

function RepliesInner() {
  const searchParams = useSearchParams();
  const initialCvId = searchParams.get("cvId") ?? "";

  const {
    replies,
    cvs,
    jds,
    matchesActiveWorkspace,
    activeWorkspaceId,
    addReply,
    updateReply,
    softDeleteReply,
  } = useWorkspace();

  const activeReplies = useMemo(
    () => replies.filter((r) => !r.deleted_at),
    [replies]
  );
  const activeCvs = useMemo(
    () => cvs.filter((c) => !c.deleted_at && matchesActiveWorkspace(c.workspace_id)),
    [cvs, matchesActiveWorkspace]
  );
  const jdMap = useMemo(
    () =>
      new Map(
        jds
          .filter((j) => matchesActiveWorkspace(j.workspace_id))
          .map((j) => [j.id, j.title])
      ),
    [jds, matchesActiveWorkspace]
  );

  // AI Draft Reply from Custom Requirements
  const [genCategory, setGenCategory] = useState<ReplyCategory>("invite");
  const [genReq, setGenReq] = useState("");
  const [incomingMsg, setIncomingMsg] = useState("");
  const [generating, setGenerating] = useState(false);

  // Selected reply
  const [selectedId, setSelectedId] = useState<string | null>(
    activeReplies[0]?.id ?? null
  );
  const selectedReply: ReplyTemplate | null = useMemo(
    () =>
      activeReplies.find((r) => r.id === selectedId) ?? activeReplies[0] ?? null,
    [activeReplies, selectedId]
  );

  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<ReplyCategory>("invite");
  const [editBody, setEditBody] = useState("");

  // Smart variable autofill from selected CV
  const [fillCvId, setFillCvId] = useState<string>(initialCvId);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (fillCvId && !activeCvs.some((c) => c.id === fillCvId)) {
      setFillCvId("");
    }
  }, [activeWorkspaceId, activeCvs, fillCvId]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // AI Optimize
  const [optInstruction, setOptInstruction] = useState(
    "Viết lịch sự, tự nhiên, chuyên nghiệp và ngắn gọn hơn khi nhắn Zalo/Email"
  );
  const [optimizing, setOptimizing] = useState(false);
  const [optimizedPreview, setOptimizedPreview] = useState<string | null>(null);

  React.useEffect(() => {
    if (selectedReply) {
      setEditTitle(selectedReply.title);
      setEditCategory(selectedReply.category);
      setEditBody(selectedReply.body_template);
      setOptimizedPreview(null);
    }
  }, [selectedReply?.id]);

  const selectedCv = useMemo(
    () => activeCvs.find((c) => c.id === fillCvId) ?? null,
    [activeCvs, fillCvId]
  );

  const renderedMessage = useMemo(() => {
    if (!selectedCv) return editBody;
    return editBody
      .replace(/\{\{ten_ung_vien\}\}/g, selectedCv.candidate_name || "bạn")
      .replace(
        /\{\{vi_tri\}\}/g,
        jdMap.get(selectedCv.jd_id) || "vị trí đang tuyển"
      );
  }, [editBody, selectedCv, jdMap]);

  const handleGenerateReply = async () => {
    if (!genReq.trim()) {
      setStatusMsg("Vui lòng nhập yêu cầu cần AI soạn tin nhắn trả lời.");
      return;
    }
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/ai/generate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: CATEGORY_LABEL[genCategory],
          customRequirements: genReq,
          candidateName: selectedCv?.candidate_name ?? null,
          jdTitle: selectedCv ? jdMap.get(selectedCv.jd_id) ?? null : null,
          candidateMessage: incomingMsg,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi AI soạn trả lời");

      const created = addReply({
        category: genCategory,
        title: json.data.title || "Mẫu trả lời mới (AI)",
        body_template: json.data.body_template,
        previous_body: null,
      });
      setSelectedId(created.id);
      setStatusMsg("AI đã soạn xong tin nhắn theo yêu cầu của bạn & lưu vào Kho!");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Lỗi AI");
    } finally {
      setGenerating(false);
    }
  };

  const handleOptimize = async () => {
    if (!selectedReply || !editBody.trim()) return;
    setOptimizing(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/ai/optimize-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "reply",
          originalText: editBody,
          instruction: optInstruction,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi AI tối ưu");
      setOptimizedPreview(json.data.optimized_text);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Lỗi AI");
    } finally {
      setOptimizing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
            Kho Trả lời Ứng viên & AI Soạn theo Yêu cầu
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Lưu trữ mẫu trả lời, AI soạn tin nhắn theo tình huống thực tế, tự điền tên/vị trí ứng viên & AI Tối ưu hóa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const created = addReply({
              category: "custom",
              title: "Mẫu phản hồi mới (tự soạn)",
              body_template:
                "Chào {{ten_ung_vien}},\n\nCảm ơn bạn đã quan tâm vị trí {{vi_tri}}...",
              previous_body: null,
            });
            setSelectedId(created.id);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Thêm mẫu thủ công
        </button>
      </div>

      {/* AI Custom Reply Generator */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          AI Soạn tin nhắn trả lời theo yêu cầu riêng của bạn
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <select
            value={genCategory}
            onChange={(e) => setGenCategory(e.target.value as ReplyCategory)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>Nhóm: {v}</option>
            ))}
          </select>
          <select
            value={fillCvId}
            onChange={(e) => setFillCvId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            <option value="">Giữ biến tự điền ({"{{ten_ung_vien}}"})</option>
            {activeCvs.map((c) => (
              <option key={c.id} value={c.id}>
                Ứng viên: {c.candidate_name || c.cv_file_name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateReply}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? "AI đang soạn..." : "Soạn tin nhắn & Lưu Kho"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <textarea
            rows={2}
            value={genReq}
            onChange={(e) => setGenReq(e.target.value)}
            placeholder="Yêu cầu riêng của bạn (VD: Mời phỏng vấn thứ 5 lúc 14h online Google Meet, nhắc chuẩn bị giới thiệu dự án gần nhất...)"
            className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/60 dark:bg-zinc-900"
          />
          <textarea
            rows={2}
            value={incomingMsg}
            onChange={(e) => setIncomingMsg(e.target.value)}
            placeholder="(Tùy chọn) Dán tin nhắn ứng viên vừa nhắn để AI trả lời đúng ngữ cảnh..."
            className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/60 dark:bg-zinc-900"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_REPLY_REQS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setGenReq(chip)}
              className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-[#2563EB] dark:bg-zinc-800 dark:hover:bg-blue-950/50 text-slate-600 dark:text-zinc-300 cursor-pointer"
            >
              + {chip}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div className="text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 rounded-lg">
            {statusMsg}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5 max-h-[68vh] overflow-y-auto pr-1">
          {activeReplies.map((r) => {
            const active = selectedReply?.id === r.id;
            return (
              <div
                key={r.id}
                onClick={() => setSelectedId(r.id)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  active
                    ? "bg-blue-50/70 border-blue-400 dark:bg-blue-950/30 dark:border-blue-700"
                    : "bg-white dark:bg-[#111113] border-slate-200 dark:border-zinc-800 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100">
                    {r.title}
                  </div>
                  <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                    {CATEGORY_LABEL[r.category]}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400 line-clamp-2">
                  {r.body_template}
                </p>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5 space-y-4">
          {!selectedReply ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Chọn hoặc tạo mẫu trả lời mới.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="flex-1 min-w-[180px] font-semibold text-sm bg-transparent focus:outline-none text-slate-900 dark:text-zinc-100"
                  />
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ReplyCategory)}
                    className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(renderedMessage);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Đã Copy" : "Copy tin nhắn"}
                  </button>
                  {selectedReply.previous_body && (
                    <button
                      type="button"
                      onClick={() => {
                        const prev = selectedReply.previous_body!;
                        setEditBody(prev);
                        updateReply(selectedReply.id, {
                          body_template: prev,
                          previous_body: null,
                        });
                        setStatusMsg("Đã hoàn tác về bản trước khi AI tối ưu.");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-zinc-700 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Hoàn tác
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      updateReply(selectedReply.id, {
                        title: editTitle,
                        category: editCategory,
                        body_template: editBody,
                      });
                      setStatusMsg("Đã lưu mẫu trả lời!");
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2563EB] text-white cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      softDeleteReply(selectedReply.id);
                      setSelectedId(null);
                      setStatusMsg("Đã chuyển mẫu trả lời vào Thùng rác.");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Xóa
                  </button>
                </div>
              </div>

              <textarea
                rows={8}
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                className="w-full p-3.5 text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/70"
              />

              {selectedCv && (
                <div className="p-3.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
                    Xem trước cho ứng viên {selectedCv.candidate_name || selectedCv.cv_file_name}:
                  </div>
                  <pre className="text-xs whitespace-pre-wrap font-sans text-slate-800 dark:text-zinc-100">
                    {renderedMessage}
                  </pre>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                  <Wand2 className="w-3.5 h-3.5" /> AI Tối ưu hóa tin nhắn
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={optInstruction}
                    onChange={(e) => setOptInstruction(e.target.value)}
                    className="flex-1 min-w-[220px] px-3 py-1.5 text-xs rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-zinc-900"
                  />
                  <button
                    type="button"
                    disabled={optimizing}
                    onClick={handleOptimize}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer"
                  >
                    {optimizing ? "Đang tối ưu..." : "Tối ưu ngay"}
                  </button>
                </div>

                {optimizedPreview && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-indigo-200 dark:border-indigo-800">
                    <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                      <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Trước</div>
                      <pre className="text-xs whitespace-pre-wrap font-sans text-slate-600 dark:text-zinc-400">
                        {editBody}
                      </pre>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-300 dark:border-emerald-800 space-y-2">
                      <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                        Sau (AI Tối ưu)
                      </div>
                      <pre className="text-xs whitespace-pre-wrap font-sans text-slate-800 dark:text-zinc-100">
                        {optimizedPreview}
                      </pre>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateReply(selectedReply.id, {
                              previous_body: editBody,
                              body_template: optimizedPreview,
                            });
                            setEditBody(optimizedPreview);
                            setOptimizedPreview(null);
                            setStatusMsg("Đã áp dụng bản tối ưu!");
                          }}
                          className="px-3 py-1 rounded-lg text-xs font-medium bg-emerald-600 text-white cursor-pointer"
                        >
                          Áp dụng
                        </button>
                        <button
                          type="button"
                          onClick={() => setOptimizedPreview(null)}
                          className="px-3 py-1 rounded-lg text-xs border border-slate-200 dark:border-zinc-700 cursor-pointer"
                        >
                          Giữ bản cũ
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RepliesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải...</div>}>
      <RepliesInner />
    </Suspense>
  );
}
