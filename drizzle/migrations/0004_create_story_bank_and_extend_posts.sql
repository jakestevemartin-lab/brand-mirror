CREATE TABLE public.story_bank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('story', 'opinion', 'win', 'lesson', 'fact')),
  text text NOT NULL,
  source text NOT NULL DEFAULT 'call' CHECK (source IN ('call', 'question', 'edit')),
  created_at timestamptz DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.story_bank TO authenticated;
GRANT ALL ON public.story_bank TO service_role;

ALTER TABLE public.story_bank ENABLE ROW LEVEL SECURITY;

CREATE POLICY story_bank_select_own ON public.story_bank
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY story_bank_insert_own ON public.story_bank
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY story_bank_update_own ON public.story_bank
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY story_bank_delete_own ON public.story_bank
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE INDEX story_bank_user_id_idx ON public.story_bank(user_id);

ALTER TABLE public.posts ADD COLUMN pillar text;
ALTER TABLE public.posts ADD COLUMN play text;
ALTER TABLE public.posts ADD COLUMN why text;
ALTER TABLE public.posts ADD COLUMN story_question text;
ALTER TABLE public.posts ADD COLUMN story_answer text;

ALTER TABLE public.memory_events ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.posts ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.weeks ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.gap_reports ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.scrapes ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.feedback ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.usage_events ALTER COLUMN id SET DEFAULT gen_random_uuid();