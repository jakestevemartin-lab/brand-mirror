-- Read-only database contract tests. Run through the database query tool.
-- Each row is a separate test; every passed value must be true.
WITH owned(table_name, commands) AS (
  VALUES ('social_accounts', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('brand', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('scrapes', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('gap_reports', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('weeks', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('posts', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('memory_events', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('feedback', ARRAY['SELECT','INSERT']),
    ('usage_events', ARRAY['SELECT'])
), tests AS (
  SELECT table_name || ': RLS enabled' AS rule,
    EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = table_name AND c.relrowsecurity) AS passed
  FROM owned
  UNION ALL
  SELECT table_name || ': no anonymous or destructive authenticated grants',
    NOT has_table_privilege('anon', 'public.' || table_name, 'SELECT')
    AND NOT has_table_privilege('anon', 'public.' || table_name, 'INSERT')
    AND NOT has_table_privilege('anon', 'public.' || table_name, 'UPDATE')
    AND NOT has_table_privilege('anon', 'public.' || table_name, 'DELETE')
    AND NOT has_table_privilege('authenticated', 'public.' || table_name, 'TRUNCATE')
    AND NOT has_table_privilege('authenticated', 'public.' || table_name, 'REFERENCES')
    AND NOT has_table_privilege('authenticated', 'public.' || table_name, 'TRIGGER')
  FROM owned
  UNION ALL
  SELECT table_name || ': exact permitted commands and own-row conditions',
    (SELECT array_agg(cmd::text ORDER BY cmd::text) FROM pg_policies
      WHERE schemaname = 'public' AND tablename = table_name) =
      ARRAY(SELECT unnest(commands) ORDER BY 1)
    AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = table_name
      AND (roles <> ARRAY['authenticated']::name[]
        OR (cmd IN ('SELECT','UPDATE','DELETE') AND (qual IS NULL OR qual NOT LIKE '%user_id%auth.uid()%'))
        OR (cmd IN ('INSERT','UPDATE') AND (with_check IS NULL OR with_check NOT LIKE '%user_id%auth.uid()%'))))
  FROM owned
  UNION ALL
  SELECT table_name || ': authenticated CRUD and service role grants',
    has_table_privilege('authenticated', 'public.' || table_name, 'SELECT')
    AND has_table_privilege('authenticated', 'public.' || table_name, 'INSERT')
    AND has_table_privilege('authenticated', 'public.' || table_name, 'UPDATE')
    AND has_table_privilege('authenticated', 'public.' || table_name, 'DELETE')
    AND has_table_privilege('service_role', 'public.' || table_name, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  FROM owned
  UNION ALL
  SELECT table_name || ': non-null owner with cascading profile reference',
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
      AND information_schema.columns.table_name = owned.table_name AND column_name = 'user_id' AND is_nullable = 'NO')
    AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = ('public.' || table_name)::regclass
      AND contype = 'f' AND confrelid = 'public.profiles'::regclass AND confdeltype = 'c'
      AND pg_get_constraintdef(oid) LIKE 'FOREIGN KEY (user_id)%')
  FROM owned
  UNION ALL
  SELECT table_name || ': user_id indexed', EXISTS (SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = table_name AND indexdef LIKE '%(user_id)%') FROM owned
  UNION ALL
  SELECT table_name || ': modification timestamp trigger', EXISTS (
    SELECT 1 FROM pg_trigger t WHERE t.tgrelid = ('public.' || table_name)::regclass
      AND NOT t.tgisinternal AND t.tgenabled = 'O'
      AND t.tgfoid = 'public.update_profiles_updated_at()'::regprocedure AND t.tgtype = 19)
  FROM (VALUES ('brand'), ('scrapes'), ('posts')) v(table_name)
  UNION ALL
  SELECT 'social_accounts: shared handles allowed', NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.social_accounts'::regclass AND contype = 'u')
    AND NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'social_accounts'
      AND indexdef LIKE 'CREATE UNIQUE%' AND indexdef LIKE '%handle%')
  UNION ALL
  SELECT 'social_accounts: platform values', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.social_accounts'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%ARRAY[''instagram''::text, ''linkedin''::text, ''youtube''::text]%')
  UNION ALL
  SELECT 'scrapes: status values', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.scrapes'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%ARRAY[''pending''::text, ''running''::text, ''done''::text, ''failed''::text]%')
  UNION ALL
  SELECT 'gap_reports: verdict values', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.gap_reports'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%ARRAY[''wide''::text, ''some''::text, ''none''::text, ''new''::text]%')
  UNION ALL
  SELECT 'posts: status values', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.posts'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%ARRAY[''ready''::text, ''posted''::text, ''skipped''::text]%')
  UNION ALL
  SELECT 'posts: week deletion cascades', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.posts'::regclass AND confrelid = 'public.weeks'::regclass
      AND contype = 'f' AND confdeltype = 'c')
  UNION ALL
  SELECT 'app_settings: server-only with RLS',
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.app_settings'::regclass)
    AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings')
    AND NOT has_table_privilege('authenticated', 'public.app_settings', 'SELECT')
    AND has_table_privilege('service_role', 'public.app_settings', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  UNION ALL
  SELECT 'app_settings: AI enabled boolean', EXISTS (SELECT 1 FROM public.app_settings
    WHERE key = 'ai_enabled' AND value = 'true'::jsonb)
  UNION ALL
  SELECT 'thumbnails: private bucket', EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'thumbnails' AND NOT public)
  UNION ALL
  SELECT 'thumbnails: exact owner-folder policies',
    (SELECT array_agg(cmd::text ORDER BY cmd::text) FROM pg_policies
      WHERE schemaname = 'storage' AND policyname LIKE 'thumbnails_%') = ARRAY['DELETE','INSERT','SELECT','UPDATE']
    AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'thumbnails_%'
      AND (roles <> ARRAY['authenticated']::name[]
        OR (cmd IN ('SELECT','UPDATE','DELETE') AND (qual IS NULL OR qual NOT LIKE '%thumbnails%foldername(name)%auth.uid()%'))
        OR (cmd IN ('INSERT','UPDATE') AND (with_check IS NULL OR with_check NOT LIKE '%thumbnails%foldername(name)%auth.uid()%'))))
)
SELECT rule, passed FROM tests ORDER BY rule;