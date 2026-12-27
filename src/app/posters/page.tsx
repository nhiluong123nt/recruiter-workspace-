"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Download,
  EyeOff,
  Image as ImageIcon,
  Palette,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { sanitizeJdForPublic } from "@/lib/ai/blind-jd";
import { useWorkspace } from "@/lib/store";

type AspectRatio = "1:1" | "4:5" | "9:16";
type PosterTemplate =
  | "dribbble_lavender"
  | "corporate_navy"
  | "dark_pro"
  | "warm_editorial";
type TitleScale = "sm" | "md" | "lg";
type CardAlign = "top" | "center" | "bottom";

interface SavedPosterPreset {
  id: string;
  name: string;
  templateKey: PosterTemplate;
  ratio: AspectRatio;
  customAccent: string;
  showSalary: boolean;
  badgeText: string;
  ctaText: string;
  titleScale: TitleScale;
  cardOpacity: number;
  cardAlign: CardAlign;
}

const POSTER_PRESETS_KEY = "ai_recruiter_poster_presets_v1";

const RATIO_DIMENSIONS: Record<
  AspectRatio,
  { w: number; h: number; label: string }
> = {
  "1:1": { w: 1080, h: 1080, label: "1:1 Vuông (FB / LinkedIn)" },
  "4:5": { w: 1080, h: 1350, label: "4:5 Dọc (Threads / IG)" },
  "9:16": { w: 1080, h: 1920, label: "9:16 Story / Reels" },
};

