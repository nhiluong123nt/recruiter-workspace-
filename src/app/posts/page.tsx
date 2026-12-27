"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useWorkspace } from "@/lib/store";
import { cleanTextForSocialCopy } from "@/lib/text-clean";
import type { PostAngle, SocialPlatform, SocialPost } from "@/lib/types";

const PLATFORM_LABEL: Record<SocialPlatform, string> = {
  threads: "Threads",
  facebook_wall: "Facebook Cá nhân",
  facebook_group: "Facebook Group",
  linkedin: "LinkedIn",
};

const ANGLE_LABEL: Record<PostAngle, string> = {
  balanced: "Cân bằng chuẩn SEO",
  salary: "Nhấn mạnh Lương & Phúc lợi",
  growth: "Nhấn mạnh Cơ hội phát triển",
  storytelling: "Kể chuyện (Storytelling)",
};

const QUICK_POST_REQS = [
  "Cần đi làm ngay trong tháng",
  "Không ghi mức lương cứng (ghi Thỏa thuận)",
  "Giọng văn tự nhiên, gần gũi Gen Z",
  "Kêu gọi gửi CV qua Inbox / Zalo",
  "Nhấn mạnh làm Hybrid / Linh hoạt",
];

interface SavedPostSample {
  id: string;
  name: string;
  content: string;
}

const POST_SAMPLES_KEY = "ai_recruiter_post_samples_v1";

