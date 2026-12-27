"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Plus,
  Trash2,
  Video,
} from "lucide-react";
import { safeHttpUrl } from "@/lib/safe-url";
import { useWorkspace } from "@/lib/store";
import type { EventTone, InterviewMode, OnlinePlatform } from "@/lib/types";

const TONE_STYLES: Record<EventTone, string> = {
  lilac: "bg-[#EEDDFB] text-[#3B1D5E] dark:bg-purple-950/60 dark:text-purple-200",
  peach: "bg-[#FCE2DC] text-[#6B2618] dark:bg-orange-950/60 dark:text-orange-200",
  mint: "bg-[#DDF3C8] text-[#1D4B1E] dark:bg-emerald-950/60 dark:text-emerald-200",
  periwinkle: "bg-[#E4E6FA] text-[#282B6B] dark:bg-indigo-950/60 dark:text-indigo-200",
};

const ONLINE_PLATFORM_LABEL: Record<OnlinePlatform, string> = {
  google_meet: "Google Meet",
  zoom: "Zoom",
  teams: "Microsoft Teams",
  zalo: "Zalo Call",
  other: "Nền tảng Online khác",
};

function formatIcsDateTime(dateStr: string, timeStr: string): string {
  const d = dateStr.replace(/-/g, "");
  const t = `${(timeStr || "09:00").replace(/:/g, "").slice(0, 4)}00`;
  return `${d}T${t}`;
}

