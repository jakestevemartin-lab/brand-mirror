REVOKE ALL ON public.social_accounts, public.brand, public.scrapes, public.gap_reports, public.weeks, public.posts, public.memory_events, public.feedback, public.usage_events, public.app_settings FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.social_accounts, public.brand, public.scrapes, public.gap_reports, public.weeks, public.posts, public.memory_events, public.feedback, public.usage_events FROM authenticated;
REVOKE ALL ON public.app_settings FROM authenticated;
