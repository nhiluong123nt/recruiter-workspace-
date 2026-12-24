-- =============================================================================
-- AI Recruiter Workspace — Initial PostgreSQL Schema (Supabase Free Tier)
-- Compliant with docs/architecture/05-data-architecture.md (v1.1)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Kho JD (jds)
CREATE TABLE IF NOT EXISTS public.jds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'internal' CHECK (source_type IN ('internal', 'external')),
  is_blind BOOLEAN NOT NULL DEFAULT FALSE,
  internal_company_name TEXT,
  internal_notes TEXT,
  public_company_alias TEXT,
  domain TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  experience_level TEXT NOT NULL DEFAULT '',
  salary_range TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('urgent', 'open', 'on_hold', 'closed')),
  content_json JSONB,
  content_markdown TEXT NOT NULL DEFAULT '',
  google_doc_id TEXT,
  google_doc_url TEXT,
  last_synced_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Thư mục lưu trữ CV riêng (cv_folders)
CREATE TABLE IF NOT EXISTS public.cv_folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  jd_id UUID REFERENCES public.jds(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#2563EB',
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Kho CV & Đánh giá CV (cv_evaluations)
-- Quy tắc Null Invariant: các trường ứng viên đều nullable (để trống nếu CV không ghi)
CREATE TABLE IF NOT EXISTS public.cv_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jd_id UUID NOT NULL REFERENCES public.jds(id) ON DELETE CASCADE,
  folder_id UUID REFERENCES public.cv_folders(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  candidate_name TEXT,
  birth_year INT,
  age INT,
  candidate_phone TEXT,
  candidate_email TEXT,
  living_location TEXT,
  expected_salary TEXT,
  candidate_source TEXT,
  experience_summary TEXT,
  cv_file_path TEXT,
  cv_file_name TEXT NOT NULL,
  verdict TEXT NOT NULL DEFAULT 'review' CHECK (verdict IN ('pass', 'fail', 'review')),
  match_score INT NOT NULL DEFAULT 0 CHECK (match_score >= 0 AND match_score <= 100),
  matched_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  red_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL DEFAULT '',
  suggested_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'contacted', 'interview', 'offer', 'hired', 'rejected')),
  recruiter_notes TEXT,
  archived_at TIMESTAMPTZ,
  archive_reason TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Kho Bài đăng MXH (social_posts)
CREATE TABLE IF NOT EXISTS public.social_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jd_id UUID REFERENCES public.jds(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('threads', 'facebook_wall', 'facebook_group', 'linkedin')),
  angle TEXT NOT NULL DEFAULT 'balanced' CHECK (angle IN ('balanced', 'salary', 'growth', 'storytelling')),
  content TEXT NOT NULL,
  previous_content TEXT,
  hashtags TEXT[] NOT NULL DEFAULT '{}',
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Kho Mẫu & Tin nhắn Trả lời Ứng viên (reply_templates)
CREATE TABLE IF NOT EXISTS public.reply_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'custom' CHECK (category IN ('invite', 'reject', 'offer', 'followup', 'qa', 'custom')),
  title TEXT NOT NULL,
  body_template TEXT NOT NULL,
  previous_body TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Bảng chờ sẵn cho Release 2 (Poster Studio & Brand Kits)
CREATE TABLE IF NOT EXISTS public.brand_kits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  logo_path TEXT,
  primary_color TEXT NOT NULL DEFAULT '#2563EB',
  secondary_color TEXT NOT NULL DEFAULT '#0F172A',
  font_family TEXT NOT NULL DEFAULT 'Plus Jakarta Sans',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.poster_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jd_id UUID NOT NULL REFERENCES public.jds(id) ON DELETE CASCADE,
  brand_kit_id UUID REFERENCES public.brand_kits(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  template_key TEXT NOT NULL DEFAULT 'modern-clean',
  aspect_ratio TEXT NOT NULL DEFAULT '1:1' CHECK (aspect_ratio IN ('1:1', '4:5', '9:16')),
  canvas_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- Indexes (Tối ưu bộ lọc đa chiều < 15ms)
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_jds_filter
  ON public.jds (user_id, deleted_at, status, source_type, domain, industry, location, experience_level);

CREATE INDEX IF NOT EXISTS idx_cvs_filter
  ON public.cv_evaluations (user_id, deleted_at, jd_id, folder_id, verdict, match_score, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_posts_owner
  ON public.social_posts (user_id, deleted_at, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_replies_owner
  ON public.reply_templates (user_id, deleted_at, created_at DESC);

-- =============================================================================
-- Row Level Security (Single-Owner Isolation)
-- =============================================================================
ALTER TABLE public.jds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cv_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cv_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reply_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_kits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poster_designs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner_all_jds" ON public.jds FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner_all_cv_folders" ON public.cv_folders FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner_all_cv_evaluations" ON public.cv_evaluations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner_all_social_posts" ON public.social_posts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner_all_reply_templates" ON public.reply_templates FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner_all_brand_kits" ON public.brand_kits FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner_all_poster_designs" ON public.poster_designs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