function downloadEventIcs(evt: {
  id: string;
  title: string;
  candidate_name: string;
  date: string;
  start_time: string;
  end_time: string;
  mode?: InterviewMode;
  meeting_link: string | null;
  offline_location?: string | null;
  notes: string | null;
}) {
  const esc = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const location =
    evt.mode === "offline"
      ? evt.offline_location || "Phỏng vấn trực tiếp"
      : evt.meeting_link || "Phỏng vấn Online";
  const desc = [
    `Ứng viên: ${evt.candidate_name}`,
    evt.meeting_link ? `Link họp: ${evt.meeting_link}` : "",
    evt.notes ? `Ghi chú: ${evt.notes}` : "",
  ]
    .filter(Boolean)
    .join("\\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RecruitApp//Schedule//VI",
    "BEGIN:VEVENT",
    `UID:${evt.id}@recruitapp`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${formatIcsDateTime(evt.date, evt.start_time)}`,
    `DTEND:${formatIcsDateTime(evt.date, evt.end_time)}`,
    `SUMMARY:${esc(`${evt.title} - ${evt.candidate_name}`)}`,
    `LOCATION:${esc(location)}`,
    `DESCRIPTION:${esc(desc)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Nhắc lịch phỏng vấn sau 30 phút",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lich_pv_${evt.date}_${evt.candidate_name.replace(/\s+/g, "_")}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SchedulePage() {
  const {
    events,
    cvs,
    jds,
    matchesActiveWorkspace,
    activeWorkspaceLabel,
    addEvent,
    updateEvent,
    deleteEvent,
  } = useWorkspace();
  const activeCvs = useMemo(
    () => cvs.filter((c) => !c.deleted_at && matchesActiveWorkspace(c.workspace_id)),
    [cvs, matchesActiveWorkspace]
  );
  const activeJds = useMemo(
    () => jds.filter((j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)),
    [jds, matchesActiveWorkspace]
  );
  const scopedEvents = useMemo(
    () => events.filter((e) => matchesActiveWorkspace(e.workspace_id)),
    [events, matchesActiveWorkspace]
  );

  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [filterMode, setFilterMode] = useState<"all" | "date">("all");

  // Create form
  const [cvId, setCvId] = useState("");

  React.useEffect(() => {
    setCvId("");
  }, [matchesActiveWorkspace]);
  const [title, setTitle] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("10:45");
  const [mode, setMode] = useState<InterviewMode>("online");
  const [onlinePlatform, setOnlinePlatform] =
    useState<OnlinePlatform>("google_meet");
  const [meetingLink, setMeetingLink] = useState("");
  const [offlineLocation, setOfflineLocation] = useState("");
  const [colorTone, setColorTone] = useState<EventTone>("lilac");
  const [notes, setNotes] = useState("");

  const visibleEvents = useMemo(() => {
    return scopedEvents
      .filter((e) => (filterMode === "all" ? true : e.date === selectedDate))
      .sort((a, b) =>
        `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`)
      );
  }, [scopedEvents, filterMode, selectedDate]);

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
      mode,
      online_platform: mode === "online" ? onlinePlatform : undefined,
      meeting_type:
        mode === "offline"
          ? "onsite"
          : onlinePlatform === "zoom"
          ? "zoom"
          : "google_meet",
      meeting_link: mode === "online" ? meetingLink.trim() || null : null,
      offline_location: mode === "offline" ? offlineLocation.trim() || null : null,
      color_tone: colorTone,
      status: "scheduled",
      notes: notes.trim() || null,
    });
    setTitle("");
    setCandidateName("");
    setMeetingLink("");
    setOfflineLocation("");
    setNotes("");
    setCvId("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111111] dark:text-zinc-100 flex flex-wrap items-center gap-2">
            <span>Lịch Phỏng vấn & Thời gian</span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6]">
              {activeWorkspaceLabel}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Đặt lịch phỏng vấn Online (Google Meet / Zoom / Teams / Zalo + Link) hoặc Offline (địa chỉ trực tiếp) & theo dõi hạn tuyển JD.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
              filterMode === "all"
                ? "bg-[#111111] text-white dark:bg-[#6C63FF]"
                : "bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700"
            }`}
          >
            Tất cả lịch ({scopedEvents.length})
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setFilterMode("date");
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
              Danh sách lịch hẹn
            </div>

            {visibleEvents.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Không có lịch hẹn nào trong ngày đã chọn.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleEvents.map((evt) => {
                  const isOffline =
                    evt.mode === "offline" || evt.meeting_type === "onsite";
                  const platformText = isOffline
                    ? `Offline${evt.offline_location ? ` — ${evt.offline_location}` : ""}`
                    : `Online qua ${
                        evt.online_platform
                          ? ONLINE_PLATFORM_LABEL[evt.online_platform]
                          : evt.meeting_type === "zoom"
                          ? "Zoom"
                          : "Google Meet"
                      }`;

                  return (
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
                          <div className="space-y-0.5">
                            <div className="font-bold text-sm">{evt.title}</div>
                            <div className="text-xs opacity-90">
                              {evt.candidate_name} • {evt.start_time} – {evt.end_time}
                            </div>
                            <div className="text-xs font-medium inline-flex items-center gap-1 pt-0.5">
                              {isOffline ? (
                                <MapPin className="w-3.5 h-3.5" />
                              ) : (
                                <Video className="w-3.5 h-3.5" />
                              )}
                              <span>{platformText}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {!isOffline && safeHttpUrl(evt.meeting_link) && (
                              <a
                                href={safeHttpUrl(evt.meeting_link)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-full bg-white/85 dark:bg-black/30 text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <ExternalLink className="w-3 h-3" /> Link họp
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadEventIcs(evt)}
                              className="w-7 h-7 rounded-full bg-white/80 dark:bg-black/25 flex items-center justify-center cursor-pointer"
                              title="Tải file .ics thêm vào Google Calendar / Lịch iPhone (nhắc trước 30 phút)"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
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
                        {evt.notes && <p className="text-xs opacity-80">{evt.notes}</p>}
                      </div>
                    </div>
                  );
                })}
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
            Đặt lịch phỏng vấn mới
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
              <label className="block text-slate-500 mb-1">Tên vòng phỏng vấn / Cuộc hẹn *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Phỏng vấn chuyên môn vòng 1"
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

            {/* Online vs Offline selector */}
            <div>
              <label className="block text-slate-500 mb-1">Hình thức phỏng vấn</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("online")}
                  className={`py-2 rounded-xl font-semibold border cursor-pointer ${
                    mode === "online"
                      ? "bg-[#111111] text-white border-[#111111] dark:bg-[#6C63FF] dark:border-[#6C63FF]"
                      : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700"
                  }`}
                >
                  Online (Trực tuyến)
                </button>
                <button
                  type="button"
                  onClick={() => setMode("offline")}
                  className={`py-2 rounded-xl font-semibold border cursor-pointer ${
                    mode === "offline"
                      ? "bg-[#111111] text-white border-[#111111] dark:bg-[#6C63FF] dark:border-[#6C63FF]"
                      : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700"
                  }`}
                >
                  Offline (Trực tiếp)
                </button>
              </div>
            </div>

            {mode === "online" ? (
              <div className="space-y-2.5 p-3 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900">
                <div>
                  <label className="block text-slate-500 mb-1">Phỏng vấn Online qua nền tảng nào?</label>
                  <select
                    value={onlinePlatform}
                    onChange={(e) => setOnlinePlatform(e.target.value as OnlinePlatform)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    {Object.entries(ONLINE_PLATFORM_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Link phòng họp (Google Meet / Zoom / Teams...)</label>
                  <input
                    value={meetingLink}
                    onChange={(e) => setMeetingLink(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900">
                <label className="block text-slate-500 mb-1">Địa chỉ / Phòng phỏng vấn trực tiếp</label>
                <input
                  value={offlineLocation}
                  onChange={(e) => setOfflineLocation(e.target.value)}
                  placeholder="VD: Tầng 5, Tòa nhà ABC, Quận 1, TP. HCM"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            )}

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
              Lưu vào Lịch phỏng vấn
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
