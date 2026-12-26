"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  MessageSquareText,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  CTV_TEMPLATE_KIND_LABELS,
  CTV_TEMPLATE_VARIABLES,
  PRESET_CTV_TEMPLATES,
} from "@/lib/ctv-templates";
import type {
  CtvSubmissionTemplate,
  CtvTemplateKind,
  WorkspaceEntity,
} from "@/lib/types";

interface CtvPlaybookModalProps {
  workspace: WorkspaceEntity;
  onClose: () => void;
  onSaveWorkspace: (patch: Partial<WorkspaceEntity>) => void;
  onSyncApplyInstruction?: (instruction: string) => void;
}

export function CtvPlaybookModal({
  workspace,
  onClose,
  onSaveWorkspace,
  onSyncApplyInstruction,
}: CtvPlaybookModalProps) {
  const [tab, setTab] = useState<"templates" | "playbook">("templates");
  const [playbook, setPlaybook] = useState(workspace.playbook ?? "");
  const [adminContact, setAdminContact] = useState(workspace.admin_contact ?? "");
  const [templates, setTemplates] = useState<CtvSubmissionTemplate[]>(
    workspace.submission_templates ?? []
  );
  const [aiLoading, setAiLoading] = useState(false);

  // Editing / adding template
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tplName, setTplName] = useState("");
  const [tplKind, setTplKind] = useState<CtvTemplateKind>("submit_cv");
  const [tplTag, setTplTag] = useState("");
  const [tplChannel, setTplChannel] = useState(workspace.admin_contact ?? "");
  const [tplBody, setTplBody] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTplName("");
    setTplKind("submit_cv");
    setTplTag("");
    setTplChannel(adminContact || "");
    setTplBody("");
  };

  const startEdit = (tpl: CtvSubmissionTemplate) => {
    setEditingId(tpl.id);
    setTplName(tpl.name);
    setTplKind(tpl.kind);
    setTplTag(tpl.job_code_tag ?? "");
    setTplChannel(tpl.channel ?? "");
    setTplBody(tpl.body);
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplBody.trim()) return;
    let next: CtvSubmissionTemplate[];
    if (editingId) {
      next = templates.map((t) =>
        t.id === editingId
          ? {
              ...t,
              name: tplName.trim(),
              kind: tplKind,
              job_code_tag: tplTag.trim() || null,
              channel: tplChannel.trim() || null,
              body: tplBody.trim(),
            }
          : t
      );
    } else {
      const created: CtvSubmissionTemplate = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: tplName.trim(),
        kind: tplKind,
        job_code_tag: tplTag.trim() || null,
        channel: tplChannel.trim() || null,
        body: tplBody.trim(),
      };
      next = [created, ...templates];
    }
    setTemplates(next);
    onSaveWorkspace({ submission_templates: next });
    resetForm();
    setNotice("Đã lưu mẫu gửi tin nhắn cho bên này!");
  };

  const handleDeleteTemplate = (id: string) => {
    const next = templates.filter((t) => t.id !== id);
    setTemplates(next);
    onSaveWorkspace({ submission_templates: next });
    if (editingId === id) resetForm();
  };

  const handleLoadPresets = () => {
    const existingNames = new Set(templates.map((t) => t.name.toLowerCase()));
    const toAdd: CtvSubmissionTemplate[] = PRESET_CTV_TEMPLATES.filter(
      (p) => !existingNames.has(p.name.toLowerCase())
    ).map((p, idx) => ({
      ...p,
      id: `tpl-preset-${Date.now()}-${idx}`,
      channel: adminContact.trim() || p.channel,
    }));
    if (toAdd.length === 0) {
      setNotice("Bộ mẫu chuẩn đã có sẵn trong danh sách.");
      return;
    }
    const next = [...templates, ...toAdd];
    setTemplates(next);
    onSaveWorkspace({ submission_templates: next });
    setNotice(`Đã nạp thêm ${toAdd.length} mẫu gửi chuẩn (VT1, VT2-3-5, VT4, LĐPT, Email PV)!`);
  };

  const handleSavePlaybook = () => {
    onSaveWorkspace({
      playbook: playbook.trim() || null,
      admin_contact: adminContact.trim() || null,
    });
    setNotice("Đã lưu Sổ tay & Liên hệ Admin!");
  };

  const handleAiReadPlaybook = async () => {
    if (!playbook.trim()) {
      setNotice("Chưa có nội dung Sổ tay. Hãy nhập file Excel của bên này hoặc dán hướng dẫn vào tab Sổ tay trước nhé!");
      setTab("playbook");
      return;
    }
    setAiLoading(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/parse-playbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: playbook,
          workspaceName: workspace.name,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không thể gọi AI lúc này.");
      const data = json.data as {
        admin_contact?: string | null;
        apply_instruction?: string | null;
        summary_playbook?: string;
        templates?: Omit<CtvSubmissionTemplate, "id">[];
        demo_mode?: boolean;
      };

      const nextTemplates = [...templates];
      let addedCount = 0;
      for (const tpl of data.templates ?? []) {
        const key = tpl.name.trim().toLowerCase();
        const idx = nextTemplates.findIndex(
          (t) => t.name.trim().toLowerCase() === key
        );
        if (idx >= 0) {
          nextTemplates[idx] = { ...nextTemplates[idx], ...tpl };
        } else {
          nextTemplates.push({
            ...tpl,
            id: `tpl-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          });
          addedCount += 1;
        }
      }

      const nextContact = data.admin_contact || adminContact;
      const nextPlaybook = data.summary_playbook || playbook;
      setTemplates(nextTemplates);
      setAdminContact(nextContact);
      setPlaybook(nextPlaybook);

      onSaveWorkspace({
        playbook: nextPlaybook,
        admin_contact: nextContact || null,
        submission_templates: nextTemplates,
      });
      if (data.apply_instruction && onSyncApplyInstruction) {
        onSyncApplyInstruction(data.apply_instruction);
      }

      setTab("templates");
      setNotice(
        data.demo_mode
          ? "Chưa cấu hình GEMINI_API_KEY trên Vercel nên AI đang ở chế độ Demo."
          : `AI đã đọc xong Sheet của [${workspace.name}]: tự tạo/cập nhật ${data.templates?.length ?? 0} mẫu gửi (+${addedCount} mới) và đồng bộ Yêu cầu gửi hồ sơ riêng cho bên này!`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Lỗi gọi AI đọc Sổ tay.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopy = async (tpl: CtvSubmissionTemplate) => {
    await navigator.clipboard.writeText(tpl.body);
    setCopiedId(tpl.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#5B5CE6]" />
              Sổ tay & Mẫu gửi theo yêu cầu — {workspace.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lưu riêng quy trình, liên hệ Admin & các mẫu tin nhắn/email gửi CV cho từng bên CTV.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode switch */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("templates")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                tab === "templates"
                  ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                  : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              Mẫu gửi theo yêu cầu ({templates.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("playbook")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                tab === "playbook"
                  ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                  : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Sổ tay Quy trình & Hoa hồng
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={aiLoading}
              onClick={handleAiReadPlaybook}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {aiLoading
                ? "AI đang đọc Sheet & tạo mẫu..."
                : "AI đọc Sổ tay → Tự tạo Cấu hình & Mẫu gửi"}
            </button>
            {tab === "templates" && (
              <button
                type="button"
                onClick={handleLoadPresets}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#ECEBFF] text-[#5B5CE6] hover:bg-[#6C63FF] hover:text-white transition-colors cursor-pointer"
              >
                Nạp bộ mẫu chuẩn
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-xs font-medium">
            {notice}
          </div>
        )}

        {tab === "templates" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Existing templates list */}
            <div className="lg:col-span-5 space-y-2 max-h-[55vh] overflow-y-auto pr-1">
              {templates.length === 0 ? (
                <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    Chưa có mẫu gửi riêng cho <strong>{workspace.name}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={handleLoadPresets}
                    className="px-3 py-1.5 rounded-full bg-[#5B5CE6] text-white text-xs font-semibold cursor-pointer"
                  >
                    + Nạp 7 mẫu chuẩn ngay
                  </button>
                </div>
              ) : (
                templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                      editingId === tpl.id
                        ? "border-[#5B5CE6] bg-[#ECEBFF]/40 dark:bg-indigo-950/30"
                        : "border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-zinc-100">
                          {tpl.name}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-[10px] font-medium">
                            {CTV_TEMPLATE_KIND_LABELS[tpl.kind]}
                          </span>
                          {tpl.job_code_tag && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-semibold">
                              {tpl.job_code_tag}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(tpl)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                          title="Copy mẫu gốc"
                        >
                          {copiedId === tpl.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(tpl)}
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-[11px] font-semibold cursor-pointer"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500 cursor-pointer"
                          title="Xóa mẫu"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {tpl.channel && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        Nơi gửi: {tpl.channel}
                      </div>
                    )}
                    <pre className="text-[11px] text-slate-600 dark:text-zinc-400 whitespace-pre-wrap line-clamp-3 font-sans">
                      {tpl.body}
                    </pre>
                  </div>
                ))
              )}
            </div>

            {/* Add / Edit Template Form */}
            <form
              onSubmit={handleSaveTemplate}
              className="lg:col-span-7 p-4 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                  {editingId ? "Chỉnh sửa mẫu gửi" : "Tạo mẫu gửi mới theo yêu cầu bên này"}
                </div>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-slate-500 hover:underline cursor-pointer"
                  >
                    + Tạo mẫu mới
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Tên mẫu (VD: Gửi CV mã VT1, Zalo hẹn PV...)"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  required
                />
                <select
                  value={tplKind}
                  onChange={(e) => setTplKind(e.target.value as CtvTemplateKind)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  {Object.entries(CTV_TEMPLATE_KIND_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <input
                  value={tplTag}
                  onChange={(e) => setTplTag(e.target.value)}
                  placeholder="Mã Job / Nhóm (VD: VT1, LĐPT, Văn phòng)"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
                <input
                  value={tplChannel}
                  onChange={(e) => setTplChannel(e.target.value)}
                  placeholder="Gửi qua đâu / CC mail (VD: Zalo 0375...)"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>

              {/* Clickable variable chips */}
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-500">
                  Bấm để chèn biến tự động điền từ CV:
                </div>
                <div className="flex flex-wrap gap-1">
                  {CTV_TEMPLATE_VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setTplBody((prev) => `${prev}${v.key}`)}
                      className="px-2 py-0.5 rounded-md bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#5B5CE6] text-[10px] font-medium cursor-pointer"
                    >
                      + {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={7}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                placeholder="Dán mẫu tin nhắn/email của bên CTV vào đây và thay các chỗ cần điền bằng biến {{ten_ung_vien}}, {{sdt}}..."
                className="w-full p-3 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-sans"
                required
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingId ? "Cập nhật mẫu" : "Lưu mẫu gửi"}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Liên hệ Admin / Zalo gửi CV / Email cần CC của {workspace.name}
              </label>
              <input
                value={adminContact}
                onChange={(e) => setAdminContact(e.target.value)}
                placeholder="VD: Zalo 0375.346.826 (Trạm HR Vui Vẻ) | CC mail: nomili.talent@gmail.com"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Sổ tay Quy trình làm việc, Hoa hồng, Bảo hành & Lưu ý lọc JD
              </label>
              <textarea
                rows={12}
                value={playbook}
                onChange={(e) => setPlaybook(e.target.value)}
                placeholder="Nội dung tự động gom từ các tab Hướng dẫn / FAQ của file Excel CTV (bạn có thể chỉnh sửa tự do)..."
                className="w-full p-3 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 font-sans leading-relaxed"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSavePlaybook}
                className="px-5 py-2 rounded-full bg-[#5B5CE6] hover:bg-[#4B4CD6] text-white text-xs font-semibold cursor-pointer"
              >
                Lưu Sổ tay & Liên hệ
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
