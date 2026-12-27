import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { requireOwnerApi } from "@/lib/security/server-guard";
import { cleanTextForSocialCopy } from "@/lib/text-clean";
import type {
  JdOutputSectionKey,
  JobDescription,
  RecruiterProfile,
} from "@/lib/types";

export interface PublicJdSnapshot {
  title: string;
  company_display: string;
  location: string;
  salary_range: string;
  experience_level: string;
  working_hours: string;
  content_markdown: string;
  benefits: string;
  apply_instruction: string;
  recruiter_name: string;
  apply_email: string;
  apply_phone_zalo: string;
  header_prefix: string;
  section_order: JdOutputSectionKey[];
  hidden_sections: JdOutputSectionKey[];
}

function slugifyVi(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
}

function makePublicSlug(title: string): string {
  const base = slugifyVi(title) || "tuyen-dung";
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base}-${rand}`;
}

async function getAuthedSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // Read-only cookie context in route handler
      },
    },
  });
}

export async function POST(req: Request) {
  const guard = await requireOwnerApi("public-jd", 30);
  if (guard) return guard;

  try {
    const supabase = await getAuthedSupabase();
    if (!supabase) {
      return NextResponse.json(
        {
          error:
            "Chức năng tạo Link JD công khai cần kết nối Supabase (đã bật sẵn trên bản web Vercel).",
        },
        { status: 400 }
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập lại để tạo Link JD." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      jd?: JobDescription;
      profile?: RecruiterProfile;
    };

    if (!body.jd || !body.jd.title?.trim() || !body.profile) {
      return NextResponse.json(
        { error: "Thiếu thông tin JD hoặc Cấu hình mẫu tuyển dụng." },
        { status: 400 }
      );
    }

    const jd = body.jd;
    const profile = body.profile;
    const companyDisplay =
      jd.internal_company_name?.trim() ||
      jd.public_company_alias?.trim() ||
      profile.recruiter_name?.trim() ||
      "Doanh nghiệp tuyển dụng";

    const rawHours = jd.working_hours?.trim()
      ? cleanTextForSocialCopy(jd.working_hours)
      : jd.source_type === "internal"
      ? profile.default_working_hours?.trim() || ""
      : "";
    const workingHoursClean = rawHours
      .replace(/^(?:giờ làm việc|thời gian làm việc)\s*:?\s*\n?/i, "")
      .trim();

    const defaultApplyByCat =
      jd.job_category === "labor" && profile.apply_instruction_labor?.trim()
        ? profile.apply_instruction_labor.trim()
        : profile.apply_instruction?.trim() || "";
    const finalApply = (jd.apply_instruction?.trim() || defaultApplyByCat).trim();

    // Link JD gửi riêng 1-1 cho ứng viên: hiện tên công ty thật, tuyệt đối KHÔNG lưu internal_notes / hoa hồng CTV
    const payload: PublicJdSnapshot = {
      title: jd.title.trim(),
      company_display: companyDisplay,
      location: jd.location?.trim() || "",
      salary_range: jd.salary_range?.trim() || "Thỏa thuận cạnh tranh",
      experience_level: jd.experience_level?.trim() || "",
      working_hours: workingHoursClean,
      content_markdown: cleanTextForSocialCopy(jd.content_markdown || ""),
      benefits: jd.benefits?.trim() ? cleanTextForSocialCopy(jd.benefits) : "",
      apply_instruction: finalApply,
      recruiter_name: profile.recruiter_name?.trim() || "Bộ phận Tuyển dụng",
      apply_email: profile.apply_email?.trim() || "",
      apply_phone_zalo: profile.apply_phone_zalo?.trim() || "",
      header_prefix: profile.jd_header_prefix?.trim() || "THÔNG TIN TUYỂN DỤNG",
      section_order:
        profile.jd_section_order && profile.jd_section_order.length > 0
          ? profile.jd_section_order
          : [
              "header_info",
              "responsibilities",
              "working_hours",
              "benefits",
              "apply_info",
            ],
      hidden_sections: profile.jd_hidden_sections ?? [],
    };

    const existingSlug =
      jd.public_share_slug && /^[a-z0-9-]{4,64}$/.test(jd.public_share_slug)
        ? jd.public_share_slug
        : null;
    const slug = existingSlug || makePublicSlug(jd.title);

    const { error } = await supabase.from("public_jds").upsert(
      {
        slug,
        user_id: user.id,
        jd_id: jd.id,
        payload,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "slug" }
    );

    if (error) {
      return NextResponse.json(
        {
          error:
            "Chưa tạo được link công khai. Hãy chắc chắn bạn đã chạy file SQL 003_public_jds.sql trên Supabase.",
        },
        { status: 500 }
      );
    }

    const origin = new URL(req.url).origin;
    return NextResponse.json({
      data: {
        slug,
        url: `${origin}/p/jd/${slug}`,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể tạo Link JD lúc này. Vui lòng thử lại sau." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const guard = await requireOwnerApi("public-jd-revoke", 30);
  if (guard) return guard;

  try {
    const supabase = await getAuthedSupabase();
    if (!supabase) {
      return NextResponse.json({ ok: true });
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập lại." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as { slug?: string };
    if (!body.slug || !/^[a-z0-9-]{4,64}$/.test(body.slug)) {
      return NextResponse.json({ error: "Slug link không hợp lệ." }, { status: 400 });
    }

    await supabase
      .from("public_jds")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("slug", body.slug)
      .eq("user_id", user.id);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Không thể thu hồi Link JD lúc này." },
      { status: 500 }
    );
  }
}
