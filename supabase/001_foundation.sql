-- Run once in a NEW project in the Supabase SQL Editor.
begin;
create table public.employees (
  staff_id text primary key check (staff_id = upper(btrim(staff_id)) and char_length(staff_id) between 1 and 32),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 100),
  position text not null check (position in ('LC','SUP')),
  classification text not null check (classification in ('Qualified','Training','Apprentice')),
  batch text not null check (batch in ('Morning','Evening')),
  off_day text not null check (off_day in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  sgr_code text not null default '' check (char_length(sgr_code) <= 32),
  acv_code text not null default '' check (char_length(acv_code) <= 32),
  active boolean not null default true
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','supervisor','employee')),
  staff_id text unique references public.employees(staff_id),
  check (role <> 'employee' or staff_id is not null)
);
alter table public.employees enable row level security;
alter table public.profiles enable row level security;
revoke all on public.employees, public.profiles from anon, authenticated;
grant select on public.employees, public.profiles to authenticated;
grant insert, update on public.employees to authenticated;
create policy profile_self on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy employee_read on public.employees for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and
    (p.role in ('admin','supervisor') or (p.role = 'employee' and p.staff_id = employees.staff_id)))
);
create policy employee_insert on public.employees for insert to authenticated with check (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','supervisor'))
);
create policy employee_update on public.employees for update to authenticated using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','supervisor'))
) with check (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','supervisor'))
);
-- Prevent staff ID changes through direct database client requests.
revoke update on public.employees from authenticated;
grant update (full_name, position, classification, batch, off_day, sgr_code, acv_code, active) on public.employees to authenticated;
commit;
