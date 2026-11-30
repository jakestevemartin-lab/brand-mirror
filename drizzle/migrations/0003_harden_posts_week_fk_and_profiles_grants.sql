ALTER TABLE public.weeks
  ADD CONSTRAINT weeks_id_user_id_key UNIQUE (id, user_id);

ALTER TABLE public.posts
  DROP CONSTRAINT posts_week_id_fkey;

ALTER TABLE public.posts
  ADD CONSTRAINT posts_week_id_user_id_fkey
  FOREIGN KEY (week_id, user_id)
  REFERENCES public.weeks (id, user_id)
  ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS posts_week_id_user_id_idx
  ON public.posts (week_id, user_id);

REVOKE ALL ON TABLE public.profiles FROM anon;