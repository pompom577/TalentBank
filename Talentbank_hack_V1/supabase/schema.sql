create extension if not exists vector;
create extension if not exists pgcrypto;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  booth_tier text default 'Bronze',
  created_at timestamptz not null default now()
);

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null default '',
  skills text[] not null default '{}',
  university text not null default '',
  graduation_year int,
  projects text not null default '',
  resume_url text,
  embedding vector(1536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  title text not null,
  description text not null,
  required_skills text[] not null default '{}',
  embedding vector(1536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mentor_slots (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  is_booked boolean not null default false,
  candidate_id uuid,
  created_at timestamptz not null default now(),
  constraint mentor_slots_end_after_start check (end_time > start_time)
);

create table if not exists public.booth_visits (
  id uuid primary key default gen_random_uuid(),
  booth_id uuid not null,
  candidate_id uuid,
  visited_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  booth_id uuid not null,
  sender_id uuid not null,
  role text not null check (role in ('candidate', 'recruiter', 'admin')),
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.interview_invitations (
  id uuid primary key default gen_random_uuid(),
  recruiter_id uuid not null,
  candidate_id uuid not null,
  company_id uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.event_log (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists candidates_embedding_idx
  on public.candidates using ivfflat (embedding vector_cosine_ops)
  with (lists = 100)
  where embedding is not null;

create index if not exists jobs_embedding_idx
  on public.jobs using ivfflat (embedding vector_cosine_ops)
  with (lists = 100)
  where embedding is not null;

create index if not exists booth_visits_booth_id_idx on public.booth_visits (booth_id);
create index if not exists chat_messages_booth_id_created_at_idx on public.chat_messages (booth_id, created_at);
create index if not exists mentor_slots_start_time_idx on public.mentor_slots (start_time);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists candidates_touch_updated_at on public.candidates;
create trigger candidates_touch_updated_at
before update on public.candidates
for each row execute function public.touch_updated_at();

drop trigger if exists jobs_touch_updated_at on public.jobs;
create trigger jobs_touch_updated_at
before update on public.jobs
for each row execute function public.touch_updated_at();

create or replace function public.match_jobs(
  target_candidate_id uuid,
  match_count int default 10
)
returns table (
  id uuid,
  company_id uuid,
  title text,
  description text,
  required_skills text[],
  match_score double precision
)
language sql
stable
as $$
  with target as (
    select embedding
    from public.candidates
    where candidates.id = target_candidate_id
      and embedding is not null
    limit 1
  )
  select
    jobs.id,
    jobs.company_id,
    jobs.title,
    jobs.description,
    jobs.required_skills,
    greatest(0, 1 - (jobs.embedding <=> target.embedding)) as match_score
  from public.jobs, target
  where jobs.embedding is not null
  order by jobs.embedding <=> target.embedding
  limit match_count;
$$;

create or replace function public.match_candidates(
  query_embedding vector(1536),
  match_count int default 10
)
returns table (
  id uuid,
  user_id uuid,
  name text,
  skills text[],
  university text,
  graduation_year int,
  projects text,
  resume_url text,
  match_score double precision
)
language sql
stable
as $$
  select
    candidates.id,
    candidates.user_id,
    candidates.name,
    candidates.skills,
    candidates.university,
    candidates.graduation_year,
    candidates.projects,
    candidates.resume_url,
    greatest(0, 1 - (candidates.embedding <=> query_embedding)) as match_score
  from public.candidates
  where candidates.embedding is not null
  order by candidates.embedding <=> query_embedding
  limit match_count;
$$;

-- ============================================================
-- Row Level Security
--
-- Roles are read from auth app_metadata, NOT user_metadata:
-- user_metadata is editable by the user via supabase.auth.updateUser(),
-- so it must never be used for authorization. Set roles server-side:
--   supabase.auth.admin.updateUserById(uid, { app_metadata: { role: 'admin' } })
--
-- The FastAPI service uses the service key, which bypasses RLS;
-- it performs its own JWT + role checks (see main.py).
-- ============================================================

create or replace function public.jwt_role()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

alter table public.companies enable row level security;
alter table public.candidates enable row level security;
alter table public.jobs enable row level security;
alter table public.mentor_slots enable row level security;
alter table public.booth_visits enable row level security;
alter table public.chat_messages enable row level security;
alter table public.interview_invitations enable row level security;
alter table public.event_log enable row level security;

-- Admins get full access on every table.
do $$
declare t text;
begin
  foreach t in array array[
    'companies', 'candidates', 'jobs', 'mentor_slots',
    'booth_visits', 'chat_messages', 'interview_invitations', 'event_log'
  ] loop
    execute format('drop policy if exists %I_admin_all on public.%I', t, t);
    execute format(
      'create policy %I_admin_all on public.%I for all to authenticated
         using (public.jwt_role() = ''admin'')
         with check (public.jwt_role() = ''admin'')',
      t, t
    );
  end loop;
end;
$$;

-- companies: anyone signed in can browse booths; writes are admin-only.
drop policy if exists companies_read on public.companies;
create policy companies_read on public.companies
  for select to authenticated using (true);

-- candidates: users can only read/write their own row.
-- Recruiters access candidate data through the FastAPI service (magic search).
drop policy if exists candidates_own_select on public.candidates;
create policy candidates_own_select on public.candidates
  for select to authenticated using (user_id = auth.uid());

drop policy if exists candidates_own_insert on public.candidates;
create policy candidates_own_insert on public.candidates
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists candidates_own_update on public.candidates;
create policy candidates_own_update on public.candidates
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- jobs: readable by anyone signed in; written via FastAPI (service key) or admin.
drop policy if exists jobs_read on public.jobs;
create policy jobs_read on public.jobs
  for select to authenticated using (true);

-- mentor_slots: candidates may book unbooked slots or cancel their own booking,
-- never touch another candidate's booking. Slot creation is admin-only.
drop policy if exists mentor_slots_read on public.mentor_slots;
create policy mentor_slots_read on public.mentor_slots
  for select to authenticated using (true);

drop policy if exists mentor_slots_book on public.mentor_slots;
create policy mentor_slots_book on public.mentor_slots
  for update to authenticated
  using (
    is_booked = false
    or candidate_id in (select id from public.candidates where user_id = auth.uid())
  )
  with check (
    candidate_id is null
    or candidate_id in (select id from public.candidates where user_id = auth.uid())
  );

-- booth_visits: any signed-in user can log a visit; only admins read (metrics).
drop policy if exists booth_visits_insert on public.booth_visits;
create policy booth_visits_insert on public.booth_visits
  for insert to authenticated with check (true);

-- chat_messages: senders must be who they claim to be, with their real role.
drop policy if exists chat_read on public.chat_messages;
create policy chat_read on public.chat_messages
  for select to authenticated using (true);

drop policy if exists chat_insert on public.chat_messages;
create policy chat_insert on public.chat_messages
  for insert to authenticated
  with check (sender_id = auth.uid() and role = public.jwt_role());

-- interview_invitations: recruiters insert as themselves;
-- visible only to the inviting recruiter and the invited candidate.
drop policy if exists invitations_recruiter_insert on public.interview_invitations;
create policy invitations_recruiter_insert on public.interview_invitations
  for insert to authenticated
  with check (public.jwt_role() = 'recruiter' and recruiter_id = auth.uid());

drop policy if exists invitations_read on public.interview_invitations;
create policy invitations_read on public.interview_invitations
  for select to authenticated
  using (
    recruiter_id = auth.uid()
    or candidate_id in (select id from public.candidates where user_id = auth.uid())
  );

-- event_log: signed-in users log their own events; only admins read.
drop policy if exists event_log_insert on public.event_log;
create policy event_log_insert on public.event_log
  for insert to authenticated
  with check (actor_id = auth.uid() or actor_id is null);

create or replace function public.get_live_metrics()
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'total_logins', (
      select count(*) from public.event_log where event_type = 'login'
    ),
    'resumes_parsed', (
      select count(*) from public.candidates where resume_url is not null or embedding is not null
    ),
    'active_sessions', (
      select count(distinct sender_id)
      from public.chat_messages
      where created_at >= now() - interval '15 minutes'
    ),
    'mentor_bookings', (
      select count(*) from public.mentor_slots where is_booked = true
    ),
    'top_booths', coalesce((
      select jsonb_agg(item order by (item->>'visits')::int desc)
      from (
        select jsonb_build_object(
          'booth_id', booth_id,
          'company', coalesce(companies.name, booth_id::text),
          'visits', count(*)
        ) as item
        from public.booth_visits
        left join public.companies on companies.id = booth_visits.booth_id
        group by booth_id, companies.name
        order by count(*) desc
        limit 5
      ) ranked
    ), '[]'::jsonb),
    -- "Applications" = candidate registrations; the admin dashboard increments
    -- this chart on candidates INSERT events, so the RPC mirrors that.
    'applications_over_time', coalesce((
      select jsonb_agg(item order by bucket_hour)
      from (
        select
          date_trunc('hour', created_at) as bucket_hour,
          jsonb_build_object(
            'hour', to_char(date_trunc('hour', created_at), 'HH24:00'),
            'count', count(*)
          ) as item
        from public.candidates
        where created_at >= now() - interval '24 hours'
        group by date_trunc('hour', created_at)
      ) buckets
    ), '[]'::jsonb)
  );
$$;