export default function PostsPage() {
  const { jds, posts, matchesActiveWorkspace, addPost, updatePost, softDeletePost } =
    useWorkspace();
  const activeJds = useMemo(
    () => jds.filter((j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)),
    [jds, matchesActiveWorkspace]
  );
  const activePosts = useMemo(
    () =>
      posts.filter((p) => !p.deleted_at && matchesActiveWorkspace(p.workspace_id)),
    [posts, matchesActiveWorkspace]
  );

  // Generator state + custom requirements + reference sample
  const [genJdId, setGenJdId] = useState(activeJds[0]?.id ?? "");
  const [genPlatform, setGenPlatform] = useState<SocialPlatform>("threads");
  const [genAngle, setGenAngle] = useState<PostAngle>("storytelling");
  const [customReq, setCustomReq] = useState("");
  const [referenceSample, setReferenceSample] = useState("");
  const [sampleName, setSampleName] = useState("");
  const [savedSamples, setSavedSamples] = useState<SavedPostSample[]>([]);
  const [generating, setGenerating] = useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(POST_SAMPLES_KEY);
      if (raw) setSavedSamples(JSON.parse(raw) as SavedPostSample[]);
    } catch {
      // ignore
    }
  }, []);

  const persistSamples = (next: SavedPostSample[]) => {
    setSavedSamples(next);
    try {
      localStorage.setItem(POST_SAMPLES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSaveSample = () => {
    if (!referenceSample.trim()) return;
    const name =
      sampleName.trim() || `Mẫu bài #${savedSamples.length + 1}`;
    const next: SavedPostSample[] = [
      { id: `smp-${Date.now()}`, name, content: referenceSample.trim() },
      ...savedSamples,
    ];
    persistSamples(next);
    setSampleName("");
    setStatusMsg(`Đã lưu bài mẫu "${name}" để dùng lại cho các JD sau!`);
  };

  const handleDeleteSample = (id: string) => {
    persistSamples(savedSamples.filter((s) => s.id !== id));
  };

  // List filter
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState<string>("all");

  const filteredPosts = useMemo(() => {
    return activePosts.filter((p) => {
      if (platformFilter !== "all" && p.platform !== platformFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!`${p.title} ${p.content}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [activePosts, platformFilter, search]);

  // Selected post
  const [selectedId, setSelectedId] = useState<string | null>(
    activePosts[0]?.id ?? null
  );

  React.useEffect(() => {
    if (genJdId && !activeJds.some((j) => j.id === genJdId)) {
      setGenJdId(activeJds[0]?.id ?? "");
    } else if (!genJdId && activeJds[0]?.id) {
      setGenJdId(activeJds[0].id);
    }
  }, [activeJds, genJdId]);

  React.useEffect(() => {
    if (selectedId && !activePosts.some((p) => p.id === selectedId)) {
      setSelectedId(activePosts[0]?.id ?? null);
    }
  }, [activePosts, selectedId]);
  const selectedPost: SocialPost | null = useMemo(
    () =>
      filteredPosts.find((p) => p.id === selectedId) ?? filteredPosts[0] ?? null,
    [filteredPosts, selectedId]
  );

  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // AI Optimize Before/After
  const [optInstruction, setOptInstruction] = useState(
    "Viết cuốn hơn, câu mở đầu ấn tượng hơn và tối ưu tương tác"
  );
  const [optimizing, setOptimizing] = useState(false);
  const [optimizedPreview, setOptimizedPreview] = useState<string | null>(null);

  React.useEffect(() => {
    if (selectedPost) {
      setEditTitle(selectedPost.title);
      setEditContent(selectedPost.content);
      setOptimizedPreview(null);
    }
  }, [selectedPost?.id]);

  // Live SEO & Platform Algorithm Check
  const seoCheck = useMemo(() => {
    if (!selectedPost) return null;
    const chars = editContent.length;
    const hasRawLink = /https?:\/\//i.test(editContent);
    const warnings: string[] = [];
    if (
      (selectedPost.platform === "facebook_wall" ||
        selectedPost.platform === "facebook_group") &&
      hasRawLink
    ) {
      warnings.push(
        "Bài Facebook có chứa link trực tiếp (dễ bị bóp tương tác — nên để link ở comment đầu)."
      );
    }
    if (selectedPost.platform === "threads" && chars > 500) {
      warnings.push(
        `Threads tối ưu dưới 500 ký tự (hiện tại ${chars} ký tự — nên bấm AI Tối ưu để rút gọn).`
      );
    }
    return { chars, warnings };
  }, [editContent, selectedPost]);

  const handleGenerate = async () => {
    const jd = activeJds.find((j) => j.id === genJdId) ?? activeJds[0];
    if (!jd) {
      setStatusMsg("Bạn cần có ít nhất 1 JD trong Kho JD để AI viết bài.");
      return;
    }
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/ai/social-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jd,
          platform: genPlatform,
          angle: genAngle,
          customRequirements: customReq,
          referenceSample: referenceSample.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi sinh bài đăng");

      const created = addPost({
        jd_id: jd.id,
        title: json.data.title || `[${PLATFORM_LABEL[genPlatform]}] ${jd.title}`,
        platform: genPlatform,
        angle: genAngle,
        content: json.data.content,
        previous_content: null,
        hashtags: json.data.hashtags ?? [],
      });
      setSelectedId(created.id);
      setStatusMsg(
        jd.source_type === "external" && jd.is_blind
          ? "Đã tạo bài chuẩn SEO (áp dụng yêu cầu riêng & tự ẩn tên công ty đối tác)!"
          : "Đã tạo bài chuẩn SEO theo yêu cầu của bạn & lưu vào Kho!"
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Lỗi AI");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    const cleaned = cleanTextForSocialCopy(text);
    await navigator.clipboard.writeText(cleaned);
    setCopiedId(id);
    setStatusMsg("Đã copy bản sạch (tự loại bỏ ký tự Markdown *, ##) — sẵn sàng dán lên MXH!");
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleOptimize = async () => {
    if (!selectedPost || !editContent.trim()) return;
    setOptimizing(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/ai/optimize-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "post",
          originalText: editContent,
          instruction: optInstruction,
          platform: selectedPost.platform,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi AI tối ưu");
      setOptimizedPreview(json.data.optimized_text);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Lỗi AI tối ưu");
    } finally {
      setOptimizing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
            Kho Bài đăng MXH & AI Soạn chuẩn SEO
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Chọn JD + thêm yêu cầu riêng để AI viết bài chuẩn SEO, lưu kho mở copy bất kỳ lúc nào, kèm kiểm tra thuật toán & AI Tối ưu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const created = addPost({
              jd_id: activeJds[0]?.id ?? null,
              title: "Bài đăng mới (tự soạn)",
              platform: "facebook_wall",
              angle: "balanced",
              content: "",
              previous_content: null,
              hashtags: [],
            });
            setSelectedId(created.id);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tạo bài thủ công
        </button>
      </div>

      {/* AI Generator Bar with Custom Requirements */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          AI Soạn bài từ Kho JD (Chuẩn SEO + Yêu cầu riêng của bạn)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <select
            value={genJdId}
            onChange={(e) => setGenJdId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            {activeJds.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
          <select
            value={genPlatform}
            onChange={(e) => setGenPlatform(e.target.value as SocialPlatform)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            {Object.entries(PLATFORM_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select
            value={genAngle}
            onChange={(e) => setGenAngle(e.target.value as PostAngle)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            {Object.entries(ANGLE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? "AI đang soạn..." : "Soạn bài & Lưu Kho"}
          </button>
        </div>

        {/* Reference Sample Post (Soạn giống mẫu của bạn) */}
        <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/60 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">
              Bài đăng mẫu của bạn (dán mẫu bạn thích để AI viết GIỐNG HỆT bố cục, giọng văn &amp; icon)
            </span>
            {savedSamples.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {savedSamples.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-indigo-200 dark:border-indigo-800"
                  >
                    <button
                      type="button"
                      onClick={() => setReferenceSample(s.content)}
                      className="font-medium text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                    >
                      {s.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSample(s.id)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Xóa mẫu này"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <textarea
            rows={3}
            value={referenceSample}
            onChange={(e) => setReferenceSample(e.target.value)}
            placeholder="Dán 1 bài đăng tuyển dụng mẫu mà bạn ưng ý vào đây (để trống nếu muốn AI tự chọn bố cục)..."
            className="w-full p-2.5 text-xs rounded-lg border border-indigo-200/80 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={sampleName}
              onChange={(e) => setSampleName(e.target.value)}
              placeholder="Đặt tên mẫu để lưu dùng lại (VD: Mẫu FB Group LĐPT)..."
              className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            />
            <button
              type="button"
              disabled={!referenceSample.trim()}
              onClick={handleSaveSample}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Lưu làm mẫu
            </button>
            {referenceSample.trim() && (
              <button
                type="button"
                onClick={() => setReferenceSample("")}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs text-slate-500 cursor-pointer"
              >
                Xóa ô mẫu
              </button>
            )}
          </div>
        </div>

        {/* Custom requirements input + quick chips */}
        <div className="space-y-2">
          <textarea
            rows={2}
            value={customReq}
            onChange={(e) => setCustomReq(e.target.value)}
            placeholder="Thêm yêu cầu riêng cần có trong bài đăng (VD: Nhấn mạnh đi làm ngay, không yêu cầu tiếng Anh, gửi CV qua Zalo 090xxx, không để mức lương cứng...)"
            className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/60 dark:bg-zinc-900"
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_POST_REQS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() =>
                  setCustomReq((prev) =>
                    prev.trim() ? `${prev.trim()}; ${chip}` : chip
                  )
                }
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-[#2563EB] dark:bg-zinc-800 dark:hover:bg-blue-950/50 text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        {statusMsg && (
          <div className="text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 rounded-lg">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Saved Posts Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm bài đã lưu..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              <option value="all">Tất cả kênh</option>
              {Object.entries(PLATFORM_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
            {filteredPosts.map((p) => {
              const active = selectedPost?.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    active
                      ? "bg-blue-50/70 border-blue-400 dark:bg-blue-950/30 dark:border-blue-700"
                      : "bg-white dark:bg-[#111113] border-slate-200 dark:border-zinc-800 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100 line-clamp-1">
                      {p.title}
                    </div>
                    <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                      {PLATFORM_LABEL[p.platform]}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400 line-clamp-2">
                    {p.content || "(Trống)"}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-zinc-800 p-5 space-y-4">
          {!selectedPost ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Chọn hoặc tạo một bài đăng để xem, chỉnh sửa và tối ưu bằng AI.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3">
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="flex-1 min-w-[200px] font-semibold text-sm bg-transparent focus:outline-none text-slate-900 dark:text-zinc-100"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedPost.id, editContent)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-pointer"
                  >
                    {copiedId === selectedPost.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Đã Copy
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy đăng ngay
                      </>
                    )}
                  </button>
                  {selectedPost.previous_content && (
                    <button
                      type="button"
                      onClick={() => {
                        const prev = selectedPost.previous_content!;
                        setEditContent(prev);
                        updatePost(selectedPost.id, {
                          content: prev,
                          previous_content: null,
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
                      updatePost(selectedPost.id, {
                        title: editTitle,
                        content: editContent,
                      });
                      setStatusMsg("Đã lưu chỉnh sửa bài đăng!");
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2563EB] text-white cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      softDeletePost(selectedPost.id);
                      setSelectedId(null);
                      setStatusMsg("Đã chuyển bài đăng vào Thùng rác.");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Xóa
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="w-full p-3.5 text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/70"
              />

              {/* Post Publication Tracking (Lark ATS 4.4) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <select
                  value={selectedPost.post_status ?? "draft"}
                  onChange={(e) =>
                    updatePost(selectedPost.id, {
                      post_status: e.target.value as "draft" | "published" | "expired",
                    })
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="draft">Tình trạng: Bản nháp</option>
                  <option value="published">Tình trạng: Đã đăng</option>
                  <option value="expired">Tình trạng: Hết hạn</option>
                </select>
                <input
                  type="date"
                  value={selectedPost.published_at ?? ""}
                  onChange={(e) =>
                    updatePost(selectedPost.id, {
                      published_at: e.target.value || null,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  title="Ngày đăng thực tế"
                />
                <input
                  value={selectedPost.post_url ?? ""}
                  onChange={(e) =>
                    updatePost(selectedPost.id, {
                      post_url: e.target.value || null,
                    })
                  }
                  placeholder="Dán link bài đăng thực tế (FB/Threads/LinkedIn)..."
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>

              {/* Live SEO & Platform Algorithm Check */}
              {seoCheck && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-zinc-900 text-xs">
                  <span className="text-slate-500">
                    Độ dài: <strong>{seoCheck.chars}</strong> ký tự • Kênh:{" "}
                    <strong>{PLATFORM_LABEL[selectedPost.platform]}</strong>
                  </span>
                  {seoCheck.warnings.length === 0 ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Đạt chuẩn hiển thị nền tảng
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5" /> {seoCheck.warnings[0]}
                    </span>
                  )}
                </div>
              )}

              {/* AI Optimize Box */}
              <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                  <Wand2 className="w-3.5 h-3.5" /> AI Tối ưu hóa bài đăng
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={optInstruction}
                    onChange={(e) => setOptInstruction(e.target.value)}
                    placeholder="VD: Làm ngắn gọn hơn cho Threads, tăng hook mở đầu, thêm CTA..."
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
                      <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                        Bản hiện tại (Trước)
                      </div>
                      <pre className="text-xs whitespace-pre-wrap font-sans text-slate-600 dark:text-zinc-400">
                        {editContent}
                      </pre>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-300 dark:border-emerald-800 space-y-2">
                      <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                        Bản AI Tối ưu (Sau)
                      </div>
                      <pre className="text-xs whitespace-pre-wrap font-sans text-slate-800 dark:text-zinc-100">
                        {optimizedPreview}
                      </pre>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            updatePost(selectedPost.id, {
                              previous_content: editContent,
                              content: optimizedPreview,
                            });
                            setEditContent(optimizedPreview);
                            setOptimizedPreview(null);
                            setStatusMsg("Đã áp dụng bản tối ưu (có thể bấm Hoàn tác).");
                          }}
                          className="px-3 py-1 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                          Áp dụng bản này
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
