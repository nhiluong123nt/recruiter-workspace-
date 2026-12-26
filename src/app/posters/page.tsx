"use client";

import React, { useMemo, useRef, useState } from "react";
import { Download, EyeOff, Image as ImageIcon, Palette, Upload } from "lucide-react";
import { sanitizeJdForPublic } from "@/lib/ai/blind-jd";
import { useWorkspace } from "@/lib/store";

type AspectRatio = "1:1" | "4:5" | "9:16";
type PosterTemplate = "dribbble_lavender" | "corporate_navy" | "dark_pro" | "warm_editorial";

const RATIO_DIMENSIONS: Record<AspectRatio, { w: number; h: number; label: string }> = {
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

export default function PostersPage() {
  const { jds, matchesActiveWorkspace } = useWorkspace();
  const activeJds = useMemo(
    () => jds.filter((j) => !j.deleted_at && matchesActiveWorkspace(j.workspace_id)),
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
    "Gửi CV ngay qua Inbox / Zalo hoặc Email tuyển dụng!"
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);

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
    if (selectedJd && !roleTitle) {
      applyJdToPoster(selectedJd.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedJd?.id]);

  const theme = TEMPLATES[templateKey];

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setLogoDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleExportPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = RATIO_DIMENSIONS[ratio];
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, w, h);

    // Decorative soft circle accent
    ctx.fillStyle = `${customAccent}22`;
    ctx.beginPath();
    ctx.arc(w - 110, 130, 220, 0, Math.PI * 2);
    ctx.fill();

    // Inner Card
    const pad = 72;
    drawRoundedRect(ctx, pad, pad, w - pad * 2, h - pad * 2, 44);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();

    const left = pad + 64;
    const contentW = w - left * 2;
    let y = pad + 92;

    // Top row: Badge + Logo
    drawRoundedRect(ctx, left, y - 34, 260, 52, 26);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.font = "700 24px 'Plus Jakarta Sans', 'Inter', sans-serif";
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
    ctx.fillStyle = theme.text;
    ctx.font = "700 62px 'Plus Jakarta Sans', 'Inter', sans-serif";
    y = wrapCanvasText(ctx, roleTitle || "Vị trí tuyển dụng", left, y, contentW, 76, 3);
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
      y += 28;
    }

    // Divider
    ctx.fillStyle = `${customAccent}33`;
    ctx.fillRect(left, y, contentW, 3);
    y += 48;

    // Highlights bullets
    ctx.fillStyle = theme.text;
    ctx.font = "500 30px 'Inter', sans-serif";
    const lines = highlights.split("\n").filter((l) => l.trim());
    for (const line of lines.slice(0, 5)) {
      y = wrapCanvasText(ctx, line.trim(), left, y, contentW, 44, 2);
      y += 12;
    }

    // Bottom CTA bar
    const ctaH = 112;
    const ctaY = h - pad - ctaH - 48;
    drawRoundedRect(ctx, left, ctaY, contentW, ctaH, 28);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.font = "600 28px 'Inter', sans-serif";
    wrapCanvasText(ctx, ctaText, left + 36, ctaY + 64, contentW - 72, 36, 2);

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
            Poster Studio Tuyển dụng
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Đổ dữ liệu tự động từ Kho JD (có bảo vệ Blind JD), chỉnh sửa trực tiếp theo ý bạn và tải ảnh PNG 1080px chuẩn từng nền tảng.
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Controls */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/70 dark:border-zinc-800 p-5 space-y-4 text-xs">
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

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                2. Mẫu giao diện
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
                  <option key={k} value={k}>{v.name}</option>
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
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F7F8FA] dark:bg-zinc-900">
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
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-medium cursor-pointer">
              <Upload className="w-3 h-3" />
              {logoDataUrl ? "Đổi Logo" : "Tải Logo"}
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>
          </div>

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
                <label className="block text-slate-500 mb-1">Tên đơn vị hiển thị</label>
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
                <label className="block text-slate-500 mb-1">Địa điểm & Kinh nghiệm</label>
                <input
                  value={locationExp}
                  onChange={(e) => setLocationExp(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Điểm nổi bật / Yêu cầu (mỗi dòng 1 ý)</label>
              <textarea
                rows={4}
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Dòng kêu gọi ứng tuyển (CTA chân Poster)</label>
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
            className="w-full max-w-[460px] rounded-3xl p-6 shadow-md transition-all flex flex-col"
            style={{
              backgroundColor: theme.bg,
              aspectRatio:
                ratio === "1:1" ? "1 / 1" : ratio === "4:5" ? "4 / 5" : "9 / 16",
            }}
          >
            <div
              className="flex-1 rounded-2xl p-6 flex flex-col justify-between shadow-xs"
              style={{ backgroundColor: theme.cardBg }}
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
                  className="text-2xl font-bold leading-tight"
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
