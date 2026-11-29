CREATE TABLE public.social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('instagram', 'linkedin', 'youtube')),
  handle text NOT NULL,
  is_role_model boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_accounts TO authenticated;
GRANT ALL ON public.social_accounts TO service_role;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY social_accounts_select_own ON public.social_accounts FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY social_accounts_insert_own ON public.social_accounts FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY social_accounts_update_own ON public.social_accounts FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY social_accounts_delete_own ON public.social_accounts FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX social_accounts_user_id_idx ON public.social_accounts(user_id);

CREATE TABLE public.brand (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  call_conversation_id text,
  call_started_at timestamptz,
  call_completed_at timestamptz,
  updated_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.brand TO authenticated;
GRANT ALL ON public.brand TO service_role;
ALTER TABLE public.brand ENABLE ROW LEVEL SECURITY;
CREATE POLICY brand_select_own ON public.brand FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY brand_insert_own ON public.brand FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY brand_update_own ON public.brand FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY brand_delete_own ON public.brand FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
-- The primary key already indexes user_id.

CREATE TABLE public.scrapes (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'failed')),
  apify_run_id text,
  raw jsonb,
  summary jsonb,
  error text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scrapes TO authenticated;
GRANT ALL ON public.scrapes TO service_role;
ALTER TABLE public.scrapes ENABLE ROW LEVEL SECURITY;
CREATE POLICY scrapes_select_own ON public.scrapes FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY scrapes_insert_own ON public.scrapes FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY scrapes_update_own ON public.scrapes FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY scrapes_delete_own ON public.scrapes FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX scrapes_user_id_idx ON public.scrapes(user_id);

CREATE TABLE public.gap_reports (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  verdict text NOT NULL CHECK (verdict IN ('wide', 'some', 'none', 'new')),
  data jsonb NOT NULL,
  created_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gap_reports TO authenticated;
GRANT ALL ON public.gap_reports TO service_role;
ALTER TABLE public.gap_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY gap_reports_select_own ON public.gap_reports FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY gap_reports_insert_own ON public.gap_reports FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY gap_reports_update_own ON public.gap_reports FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY gap_reports_delete_own ON public.gap_reports FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX gap_reports_user_id_idx ON public.gap_reports(user_id);

CREATE TABLE public.weeks (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  created_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weeks TO authenticated;
GRANT ALL ON public.weeks TO service_role;
ALTER TABLE public.weeks ENABLE ROW LEVEL SECURITY;
CREATE POLICY weeks_select_own ON public.weeks FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY weeks_insert_own ON public.weeks FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY weeks_update_own ON public.weeks FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY weeks_delete_own ON public.weeks FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX weeks_user_id_idx ON public.weeks(user_id);

CREATE TABLE public.posts (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  week_id uuid NOT NULL REFERENCES public.weeks(id) ON DELETE CASCADE,
  position int NOT NULL,
  day text NOT NULL,
  platform text NOT NULL,
  format text NOT NULL,
  title text NOT NULL,
  topic text,
  point_of_view text,
  caption text,
  image_prompt text,
  reel_script text,
  status text NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'posted', 'skipped')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;
GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY posts_select_own ON public.posts FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY posts_insert_own ON public.posts FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY posts_update_own ON public.posts FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY posts_delete_own ON public.posts FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX posts_user_id_idx ON public.posts(user_id);

CREATE TABLE public.memory_events (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL,
  text text NOT NULL,
  created_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.memory_events TO authenticated;
GRANT ALL ON public.memory_events TO service_role;
ALTER TABLE public.memory_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY memory_events_select_own ON public.memory_events FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY memory_events_insert_own ON public.memory_events FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY memory_events_update_own ON public.memory_events FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY memory_events_delete_own ON public.memory_events FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX memory_events_user_id_idx ON public.memory_events(user_id);

CREATE TABLE public.feedback (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL,
  page text,
  created_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.feedback TO authenticated;
GRANT ALL ON public.feedback TO service_role;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY feedback_select_own ON public.feedback FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY feedback_insert_own ON public.feedback FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE INDEX feedback_user_id_idx ON public.feedback(user_id);

CREATE TABLE public.usage_events (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL,
  units numeric NOT NULL DEFAULT 1,
  created_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.usage_events TO authenticated;
GRANT ALL ON public.usage_events TO service_role;
ALTER TABLE public.usage_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY usage_events_select_own ON public.usage_events FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX usage_events_user_id_idx ON public.usage_events(user_id);

CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz DEFAULT now()
);
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.app_settings (key, value) VALUES ('ai_enabled', 'true'::jsonb);

CREATE TRIGGER update_brand_updated_at BEFORE UPDATE ON public.brand FOR EACH ROW EXECUTE FUNCTION public.update_profiles_updated_at();
CREATE TRIGGER update_scrapes_updated_at BEFORE UPDATE ON public.scrapes FOR EACH ROW EXECUTE FUNCTION public.update_profiles_updated_at();
CREATE TRIGGER update_posts_updated_at BEFORE UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.update_profiles_updated_at();

CREATE POLICY thumbnails_select_own ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'thumbnails' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY thumbnails_insert_own ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'thumbnails' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY thumbnails_update_own ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'thumbnails' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text) WITH CHECK (bucket_id = 'thumbnails' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY thumbnails_delete_own ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'thumbnails' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);