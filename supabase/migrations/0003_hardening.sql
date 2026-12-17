-- 0003_hardening.sql (additive & idempotent)
-- Rollback SQL is included in comments at the bottom of this file.

-- 1. Harden is_admin() search_path and revoke anon execute
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
revoke execute on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

-- 2. Data-integrity CHECK constraints (NOT VALID so existing rows are not blocked)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'phones_starting_price_nonneg_chk') then
    alter table public.phones
      add constraint phones_starting_price_nonneg_chk
      check (starting_price is null or starting_price >= 0) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'phones_battery_range_chk') then
    alter table public.phones
      add constraint phones_battery_range_chk
      check (battery_capacity_mah is null or (battery_capacity_mah >= 0 and battery_capacity_mah <= 50000)) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'phones_display_range_chk') then
    alter table public.phones
      add constraint phones_display_range_chk
      check (display_size_inches is null or (display_size_inches > 0 and display_size_inches <= 20)) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'phones_currency_iso_chk') then
    alter table public.phones
      add constraint phones_currency_iso_chk
      check (price_currency is null or price_currency ~ '^[A-Z]{3}$') not valid;
  end if;
end $$;

-- Optional validation step (run after confirming existing data conforms):
-- alter table public.phones validate constraint phones_starting_price_nonneg_chk;
-- alter table public.phones validate constraint phones_battery_range_chk;
-- alter table public.phones validate constraint phones_display_range_chk;
-- alter table public.phones validate constraint phones_currency_iso_chk;

-- 3. Automatically bump updated_at on any update to public.phones
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists phones_set_updated_at on public.phones;
create trigger phones_set_updated_at
before update on public.phones
for each row execute function public.set_updated_at();

-- 4. Trigram indexes to accelerate ILIKE '%q%' search queries
create extension if not exists pg_trgm;

create index if not exists phones_name_trgm_idx on public.phones using gin (name gin_trgm_ops);
create index if not exists phones_model_number_trgm_idx on public.phones using gin (model_number gin_trgm_ops);
create index if not exists phones_chipset_trgm_idx on public.phones using gin (chipset gin_trgm_ops);
create index if not exists brands_name_trgm_idx on public.brands using gin (name gin_trgm_ops);

-- 5. OPTIONAL (SEC-03): Restrict anon column-level SELECT to exclude raw provider payloads.
-- Owner must approve and test before uncommenting (breaks any anon select=* query):
-- revoke select on public.phones from anon;
-- grant select (
--   id, brand_id, provider_record_id, slug, name, model_number, launch_date, status,
--   chipset, display_size_inches, battery_capacity_mah, starting_price, price_currency,
--   operating_system, specifications, verification_status, source_license, updated_at, created_at
-- ) on public.phones to anon;
-- revoke select on public.phone_sources from anon;
-- grant select (
--   id, phone_id, provider, source_url, source_license, verification_status, last_checked_at, created_at
-- ) on public.phone_sources to anon;

-- === ROLLBACK SQL (for reference only) ===
-- drop index if exists public.brands_name_trgm_idx;
-- drop index if exists public.phones_chipset_trgm_idx;
-- drop index if exists public.phones_model_number_trgm_idx;
-- drop index if exists public.phones_name_trgm_idx;
-- drop trigger if exists phones_set_updated_at on public.phones;
-- drop function if exists public.set_updated_at();
-- alter table public.phones drop constraint if exists phones_currency_iso_chk;
-- alter table public.phones drop constraint if exists phones_display_range_chk;
-- alter table public.phones drop constraint if exists phones_battery_range_chk;
-- alter table public.phones drop constraint if exists phones_starting_price_nonneg_chk;
