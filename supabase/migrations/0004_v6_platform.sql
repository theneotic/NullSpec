-- SpecGrid V6 Platform Migration (additive & idempotent)
-- Adds publication/verification gating, public-safe views, variant-aware pricing,
-- composite search indexes, and admin audit logging.

-- 1. Publication & verification gating on public.phones
alter table public.phones
  add column if not exists is_published boolean not null default false,
  add column if not exists published_at timestamptz,
  add column if not exists verified_at timestamptz;

-- 2. Variant-aware pricing & history extensions
alter table public.prices
  add column if not exists region_code text not null default 'IN',
  add column if not exists retailer_id text,
  add column if not exists variant_id uuid references public.phone_variants(id) on delete set null,
  add column if not exists is_stale boolean not null default false,
  add column if not exists affiliate_url text;

alter table public.price_history
  add column if not exists region_code text not null default 'IN',
  add column if not exists retailer_id text,
  add column if not exists variant_id uuid references public.phone_variants(id) on delete set null;

-- 3. Composite indexes for search, filtering, and pagination
create index if not exists idx_phones_brand_launch_desc
  on public.phones (brand_id, launch_date desc nulls last);

create index if not exists idx_phones_starting_price
  on public.phones (starting_price asc nulls last);

create index if not exists idx_phones_verification_created_desc
  on public.phones (verification_status, created_at desc);

create index if not exists idx_phones_published_created_desc
  on public.phones (is_published, created_at desc);

create index if not exists idx_prices_phone_region_checked
  on public.prices (phone_id, region_code, checked_at desc);

create index if not exists idx_price_history_phone_recorded
  on public.price_history (phone_id, recorded_at desc);

-- 4. Public-safe views (SEC-03/04: omit source_payload and raw_payload)
create or replace view public.phones_public as
select
  id,
  brand_id,
  slug,
  model_name,
  launch_date,
  starting_price,
  currency,
  ram_gb,
  storage_gb,
  battery_mah,
  display_size,
  refresh_rate,
  chipset,
  camera_main_mp,
  os,
  verification_status,
  is_published,
  published_at,
  verified_at,
  specs_json,
  created_at,
  updated_at
from public.phones;

create or replace view public.phone_sources_public as
select
  id,
  phone_id,
  source_name,
  source_url,
  license,
  attribution_text,
  verification_status,
  fetched_at,
  created_at
from public.phone_sources;

grant select on public.phones_public to anon, authenticated;
grant select on public.phone_sources_public to anon, authenticated;

-- 5. Admin audit log
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null,
  action text not null,
  target_table text not null,
  target_id text not null,
  diff_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_log_created_desc
  on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;

drop policy if exists "Admins can read audit log" on public.admin_audit_log;
create policy "Admins can read audit log"
  on public.admin_audit_log
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can insert audit log" on public.admin_audit_log;
create policy "Admins can insert audit log"
  on public.admin_audit_log
  for insert
  to authenticated
  with check (public.is_admin());

/*
-- ROLLBACK SQL (run manually if reverting 0004_v6_platform.sql):
drop policy if exists "Admins can insert audit log" on public.admin_audit_log;
drop policy if exists "Admins can read audit log" on public.admin_audit_log;
drop table if exists public.admin_audit_log;
drop view if exists public.phone_sources_public;
drop view if exists public.phones_public;
drop index if exists idx_price_history_phone_recorded;
drop index if exists idx_prices_phone_region_checked;
drop index if exists idx_phones_published_created_desc;
drop index if exists idx_phones_verification_created_desc;
drop index if exists idx_phones_starting_price;
drop index if exists idx_phones_brand_launch_desc;
alter table public.price_history
  drop column if exists variant_id,
  drop column if exists retailer_id,
  drop column if exists region_code;
alter table public.prices
  drop column if exists affiliate_url,
  drop column if exists is_stale,
  drop column if exists variant_id,
  drop column if exists retailer_id,
  drop column if exists region_code;
alter table public.phones
  drop column if exists verified_at,
  drop column if exists published_at,
  drop column if exists is_published;
*/
