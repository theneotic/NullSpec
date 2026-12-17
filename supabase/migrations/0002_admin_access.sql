-- Helper for authenticated admin-only write policies (idempotent).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "Admins update phones" on public.phones;
create policy "Admins update phones" on public.phones
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admins insert phones" on public.phones;
create policy "Admins insert phones" on public.phones
for insert to authenticated
with check (public.is_admin());

drop policy if exists "Admins manage brands" on public.brands;
create policy "Admins manage brands" on public.brands
for all to authenticated
using (public.is_admin())
with check (public.is_admin());
