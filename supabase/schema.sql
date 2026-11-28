-- Applied to the Piala Catalog Supabase project. Credentials and seed data are not in this file.
create table public.piala_catalog (
  id integer primary key check (id=1),
  data jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
create table public.piala_admin_auth (
  id integer primary key check (id=1),
  salt text not null,
  pin_hash text not null
);
create table public.piala_sessions (
  token_hash text primary key,
  expires_at bigint not null,
  created_at timestamptz not null default now()
);
create table public.piala_login_limits (
  id text primary key,
  attempts integer not null default 0,
  locked_until bigint not null default 0
);
alter table public.piala_catalog enable row level security;
alter table public.piala_admin_auth enable row level security;
alter table public.piala_sessions enable row level security;
alter table public.piala_login_limits enable row level security;
revoke all on public.piala_catalog, public.piala_admin_auth, public.piala_sessions, public.piala_login_limits from anon, authenticated;
grant all on public.piala_catalog, public.piala_admin_auth, public.piala_sessions, public.piala_login_limits to service_role;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('piala-products','piala-products',true,350000,array['image/webp']);

