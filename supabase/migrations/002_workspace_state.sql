-- =============================================================================
-- Migration 002: Permanent Cross-Device Cloud Sync (workspace_snapshots)
-- Chạy 1 lần duy nhất trong Supabase SQL Editor để lưu vĩnh viễn toàn bộ dữ liệu!
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.workspace_snapshots (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.workspace_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner_all_workspace_snapshots" ON public.workspace_snapshots;
CREATE POLICY "owner_all_workspace_snapshots"
  ON public.workspace_snapshots
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
