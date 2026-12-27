import React from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Briefcase,
  Building2,
  Clock,
  DollarSign,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import type { PublicJdSnapshot } from "@/app/api/public-jd/route";
import type { JdOutputSectionKey } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadPublicJd(slug: string): Promise<PublicJdSnapshot | null> {
  if (!/^[a-z0-9-]{4,64}$/.test(slug)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase
    .from("public_jds")
    .select("payload, is_active")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data?.payload) return null;
  return data.payload as PublicJdSnapshot;
}

function renderLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((line, i) => {
      const t = line.trim();
      if (!t) return <div key={i} className="h-2" />;
      return (
        <p key={i} className="text-sm text-slate-700 leading-relaxed">
          {t}
        </p>
      );
    });
}

export default async function PublicJdPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const jd = await loadPublicJd(slug);

  if (!jd) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#ECEBFF] text-[#5B5CE6] mx-auto flex items-center justify-center">
            <Briefcase className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Tin tuyển dụng đã đóng hoặc không tồn tại
          </h1>
          <p className="text-sm text-slate-500">
            Vị trí này có thể đã tuyển đủ hoặc liên kết đã được thu hồi. Bạn hãy liên hệ trực tiếp với người gửi tin để nhận các vị trí mới đang mở nhé!
          </p>
        </div>
      </div>
    );
  }

  const zaloDigits = jd.apply_phone_zalo.replace(/\D/g, "");
  const zaloHref = zaloDigits.length >= 9 ? `https://zalo.me/${zaloDigits}` : null;
  const mailHref = jd.apply_email
    ? `mailto:${jd.apply_email}?subject=${encodeURIComponent(`Ứng tuyển vị trí ${jd.title}`)}`
    : null;

  const order: JdOutputSectionKey[] =
    jd.section_order && jd.section_order.length > 0
      ? jd.section_order
      : ["header_info", "responsibilities", "working_hours", "benefits", "apply_info"];
  const hidden = new Set(jd.hidden_sections ?? []);

  const sectionNodes: Record<JdOutputSectionKey, React.ReactNode> = {
    header_info: (
      <header
        key="header_info"
        className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-4"
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECEBFF] text-[#5B5CE6] text-xs font-bold tracking-wide uppercase">
          <Sparkles className="w-3.5 h-3.5" />
          {jd.header_prefix}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
          {jd.title}
        </h1>
        <div className="flex flex-wrap gap-2.5 text-xs sm:text-sm text-slate-700">
          {jd.company_display && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 font-medium">
              <Building2 className="w-4 h-4 text-[#5B5CE6] shrink-0" />
              {jd.company_display}
            </span>
          )}
          {jd.salary_range && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-800 font-semibold">
              <DollarSign className="w-4 h-4 shrink-0" />
              {jd.salary_range}
            </span>
          )}
          {jd.experience_level && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 font-medium">
              <Briefcase className="w-4 h-4 text-[#5B5CE6] shrink-0" />
              {jd.experience_level}
            </span>
          )}
        </div>
        {jd.location && (
          <div className="flex items-start gap-2 text-sm text-slate-600 pt-1">
            <MapPin className="w-4 h-4 text-[#5B5CE6] shrink-0 mt-0.5" />
            <span>{jd.location}</span>
          </div>
        )}
      </header>
    ),
    responsibilities: jd.content_markdown ? (
      <section
        key="responsibilities"
        className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-7 shadow-sm space-y-3"
      >
        <h2 className="text-base font-bold text-slate-900 border-l-4 border-[#5B5CE6] pl-3">
          Mô tả công việc & Yêu cầu ứng viên
        </h2>
        <div className="space-y-1">{renderLines(jd.content_markdown)}</div>
      </section>
    ) : null,
    requirements: null,
    working_hours: jd.working_hours ? (
      <section
        key="working_hours"
        className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-7 shadow-sm space-y-3"
      >
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-l-4 border-[#5B5CE6] pl-3">
          <Clock className="w-4 h-4 text-[#5B5CE6]" />
          Thời gian làm việc
        </h2>
        <div className="space-y-1">{renderLines(jd.working_hours)}</div>
      </section>
    ) : null,
    benefits: jd.benefits ? (
      <section
        key="benefits"
        className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-7 shadow-sm space-y-3"
      >
        <h2 className="text-base font-bold text-slate-900 border-l-4 border-emerald-500 pl-3">
          Thu nhập, Đãi ngộ & Phúc lợi
        </h2>
        <div className="space-y-1">{renderLines(jd.benefits)}</div>
      </section>
    ) : null,
    apply_info: (
      <section
        key="apply_info"
        className="rounded-3xl bg-[#ECEBFF]/70 border border-[#D8D6FF] p-6 sm:p-7 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="text-base font-extrabold text-[#111111]">
            Cách thức ứng tuyển (Gửi Email hoặc Nhắn Zalo)
          </h2>
          <p className="text-xs text-slate-600">
            Phụ trách tuyển dụng: <strong>{jd.recruiter_name}</strong>
          </p>
        </div>

        {jd.apply_instruction && (
          <div className="p-3.5 rounded-2xl bg-white/90 border border-[#D8D6FF] text-sm text-slate-700 leading-relaxed">
            <strong className="text-[#5B5CE6]">Yêu cầu khi gửi hồ sơ:</strong>{" "}
            {jd.apply_instruction}
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-1">
          {zaloHref && (
            <a
              href={zaloHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#0068FF] hover:opacity-95 text-white text-sm font-bold shadow-sm transition-opacity"
            >
              <MessageCircle className="w-4 h-4" />
              Nhắn Zalo: {jd.apply_phone_zalo}
            </a>
          )}
          {mailHref && (
            <a
              href={mailHref}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#111111] hover:opacity-90 text-white text-sm font-bold shadow-sm transition-opacity"
            >
              <Mail className="w-4 h-4" />
              Gửi Email: {jd.apply_email}
            </a>
          )}
        </div>
      </section>
    ),
  };

  return (
    <main className="min-h-screen bg-[#F7F8FA] py-6 sm:py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        {order.filter((k) => !hidden.has(k)).map((k) => sectionNodes[k])}
      </div>
    </main>
  );
}
