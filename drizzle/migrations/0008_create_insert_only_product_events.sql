CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  props jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL PRIVILEGES ON TABLE public.events FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.events TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_insert_own ON public.events FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE INDEX events_user_id_idx ON public.events (user_id);
CREATE INDEX events_name_created_at_idx ON public.events (name, created_at);