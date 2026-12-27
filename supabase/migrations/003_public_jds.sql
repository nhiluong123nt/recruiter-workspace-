-- 003_public_jds.sql
-- Public shareable JD links (https://<your-domain>/p/jd/<slug>)
-- Stores ONLY pre-sanitized public JD snapshots (NEVER internal_company_name, internal_notes, or CVs).

CREATE TABLE IF NOT EXISTS public.public_jds (
  slug TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  jd_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_jds_user_id ON public.public_jds(user_id);

ALTER TABLE public.public_jds ENABLE ROW LEVEL SECURITY;

-- Anyone with the link can read active public JDs
DROP POLICY IF EXISTS "Public read active JDs" ON public.public_jds;
CREATE POLICY "Public read active JDs"
  ON public.public_jds
  FOR SELECT
  USING (is_active = true);

-- Only the authenticated owner can create, update, or revoke their public JDs
DROP POLICY IF EXISTS "Owner manage public JDs" ON public.public_jds;
CREATE POLICY "Owner manage public JDs"
  ON public.public_jds
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
