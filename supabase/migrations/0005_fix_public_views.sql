-- 0005_fix_public_views.sql (additive & idempotent)
-- Aligns phones_public and phone_sources_public views with 0001_initial_schema.sql
-- and adds Smartprix-style filter columns (ram_gb, storage_gb, refresh_rate, camera_main_mp).

alter table public.phones
  add column if not exists is_published boolean not null default false,
  add column if not exists published_at timestamptz,
  add column if not exists verified_at timestamptz,
  add column if not exists ram_gb integer,
  add column if not exists storage_gb integer,
  add column if not exists refresh_rate integer,
  add column if not exists camera_main_mp numeric;

create index if not exists idx_phones_ram_gb on public.phones (ram_gb);
create index if not exists idx_phones_refresh_rate on public.phones (refresh_rate);

create or replace view public.phones_public as
select
  id,
  brand_id,
  slug,
  name,
  name as model_name,
  model_number,
  launch_date,
  status,
  chipset,
  display_size_inches,
  display_size_inches as display_size,
  battery_capacity_mah,
  battery_capacity_mah as battery_mah,
  starting_price,
  price_currency,
  price_currency as currency,
  operating_system,
  operating_system as os,
  ram_gb,
  storage_gb,
  refresh_rate,
  camera_main_mp,
  specifications,
  specifications as specs_json,
  verification_status,
  source_license,
  is_published,
  published_at,
  verified_at,
  updated_at,
  created_at
from public.phones;

create or replace view public.phone_sources_public as
select
  id,
  phone_id,
  provider,
  provider as source_name,
  source_url,
  source_license,
  source_license as license,
  verification_status,
  last_checked_at,
  last_checked_at as fetched_at,
  created_at
from public.phone_sources;

grant select on public.phones_public to anon, authenticated;
grant select on public.phone_sources_public to anon, authenticated;

-- ROLLBACK SQL:
-- drop view if exists public.phone_sources_public;
-- drop view if exists public.phones_public;
