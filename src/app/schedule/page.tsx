"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Phone,
  Plus,
  Trash2,
  Video,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";
import type { EventTone, MeetingType } from "@/lib/types";

const TONE_STYLES: Record<EventTone, string> = {
  lilac: "bg-[#EEDDFB] text-[#3B1D5E] dark:bg-purple-950/60 dark:text-purple-200",
  peach: "bg-[#FCE2DC] text-[#6B2618] dark:bg-orange-950/60 dark:text-orange-200",
  mint: "bg-[#DDF3C8] text-[#1D4B1E] dark:bg-emerald-950/60 dark:text-emerald-200",
  periwinkle: "bg-[#E4E6FA] text-[#282B6B] dark:bg-indigo-950/60 dark:text-indigo-200",
};

const MEETING_LABEL: Record<MeetingType, string> = {
  google_meet: "Google Meet",
  zoom: "Zoom",
  onsite: "Phỏng vấn trực tiếp",
  phone: "Gọi điện sơ vấn",
};

export default function SchedulePage() {
  const { events, cvs, jds, addEvent, updateEvent, deleteEvent } = useWorkspace();
  const activeCvs = useMemo(() => cvs.filter((c) => !c.deleted_at), [cvs]);
  const activeJds = useMemo(() => jds.filter((j) => !j.deleted_at), [jds]);

  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [showAllDates, setShowAllDates] = useState(true);

  // Create form
  const [cvId, setCvId] = useState("");
  const [title, setTitle] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("10:45");
  const [meetingType, setMeetingType] = useState<MeetingType>("google_meet");
  const [meetingLink, setMeetingLink] = useState("");
  const [colorTone, setColorTone] = useState<EventTone>("lilac");
  const [notes, setNotes] = useState("");

  const visibleEvents = useMemo(() => {
    return events
      .filter((e) => (showAllDates ? true : e.date === selectedDate))
      .sort((a, b) =>
        `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`)
      );
  }, [events, showAllDates, selectedDate]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !candidateName.trim()) return;
    const chosenCv = activeCvs.find((c) => c.id === cvId);
    addEvent({
      cv_id: chosenCv?.id ?? null,
      jd_id: chosenCv?.jd_id ?? null,
      title: title.trim(),
      candidate_name: candidateName.trim(),
      date,
      start_time: startTime,
      end_time: endTime,
      meeting_type: meetingType,
      meeting_link: meetingLink.trim() || null,
      color_tone: colorTone,
      status: "scheduled",
      notes: notes.trim() || null,
    });
    setTitle("");
    setCandidateName("");
    setMeetingLink("");
    setNotes("");
    setCvId("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
            Lịch & Thời gian Tuyển dụng
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Quản lý lịch phỏng vấn ứng viên, hẹn trao đổi đối tác & theo dõi hạn chót (Deadline) của từng JD.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllDates(true)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
              showAllDates
                ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                : "bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700"
            }`}
          >
            Tất cả lịch ({events.length})
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setShowAllDates(false);
            }}
            className="px-3 py-1.5 rounded-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Timeline */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-4">
            <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
              <CalendarClock className="w-4 h-4 text-[#6C63FF]" />
              Dòng thời gian phỏng vấn & lịch hẹn
            </div>

            {visibleEvents.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Không có lịch hẹn nào trong ngày đã chọn.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleEvents.map((evt) => (
                  <div key={evt.id} className="flex items-start gap-3">
                    <div className="w-20 shrink-0 pt-2 text-right">
                      <div className="text-xs font-bold text-[#111111] dark:text-zinc-200 tabular-nums">
                        {evt.start_time}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(evt.date).toLocaleDateString("vi-VN")}
                      </div>
                    </div>

                    <div
                      className={`flex-1 p-4 rounded-2xl space-y-2 ${TONE_STYLES[evt.color_tone]} ${
                        evt.status === "done" ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm">{evt.title}</div>
                          <div className="text-xs opacity-85">
                            {evt.candidate_name} • {evt.start_time} – {evt.end_time} ({MEETING_LABEL[evt.meeting_type]})
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {evt.meeting_link && (
                            <a
                              href={evt.meeting_link}
                              target="_blank"
                              rel="noreferrer"
                              className="w-7 h-7 rounded-full bg-white/80 dark:bg-black/25 flex items-center justify-center"
                              title="Mở link họp"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              updateEvent(evt.id, {
                                status: evt.status === "done" ? "scheduled" : "done",
                              })
                            }
                            className="w-7 h-7 rounded-full bg-white/80 dark:bg-black/25 flex items-center justify-center cursor-pointer"
                            title="Đánh dấu hoàn thành"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteEvent(evt.id)}
                            className="w-7 h-7 rounded-full bg-white/80 dark:bg-black/25 flex items-center justify-center cursor-pointer"
                            title="Xóa lịch"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {evt.notes && (
                        <p className="text-xs opacity-80">{evt.notes}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* JD Deadlines */}
          <div className="rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-3">
            <h2 className="font-bold text-base text-[#111111] dark:text-zinc-100">
              Mốc hạn tuyển dụng (JD Deadlines)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeJds.map((jd) => (
                <div
                  key={jd.id}
                  className="p-3.5 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-xs truncate">{jd.title}</div>
                    <div className="text-[11px] text-slate-500">
                      Cần tuyển: {jd.headcount ?? 1} • {jd.location}
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6] text-[11px] font-semibold">
                    {jd.deadline
                      ? new Date(jd.deadline).toLocaleDateString("vi-VN")
                      : "Chưa đặt"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Add Interview Event Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 space-y-3.5 h-fit"
        >
          <div className="flex items-center gap-2 font-bold text-base text-[#111111] dark:text-zinc-100">
            <Plus className="w-4 h-4 text-[#6C63FF]" />
            Đặt lịch phỏng vấn / Hẹn mới
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Chọn nhanh từ Kho CV (tùy chọn)</label>
              <select
                value={cvId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCvId(id);
                  const cv = activeCvs.find((c) => c.id === id);
                  if (cv) {
                    setCandidateName(cv.candidate_name || cv.cv_file_name);
                    const jd = activeJds.find((j) => j.id === cv.jd_id);
                    setTitle(`Phỏng vấn — ${jd?.title || "Ứng viên"}`);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <option value="">-- Tự nhập hoặc chọn ứng viên --</option>
                {activeCvs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.applicant_code || "UV"} — {c.candidate_name || c.cv_file_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Tên cuộc hẹn / Vòng phỏng vấn *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Phỏng vấn kỹ thuật vòng 1"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Ứng viên / Người tham gia *</label>
              <input
                required
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="VD: Nguyễn Minh Tuấn"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-slate-500 mb-1">Ngày</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Bắt đầu</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Kết thúc</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 mb-1">Hình thức</label>
                <select
                  value={meetingType}
                  onChange={(e) => setMeetingType(e.target.value as MeetingType)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  {Object.entries(MEETING_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Màu thẻ lịch</label>
                <select
                  value={colorTone}
                  onChange={(e) => setColorTone(e.target.value as EventTone)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="lilac">Tím Pastel (Lilac)</option>
                  <option value="peach">Cam Đào (Peach)</option>
                  <option value="mint">Xanh Bạc Hà (Mint)</option>
                  <option value="periwinkle">Xanh Tím (Periwinkle)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Link Google Meet / Zoom (tùy chọn)</label>
              <div className="relative">
                <input
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                {meetingType === "phone" ? (
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                ) : (
                  <Video className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                )}
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Ghi chú chuẩn bị</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Câu hỏi cần xoáy, người cùng phỏng vấn..."
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#111111] dark:bg-[#6C63FF] hover:opacity-90 text-white font-semibold cursor-pointer"
            >
              Lưu vào Lịch tuyển dụng
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
