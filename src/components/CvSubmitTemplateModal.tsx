"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, MessageSquareText, Send, X } from "lucide-react";
import {
  CTV_TEMPLATE_KIND_LABELS,
  fillCtvTemplate,
  PRESET_CTV_TEMPLATES,
} from "@/lib/ctv-templates";
import type {
  CtvSubmissionTemplate,
  CvEvaluation,
  JobDescription,
  WorkspaceEntity,
} from "@/lib/types";

interface CvSubmitTemplateModalProps {
  cv: CvEvaluation;
  jd: JobDescription | null;
  workspace: WorkspaceEntity | null;
  onMarkSubmitted?: () => void;
  onClose: () => void;
}

export function CvSubmitTemplateModal({
  cv,
  jd,
  workspace,
  onMarkSubmitted,
  onClose,
}: CvSubmitTemplateModalProps) {
  const templates: CtvSubmissionTemplate[] = useMemo(() => {
    const custom = workspace?.submission_templates ?? [];
    if (custom.length > 0) return custom;
    return PRESET_CTV_TEMPLATES.map((p, i) => ({
      ...p,
      id: `default-${i}`,
    }));
  }, [workspace]);

  // Auto-pick best matching template by job_code if available
  const initialTemplateId = useMemo(() => {
    if (jd?.job_code) {
      const code = jd.job_code.toLowerCase();
      const matched = templates.find((t) =>
        (t.job_code_tag ?? "").toLowerCase().includes(code)
      );
      if (matched) return matched.id;
    }
    return templates[0]?.id ?? "";
  }, [jd?.job_code, templates]);

  const [selectedTplId, setSelectedTplId] = useState(initialTemplateId);
  const [ngayPv, setNgayPv] = useState("");
  const [thoiGianNhanViec, setThoiGianNhanViec] = useState("Nhận việc ngay");
  const [diaDiem, setDiaDiem] = useState(jd?.location ?? "");
  const [lienHe, setLienHe] = useState(workspace?.admin_contact ?? "");
  const [copied, setCopied] = useState(false);
  const [markedSubmitted, setMarkedSubmitted] = useState(
    Boolean(cv.submitted_to_partner_at)
  );

  const selectedTpl =
    templates.find((t) => t.id === selectedTplId) ?? templates[0];

  const renderedText = useMemo(() => {
    if (!selectedTpl) return "";
    return fillCtvTemplate(selectedTpl.body, {
      cv,
      jd,
      workspace,
      templateKind: selectedTpl.kind,
      custom: {
        ngay_pv: ngayPv,
        thoi_gian_nhan_viec: thoiGianNhanViec,
        dia_diem: diaDiem,
        lien_he: lienHe,
      },
    });
  }, [selectedTpl, cv, jd, workspace, ngayPv, thoiGianNhanViec, diaDiem, lienHe]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(renderedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Send className="w-4 h-4 text-[#5B5CE6]" />
              Gửi UV theo mẫu yêu cầu — {cv.candidate_name || cv.cv_file_name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bên đối tác: <strong>{workspace?.name || "Mặc định"}</strong>
              {jd?.job_code ? ` • Mã Job: ${jd.job_code}` : ""}
              {workspace?.admin_contact ? ` • Liên hệ: ${workspace.admin_contact}` : ""}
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

        {/* Template selector pills */}
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
            <MessageSquareText className="w-3.5 h-3.5 text-[#5B5CE6]" />
            Chọn mẫu gửi của bên này:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((t) => {
              const active = t.id === selectedTpl?.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTplId(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {t.name}
                </button>
              );
            })}
          </div>
          {selectedTpl && (
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
              Loại: <strong>{CTV_TEMPLATE_KIND_LABELS[selectedTpl.kind]}</strong>
              {selectedTpl.channel ? ` • Gửi qua: ${selectedTpl.channel}` : ""}
            </div>
          )}
        </div>

        {/* Quick editable fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
              Ngày giờ hẹn PV (nếu có)
            </label>
            <input
              value={ngayPv}
              onChange={(e) => setNgayPv(e.target.value)}
              placeholder="VD: 9h00 ngày 28/12/2026"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
              Thời gian có thể nhận việc
            </label>
            <input
              value={thoiGianNhanViec}
              onChange={(e) => setThoiGianNhanViec(e.target.value)}
              placeholder="VD: Đi làm ngay / Sau 1 tuần"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
              Địa điểm PV / Làm việc
            </label>
            <input
              value={diaDiem}
              onChange={(e) => setDiaDiem(e.target.value)}
              placeholder="Địa điểm phỏng vấn..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
              Người liên hệ / Admin
            </label>
            <input
              value={lienHe}
              onChange={(e) => setLienHe(e.target.value)}
              placeholder="Tên & SĐT người liên hệ..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
        </div>

        {/* Rendered Preview */}
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
            Nội dung đã điền sẵn (sạch ký tự *, ## — dán thẳng Zalo / Email):
          </div>
          <textarea
            rows={10}
            readOnly
            value={renderedText}
            className="w-full p-3.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-sans leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
          {onMarkSubmitted ? (
            <button
              type="button"
              onClick={() => {
                onMarkSubmitted();
                setMarkedSubmitted(true);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                markedSubmitted
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300"
                  : "bg-[#ECEBFF] text-[#5B5CE6] hover:bg-[#6C63FF] hover:text-white"
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {markedSubmitted
                ? "Đã ghi nhận gửi đối tác"
                : "Đánh dấu đã gửi cho đối tác"}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-medium border border-slate-200 dark:border-zinc-700 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" /> Đã Copy — Dán gửi ngay!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Copy tin nhắn theo mẫu
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
