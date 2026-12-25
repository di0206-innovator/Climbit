-- supabase_schema.sql
-- Run this script in the Supabase SQL Editor.
-- It is safe to re-run: existing tables are migrated in place and no data is dropped.

-- 1. Helper that reads the Clerk User ID from the JWT
create or replace function requesting_user_id()
returns text
language sql stable
as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::json->>'sub', '');
$$;

-- 2. User profiles
create table if not exists user_profiles (
  id text primary key, -- Clerk User ID
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  answers_json jsonb,
  footprint_json jsonb,
  challenge_json jsonb,
  ranked_actions_json jsonb,
  selected_actions text[] default '{}',
  completed_milestones int[] default '{}',
  history_json jsonb default '[]'::jsonb,
  activity_log_json jsonb default '[]'::jsonb
);

-- 3. Migrations for existing deployments
alter table user_profiles add column if not exists history_json jsonb default '[]'::jsonb;
alter table user_profiles add column if not exists activity_log_json jsonb default '[]'::jsonb;
alter table user_profiles add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

-- Connection pooling is handled by Supabase Supavisor (use the pooler connection string in production).
create index if not exists idx_user_profiles_updated_at on user_profiles (updated_at desc);

-- 4. Row Level Security
-- Clerk tokens must include the claim "role": "authenticated". Clerk's Supabase integration
-- adds it; if you use a JWT template named "supabase" instead, add it there.
alter table user_profiles enable row level security;

drop policy if exists "Users can read their own profile." on user_profiles;
create policy "Users can read their own profile."
  on user_profiles for select
  to authenticated
  using ( requesting_user_id() = id );

drop policy if exists "Users can insert their own profile." on user_profiles;
create policy "Users can insert their own profile."
  on user_profiles for insert
  to authenticated
  with check ( requesting_user_id() = id );

drop policy if exists "Users can update their own profile." on user_profiles;
create policy "Users can update their own profile."
  on user_profiles for update
  to authenticated
  using ( requesting_user_id() = id )
  with check ( requesting_user_id() = id );

drop policy if exists "Users can delete their own profile." on user_profiles;
create policy "Users can delete their own profile."
  on user_profiles for delete
  to authenticated
  using ( requesting_user_id() = id );
