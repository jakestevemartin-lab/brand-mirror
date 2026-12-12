-- Read-only database contract tests. Run through the database query tool.
-- Each row is a separate test; every passed value must be true.
WITH owned(table_name, commands) AS (
  VALUES ('social_accounts', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
    ('story_bank', ARRAY['SELECT','INSERT','UPDATE','DELETE']),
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
  SELECT 'posts: nullable jsonb details without default', EXISTS (
    SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'posts'
      AND column_name = 'details' AND data_type = 'jsonb' AND is_nullable = 'YES' AND column_default IS NULL)
  UNION ALL
  SELECT 'posts: week deletion cascades', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.posts'::regclass AND confrelid = 'public.weeks'::regclass
      AND contype = 'f' AND confdeltype = 'c')
  UNION ALL
  SELECT 'weeks: unique (id, user_id) constraint', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.weeks'::regclass AND contype = 'u'
      AND pg_get_constraintdef(oid) = 'UNIQUE (id, user_id)')
  UNION ALL
  SELECT 'posts: composite (week_id, user_id) foreign key to weeks',
    EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public.posts'::regclass AND confrelid = 'public.weeks'::regclass
        AND contype = 'f' AND confdeltype = 'c'
        AND pg_get_constraintdef(oid) = 'FOREIGN KEY (week_id, user_id) REFERENCES weeks(id, user_id) ON DELETE CASCADE')
    AND NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public.posts'::regclass AND confrelid = 'public.weeks'::regclass
        AND contype = 'f'
        AND pg_get_constraintdef(oid) <> 'FOREIGN KEY (week_id, user_id) REFERENCES weeks(id, user_id) ON DELETE CASCADE')
  UNION ALL
  SELECT 'story_bank: kind values', EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.story_bank'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%ARRAY[''story''::text, ''opinion''::text, ''win''::text, ''lesson''::text, ''fact''::text]%')
  UNION ALL
  SELECT 'story_bank: source values and call default',
    EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public.story_bank'::regclass AND contype = 'c'
        AND pg_get_constraintdef(oid) LIKE '%ARRAY[''call''::text, ''question''::text, ''edit''::text]%')
    AND EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'story_bank'
        AND column_name = 'source' AND is_nullable = 'NO' AND column_default = '''call''::text')
  UNION ALL
  SELECT 'story_bank: automatic id and creation timestamp',
    EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'story_bank'
        AND column_name = 'id' AND column_default = 'gen_random_uuid()')
    AND EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'story_bank'
        AND column_name = 'created_at' AND column_default = 'now()')
  UNION ALL
  SELECT 'profiles: no anonymous privileges',
    NOT has_table_privilege('anon', 'public.profiles', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.profiles', 'INSERT')
    AND NOT has_table_privilege('anon', 'public.profiles', 'UPDATE')
    AND NOT has_table_privilege('anon', 'public.profiles', 'DELETE')
    AND NOT has_table_privilege('anon', 'public.profiles', 'TRUNCATE')
    AND NOT has_table_privilege('anon', 'public.profiles', 'REFERENCES')
    AND NOT has_table_privilege('anon', 'public.profiles', 'TRIGGER')
  UNION ALL
  SELECT 'profiles: signup function has no public execute grant',
    NOT EXISTS (SELECT 1 FROM pg_proc p,
      LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
      WHERE p.oid = 'public.handle_new_user()'::regprocedure
        AND a.grantee = 0 AND a.privilege_type = 'EXECUTE')
  UNION ALL
  SELECT 'profiles: signup function not executable by app roles',
    NOT has_function_privilege('anon', 'public.handle_new_user()', 'EXECUTE')
    AND NOT has_function_privilege('authenticated', 'public.handle_new_user()', 'EXECUTE')
  UNION ALL
  SELECT 'profiles: enabled after-insert signup trigger retains definer execution',
    EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
      WHERE t.tgrelid = 'auth.users'::regclass
        AND t.tgfoid = 'public.handle_new_user()'::regprocedure
        AND NOT t.tgisinternal AND t.tgenabled = 'O' AND t.tgtype = 5
        AND p.prosecdef AND has_function_privilege(p.proowner, p.oid, 'EXECUTE'))
  UNION ALL
  SELECT 'public tables: RLS enabled and no anonymous CRUD',
    NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
        AND (NOT c.relrowsecurity
          OR has_table_privilege('anon', c.oid, 'SELECT')
          OR has_table_privilege('anon', c.oid, 'INSERT')
          OR has_table_privilege('anon', c.oid, 'UPDATE')
          OR has_table_privilege('anon', c.oid, 'DELETE'))
    )
  UNION ALL
  SELECT 'public tables: authenticated policies scoped to auth.uid()',
    NOT EXISTS (
      SELECT 1 FROM pg_policies p
      WHERE p.schemaname = 'public'
        AND ('authenticated' = ANY(p.roles) OR 'public' = ANY(p.roles))
        AND (
          (p.cmd IN ('ALL', 'SELECT', 'UPDATE', 'DELETE') AND (
            p.qual IS NULL OR NOT (
              CASE WHEN p.tablename = 'profiles'
                THEN (p.qual ~ 'auth\.uid\(\)\s*=\s*id\M' OR p.qual ~ '\mid\s*=\s*(\(\s*SELECT\s+)?auth\.uid\(\)')
                ELSE (p.qual ~ 'auth\.uid\(\)\s*=\s*user_id\M' OR p.qual ~ '\muser_id\s*=\s*(\(\s*SELECT\s+)?auth\.uid\(\)')
              END
            )
          ))
          OR (p.cmd IN ('ALL', 'INSERT', 'UPDATE') AND (
            COALESCE(p.with_check, CASE WHEN p.cmd = 'ALL' THEN p.qual END) IS NULL OR NOT (
              CASE WHEN p.tablename = 'profiles'
                THEN (COALESCE(p.with_check, CASE WHEN p.cmd = 'ALL' THEN p.qual END) ~ 'auth\.uid\(\)\s*=\s*id\M'
                  OR COALESCE(p.with_check, CASE WHEN p.cmd = 'ALL' THEN p.qual END) ~ '\mid\s*=\s*(\(\s*SELECT\s+)?auth\.uid\(\)')
                ELSE (COALESCE(p.with_check, CASE WHEN p.cmd = 'ALL' THEN p.qual END) ~ 'auth\.uid\(\)\s*=\s*user_id\M'
                  OR COALESCE(p.with_check, CASE WHEN p.cmd = 'ALL' THEN p.qual END) ~ '\muser_id\s*=\s*(\(\s*SELECT\s+)?auth\.uid\(\)')
              END
            )
          ))
        )
    )
  UNION ALL
  SELECT 'events: RLS enabled',
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.events'::regclass)
  UNION ALL
  SELECT 'events: authenticated INSERT only and no anonymous privileges',
    has_table_privilege('authenticated', 'public.events', 'INSERT')
    AND NOT EXISTS (SELECT 1 FROM unnest(ARRAY['SELECT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) privilege
      WHERE has_table_privilege('authenticated', 'public.events', privilege))
    AND NOT EXISTS (SELECT 1 FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) privilege
      WHERE has_table_privilege('anon', 'public.events', privilege))
    AND NOT EXISTS (SELECT 1 FROM information_schema.column_privileges
      WHERE table_schema = 'public' AND table_name = 'events'
        AND (grantee IN ('PUBLIC', 'anon') OR (grantee = 'authenticated' AND privilege_type <> 'INSERT')))
  UNION ALL
  SELECT 'events: exact insert-own policy only',
    (SELECT count(*) = 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'events')
    AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'events'
      AND cmd = 'INSERT' AND permissive = 'PERMISSIVE' AND roles = ARRAY['authenticated']::name[]
      AND qual IS NULL AND with_check = '(user_id = ( SELECT auth.uid() AS uid))')
  UNION ALL
  SELECT 'events: service role full access',
    has_table_privilege('service_role', 'public.events', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  UNION ALL
  SELECT 'events: exact column types, nullability and defaults',
    (SELECT count(*) = 5 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'events')
    AND NOT EXISTS (
      SELECT 1 FROM (VALUES
        ('id', 'uuid', 'gen_random_uuid()'), ('user_id', 'uuid', NULL),
        ('name', 'text', NULL), ('props', 'jsonb', '''{}''::jsonb'),
        ('created_at', 'timestamp with time zone', 'now()')
      ) expected(column_name, data_type, column_default)
      LEFT JOIN information_schema.columns actual ON actual.table_schema = 'public' AND actual.table_name = 'events'
        AND actual.column_name = expected.column_name
      WHERE actual.column_name IS NULL OR actual.data_type <> expected.data_type
        OR actual.is_nullable <> 'NO' OR actual.column_default IS DISTINCT FROM expected.column_default)
  UNION ALL
  SELECT 'events: primary key and cascading profile owner',
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.events'::regclass AND contype = 'p'
      AND pg_get_constraintdef(oid) = 'PRIMARY KEY (id)')
    AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.events'::regclass AND contype = 'f'
      AND confrelid = 'public.profiles'::regclass AND confdeltype = 'c'
      AND pg_get_constraintdef(oid) = 'FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE')
  UNION ALL
  SELECT 'events: name length 1 to 60 enforced',
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.events'::regclass AND contype = 'c' AND convalidated
      AND pg_get_constraintdef(oid) = 'CHECK (((char_length(name) >= 1) AND (char_length(name) <= 60)))')
  UNION ALL
  SELECT 'events: user and name-time indexes',
    EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'events' AND indexdef LIKE '% USING btree (user_id)')
    AND EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'events' AND indexdef LIKE '% USING btree (name, created_at)')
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