const TEMPLATES: Record<
  PosterTemplate,
  {
    name: string;
    bg: string;
    cardBg: string;
    cardRgb: string;
    accent: string;
    text: string;
    subtext: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  dribbble_lavender: {
    name: "Modern Lavender (Dribbble)",
    bg: "#ECEBFF",
    cardBg: "#FFFFFF",
    cardRgb: "255, 255, 255",
    accent: "#6C63FF",
    text: "#111111",
    subtext: "#475569",
    badgeBg: "#111111",
    badgeText: "#FFFFFF",
  },
  corporate_navy: {
    name: "Corporate Blue (Chuyên nghiệp)",
    bg: "#EFF6FF",
    cardBg: "#FFFFFF",
    cardRgb: "255, 255, 255",
    accent: "#2563EB",
    text: "#0F172A",
    subtext: "#475569",
    badgeBg: "#1E3A8A",
    badgeText: "#FFFFFF",
  },
  dark_pro: {
    name: "Dark Executive (Sang trọng)",
    bg: "#09090B",
    cardBg: "#18181B",
    cardRgb: "24, 24, 27",
    accent: "#818CF8",
    text: "#FAFAFA",
    subtext: "#A1A1AA",
    badgeBg: "#6C63FF",
    badgeText: "#FFFFFF",
  },
  warm_editorial: {
    name: "Warm Editorial (Tinh tế)",
    bg: "#FAF7F2",
    cardBg: "#FFFFFF",
    cardRgb: "255, 255, 255",
    accent: "#0F766E",
    text: "#1C1917",
    subtext: "#57534E",
    badgeBg: "#D97706",
    badgeText: "#FFFFFF",
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = "";
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

export default function PostersPage() {
  const { jds, matchesActiveWorkspace, activeProfile } = useWorkspace();
  const activeJds = useMemo(
    () =>
      jds.filter((j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)),
    [jds, matchesActiveWorkspace]
  );

  const [selectedJdId, setSelectedJdId] = useState(activeJds[0]?.id ?? "");
  const [templateKey, setTemplateKey] =
    useState<PosterTemplate>("dribbble_lavender");
  const [ratio, setRatio] = useState<AspectRatio>("1:1");
  const [customAccent, setCustomAccent] = useState<string>(
    TEMPLATES.dribbble_lavender.accent
  );
  const [showSalary, setShowSalary] = useState(true);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [bgImageDataUrl, setBgImageDataUrl] = useState<string | null>(null);
  const [cardOpacity, setCardOpacity] = useState<number>(92);
  const [titleScale, setTitleScale] = useState<TitleScale>("md");
  const [cardAlign, setCardAlign] = useState<CardAlign>("center");

  // Editable poster text fields
  const [badgeText, setBadgeText] = useState("WE ARE HIRING");
  const [companyLine, setCompanyLine] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [salaryText, setSalaryText] = useState("");
  const [locationExp, setLocationExp] = useState("");
  const [highlights, setHighlights] = useState(
    "• Môi trường chuyên nghiệp, phát triển nhanh\n• Thu nhập cạnh tranh & thưởng hiệu suất\n• Lộ trình thăng tiến rõ ràng"
  );
  const [ctaText, setCtaText] = useState(
    activeProfile?.apply_phone_zalo
      ? `Ứng tuyển ngay qua Zalo: ${activeProfile.apply_phone_zalo} hoặc Inbox!`
      : "Gửi CV ngay qua Inbox / Zalo hoặc Email tuyển dụng!"
  );

  // AI Poster Copy Writer + Reference Sample
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiSampleText, setAiSampleText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Saved Poster Presets
  const [presets, setPresets] = useState<SavedPosterPreset[]>([]);
  const [presetName, setPresetName] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(POSTER_PRESETS_KEY);
      if (raw) setPresets(JSON.parse(raw) as SavedPosterPreset[]);
    } catch {
      // ignore
    }
  }, []);

  const persistPresets = (next: SavedPosterPreset[]) => {
    setPresets(next);
    try {
      localStorage.setItem(POSTER_PRESETS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSavePreset = () => {
    const name = presetName.trim() || `Mẫu Poster #${presets.length + 1}`;
    const item: SavedPosterPreset = {
      id: `pst-${Date.now()}`,
      name,
      templateKey,
      ratio,
      customAccent,
      showSalary,
      badgeText,
      ctaText,
      titleScale,
      cardOpacity,
      cardAlign,
    };
    persistPresets([item, ...presets]);
    setPresetName("");
    setNotice(`Đã lưu cấu hình mẫu Poster "${name}"!`);
  };

  const applyPreset = (p: SavedPosterPreset) => {
    setTemplateKey(p.templateKey);
    setRatio(p.ratio);
    setCustomAccent(p.customAccent);
    setShowSalary(p.showSalary);
    setBadgeText(p.badgeText);
    setCtaText(p.ctaText);
    setTitleScale(p.titleScale);
    setCardOpacity(p.cardOpacity);
    setCardAlign(p.cardAlign);
    setNotice(`Đã áp dụng mẫu Poster "${p.name}".`);
  };

  const selectedJd = useMemo(
    () => activeJds.find((j) => j.id === selectedJdId) ?? activeJds[0] ?? null,
    [activeJds, selectedJdId]
  );

  const applyJdToPoster = (jdId: string) => {
    setSelectedJdId(jdId);
    const jd = activeJds.find((j) => j.id === jdId);
    if (!jd) return;
    const safe = sanitizeJdForPublic(jd);
    setCompanyLine(safe.company_display);
    setRoleTitle(safe.title);
    setSalaryText(safe.salary_range);
    setLocationExp(
      [safe.location, safe.experience_level].filter(Boolean).join("  •  ")
    );
    const bullets = safe.content_markdown
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.startsWith("-") || l.startsWith("•"))
      .slice(0, 4)
      .map((l) => `• ${l.replace(/^[-•]\s*/, "")}`);
    if (bullets.length > 0) {
      setHighlights(bullets.join("\n"));
    }
  };

  React.useEffect(() => {
    if (selectedJd) {
      applyJdToPoster(selectedJd.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedJd?.id]);

  const theme = TEMPLATES[templateKey];

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(String(reader.result));
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAiGeneratePosterCopy = async () => {
    if (!selectedJd) {
      setNotice("Bạn cần chọn 1 JD trước để AI soạn nội dung Poster.");
      return;
    }
    setAiLoading(true);
    setNotice(null);
    try {
      const contactHint = [
        activeProfile?.apply_phone_zalo
          ? `Zalo ${activeProfile.apply_phone_zalo}`
          : "",
        activeProfile?.apply_email ? `Email ${activeProfile.apply_email}` : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const res = await fetch("/api/ai/poster-copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jd: selectedJd,
          instruction: aiInstruction,
          referenceSample: aiSampleText,
          contactHint,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi AI soạn nội dung Poster");

      const d = json.data;
      if (d.badge_text) setBadgeText(d.badge_text);
      if (d.role_title) setRoleTitle(d.role_title);
      if (d.salary_text) setSalaryText(d.salary_text);
      if (d.location_exp) setLocationExp(d.location_exp);
      if (d.highlights) setHighlights(d.highlights);
      if (d.cta_text) setCtaText(d.cta_text);
      setNotice(
        "AI đã soạn gọn nội dung Poster theo đúng yêu cầu & mẫu của bạn — bạn có thể chỉnh tay thêm bên dưới rồi tải PNG!"
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Lỗi AI Poster");
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = RATIO_DIMENSIONS[ratio];
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 1. Background (Custom uploaded template image OR solid theme background)
    if (bgImageDataUrl) {
      await new Promise<void>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          drawCoverImage(ctx, img, w, h);
          resolve();
        };
        img.onerror = () => {
          ctx.fillStyle = theme.bg;
          ctx.fillRect(0, 0, w, h);
          resolve();
        };
        img.src = bgImageDataUrl;
      });
    } else {
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `${customAccent}22`;
      ctx.beginPath();
      ctx.arc(w - 110, 130, 220, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Inner Card with adjustable opacity & alignment
    const pad = 72;
    const cardW = w - pad * 2;
    const cardH = bgImageDataUrl ? Math.round(h * 0.78) : h - pad * 2;
    const cardY =
      cardAlign === "top"
        ? pad
        : cardAlign === "bottom"
        ? h - pad - cardH
        : Math.round((h - cardH) / 2);

    if (cardOpacity > 0) {
      drawRoundedRect(ctx, pad, cardY, cardW, cardH, 44);
      ctx.fillStyle = `rgba(${theme.cardRgb}, ${cardOpacity / 100})`;
      ctx.fill();
    }

    const left = pad + 64;
    const contentW = w - left * 2;
    let y = cardY + 92;

    // Top row: Badge + Logo
    ctx.font = "700 24px 'Plus Jakarta Sans', 'Inter', sans-serif";
    const badgeW = Math.min(
      contentW - 140,
      Math.max(220, ctx.measureText(badgeText.toUpperCase()).width + 64)
    );
    drawRoundedRect(ctx, left, y - 34, badgeW, 52, 26);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.fillText(badgeText.toUpperCase(), left + 30, y);

    if (logoDataUrl) {
      await new Promise<void>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          const maxH = 72;
          const scale = Math.min(180 / img.width, maxH / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, w - left - dw, y - 44, dw, dh);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = logoDataUrl;
      });
    }

    y += 74;

    // Company line
    ctx.fillStyle = customAccent;
    ctx.font = "600 28px 'Inter', sans-serif";
    y = wrapCanvasText(ctx, companyLine, left, y, contentW, 38, 2);
    y += 18;

    // Main Role Title
    const titlePx = titleScale === "sm" ? 50 : titleScale === "lg" ? 72 : 62;
    const titleLH = Math.round(titlePx * 1.22);
    ctx.fillStyle = theme.text;
    ctx.font = `700 ${titlePx}px 'Plus Jakarta Sans', 'Inter', sans-serif`;
    y = wrapCanvasText(
      ctx,
      roleTitle || "Vị trí tuyển dụng",
      left,
      y,
      contentW,
      titleLH,
      3
    );
    y += 22;

    // Salary pill + Location
    if (showSalary && salaryText.trim()) {
      const pillText = `Thu nhập: ${salaryText}`;
      ctx.font = "700 30px 'Inter', sans-serif";
      const tw = Math.min(contentW, ctx.measureText(pillText).width + 56);
      drawRoundedRect(ctx, left, y - 36, tw, 60, 30);
      ctx.fillStyle = customAccent;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(pillText, left + 28, y + 4);
      y += 66;
    }

    if (locationExp.trim()) {
      ctx.fillStyle = theme.subtext;
      ctx.font = "600 28px 'Inter', sans-serif";
      y = wrapCanvasText(ctx, locationExp, left, y + 8, contentW, 38, 2);
      y += 24;
    }

    // Divider
    ctx.fillStyle = `${customAccent}33`;
    ctx.fillRect(left, y, contentW, 3);
    y += 44;

    // Highlights bullets
    ctx.fillStyle = theme.text;
    ctx.font = "500 29px 'Inter', sans-serif";
    const lines = highlights.split("\n").filter((l) => l.trim());
    for (const line of lines.slice(0, 5)) {
      y = wrapCanvasText(ctx, line.trim(), left, y, contentW, 42, 2);
      y += 10;
    }

    // Bottom CTA bar
    const ctaH = 108;
    const ctaY = cardY + cardH - ctaH - 44;
    drawRoundedRect(ctx, left, ctaY, contentW, ctaH, 28);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.font = "600 27px 'Inter', sans-serif";
    wrapCanvasText(ctx, ctaText, left + 36, ctaY + 62, contentW - 72, 34, 2);

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `poster_${(roleTitle || "tuyendung").replace(/\s+/g, "_")}_${ratio.replace(":", "x")}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111111] dark:text-zinc-100">
            Poster Studio Tuyển dụng (Tùy biến theo Mẫu của bạn)
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Tải ảnh mẫu Poster của bạn làm nền, dùng AI viết gọn nội dung giống mẫu, lưu preset cá nhân và xuất PNG 1080px (có bảo vệ Blind JD).
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportPng}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111111] dark:bg-[#6C63FF] hover:opacity-90 text-white text-xs font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Tải ảnh PNG ({RATIO_DIMENSIONS[ratio].w}×{RATIO_DIMENSIONS[ratio].h})
        </button>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-2xl bg-[#ECEBFF] text-[#4338CA] text-xs font-medium">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Controls */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-4 text-xs">
          {/* 1. JD Selector */}
          <div>
            <label className="block font-semibold text-slate-600 dark:text-zinc-300 mb-1">
              1. Chọn JD từ Kho (tự đổ nội dung)
            </label>
            <select
              value={selectedJdId}
              onChange={(e) => applyJdToPoster(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              {activeJds.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} {j.is_blind ? "(Ẩn danh)" : ""}
                </option>
              ))}
            </select>
            {selectedJd?.source_type === "external" && selectedJd.is_blind && (
              <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-purple-700 dark:text-purple-300">
                <EyeOff className="w-3.5 h-3.5" /> Đang bật Blind JD — tự động ẩn tên công ty đối tác.
              </div>
            )}
          </div>

          {/* 2. AI Poster Copy Writer */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/60 space-y-2">
            <div className="font-semibold text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              AI Soạn &amp; Chỉnh chữ Poster theo ý bạn / theo mẫu bạn dán
            </div>
            <textarea
              rows={2}
              value={aiSampleText}
              onChange={(e) => setAiSampleText(e.target.value)}
              placeholder="Dán nội dung Poster mẫu bạn thích (tùy chọn — để AI viết giống phong cách đó)..."
              className="w-full p-2 rounded-xl border border-indigo-200/70 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            />
            <div className="flex gap-2">
              <input
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                placeholder="Yêu cầu chỉnh (VD: ngắn gọn, nhấn mạnh đi làm ngay, LĐPT...)"
                className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAiGeneratePosterCopy}
                className="px-3 py-1.5 rounded-xl bg-[#6C63FF] text-white font-semibold disabled:opacity-50 cursor-pointer shrink-0"
              >
                {aiLoading ? "Đang viết..." : "AI Soạn chữ"}
              </button>
            </div>
          </div>

          {/* 3. Custom Background Template + Logo + Theme */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                2. Tông màu khung
              </label>
              <select
                value={templateKey}
                onChange={(e) => {
                  const k = e.target.value as PosterTemplate;
                  setTemplateKey(k);
                  setCustomAccent(TEMPLATES[k].accent);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                {Object.entries(TEMPLATES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                3. Tỷ lệ khung hình
              </label>
              <select
                value={ratio}
                onChange={(e) => setRatio(e.target.value as AspectRatio)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                {Object.entries(RATIO_DIMENSIONS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold cursor-pointer">
                <Upload className="w-3 h-3" />
                {bgImageDataUrl ? "Đổi ảnh mẫu Poster" : "Tải ảnh mẫu Poster làm nền"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, setBgImageDataUrl)}
                  className="hidden"
                />
              </label>
              {bgImageDataUrl && (
                <button
                  type="button"
                  onClick={() => setBgImageDataUrl(null)}
                  className="inline-flex items-center gap-1 text-rose-600 font-medium cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Gỡ ảnh nền
                </button>
              )}
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-medium cursor-pointer">
                <Upload className="w-3 h-3" />
                {logoDataUrl ? "Đổi Logo" : "Tải Logo"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, setLogoDataUrl)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                <Palette className="w-3.5 h-3.5 text-[#6C63FF]" />
                Màu nhấn:
                <input
                  type="color"
                  value={customAccent}
                  onChange={(e) => setCustomAccent(e.target.value)}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSalary}
                  onChange={(e) => setShowSalary(e.target.checked)}
                />
                Hiện mức lương
              </label>
              <select
                value={titleScale}
                onChange={(e) => setTitleScale(e.target.value as TitleScale)}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
              >
                <option value="sm">Cỡ tiêu đề: Nhỏ</option>
                <option value="md">Cỡ tiêu đề: Vừa</option>
                <option value="lg">Cỡ tiêu đề: Lớn</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 items-center pt-1">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">
                  Độ đậm khung chữ: <strong>{cardOpacity}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cardOpacity}
                  onChange={(e) => setCardOpacity(Number(e.target.value))}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">Vị trí khung chữ</span>
                <select
                  value={cardAlign}
                  onChange={(e) => setCardAlign(e.target.value as CardAlign)}
                  className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                >
                  <option value="top">Canh trên</option>
                  <option value="center">Canh giữa</option>
                  <option value="bottom">Canh dưới</option>
                </select>
              </label>
            </div>
          </div>

          {/* 4. Save / Load User Presets */}
          <div className="p-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 space-y-2">
            <div className="flex gap-2">
              <input
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Đặt tên Mẫu Poster của bạn để lưu dùng lại..."
                className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-zinc-700 text-white font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Lưu mẫu
              </button>
            </div>
            {presets.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => applyPreset(p)}
                      className="font-semibold hover:text-[#6C63FF] cursor-pointer"
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persistPresets(presets.filter((x) => x.id !== p.id))
                      }
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 5. Editable Text Fields */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 mb-1">Nhãn góc trên</label>
                <input
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  Tên đơn vị hiển thị
                </label>
                <input
                  value={companyLine}
                  onChange={(e) => setCompanyLine(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Tiêu đề vị trí</label>
              <input
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 mb-1">Mức lương</label>
                <input
                  value={salaryText}
                  onChange={(e) => setSalaryText(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  Địa điểm &amp; Kinh nghiệm
                </label>
                <input
                  value={locationExp}
                  onChange={(e) => setLocationExp(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">
                Điểm nổi bật / Yêu cầu (mỗi dòng 1 ý)
              </label>
              <textarea
                rows={4}
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">
                Dòng kêu gọi ứng tuyển (CTA chân Poster)
              </label>
              <input
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
          </div>
        </div>

        {/* Right: Live Poster Preview */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-6 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-between mb-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ImageIcon className="w-4 h-4 text-[#6C63FF]" />
              Xem trước trực tiếp ({RATIO_DIMENSIONS[ratio].label})
            </span>
            <span>Xuất chuẩn nét 1080px PNG</span>
          </div>

          <div
            className={`w-full max-w-[460px] rounded-3xl p-6 shadow-md transition-all flex flex-col bg-cover bg-center ${
              cardAlign === "top"
                ? "justify-start"
                : cardAlign === "bottom"
                ? "justify-end"
                : "justify-center"
            }`}
            style={{
              backgroundColor: theme.bg,
              backgroundImage: bgImageDataUrl
                ? `url(${bgImageDataUrl})`
                : undefined,
              aspectRatio:
                ratio === "1:1" ? "1 / 1" : ratio === "4:5" ? "4 / 5" : "9 / 16",
            }}
          >
            <div
              className="rounded-2xl p-6 flex flex-col justify-between shadow-xs"
              style={{
                backgroundColor: `rgba(${theme.cardRgb}, ${cardOpacity / 100})`,
                minHeight: bgImageDataUrl ? "78%" : "100%",
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-3 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase"
                    style={{
                      backgroundColor: theme.badgeBg,
                      color: theme.badgeText,
                    }}
                  >
                    {badgeText}
                  </span>
                  {logoDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoDataUrl}
                      alt="Logo"
                      className="h-8 max-w-[100px] object-contain"
                    />
                  )}
                </div>

                <div
                  className="text-xs font-semibold pt-1"
                  style={{ color: customAccent }}
                >
                  {companyLine}
                </div>

                <h2
                  className={`font-bold leading-tight ${
                    titleScale === "sm"
                      ? "text-xl"
                      : titleScale === "lg"
                      ? "text-3xl"
                      : "text-2xl"
                  }`}
                  style={{ color: theme.text }}
                >
                  {roleTitle || "Vị trí tuyển dụng"}
                </h2>

                {showSalary && salaryText.trim() && (
                  <div
                    className="inline-block px-3.5 py-1.5 rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: customAccent }}
                  >
                    Thu nhập: {salaryText}
                  </div>
                )}

                {locationExp.trim() && (
                  <div
                    className="text-xs font-medium"
                    style={{ color: theme.subtext }}
                  >
                    {locationExp}
                  </div>
                )}

                <div
                  className="h-0.5 w-full rounded-full my-2"
                  style={{ backgroundColor: `${customAccent}33` }}
                />

                <div
                  className="space-y-1.5 text-xs leading-relaxed whitespace-pre-line"
                  style={{ color: theme.text }}
                >
                  {highlights}
                </div>
              </div>

              <div
                className="mt-4 px-4 py-3 rounded-2xl text-xs font-semibold text-center"
                style={{
                  backgroundColor: theme.badgeBg,
                  color: theme.badgeText,
                }}
              >
                {ctaText}
              </div>
            </div>
          </div>

          <canvas ref={canvasRef} className="hidden" />
        </div>
      </div>
    </div>
  );
}
