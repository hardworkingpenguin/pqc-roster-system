-- Additive migration. Run once in the EXISTING pqc-roster-system project.
begin;
create table public.airlines (
  code text primary key check (code ~ '^[A-Z0-9]{2,3}$'),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  active boolean not null default true
);
create table public.aircraft_types (
  code text primary key check (code ~ '^[A-Z0-9-]{2,12}$'),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  active boolean not null default true
);
create table public.qualifications (
  id uuid primary key default gen_random_uuid(),
  staff_id text not null references public.employees(staff_id),
  airline_code text not null references public.airlines(code),
  aircraft_code text not null references public.aircraft_types(code),
  authorized boolean not null default false,
  complex_authorized boolean not null default false,
  certificate_expiry date,
  notes text not null default '' check (char_length(notes) <= 500),
  check (not complex_authorized or authorized),
  unique(staff_id,airline_code,aircraft_code)
);
create table public.shift_codes (
  code text primary key check (code ~ '^[A-Z0-9_-]{1,16}$'),
  start_time time not null check (extract(second from start_time)=0),
  end_time time generated always as (start_time + interval '8 hours') stored,
  next_day boolean generated always as (start_time >= time '16:00') stored,
  category text generated always as (case
    when start_time between time '04:00' and time '11:30' then 'Morning'
    when start_time between time '12:00' and time '16:30' then 'Evening'
    when start_time between time '17:00' and time '22:00' then 'Night'
    else null end) stored not null,
  active boolean not null default true
);
create table public.flights (
  id uuid primary key default gen_random_uuid(),
  flight_number text not null check (flight_number ~ '^[A-Z0-9]{3,12}$'),
  airline_code text not null references public.airlines(code),
  aircraft_code text not null references public.aircraft_types(code),
  origin text not null check (origin ~ '^[A-Z]{3}$'),
  destination text not null check (destination ~ '^[A-Z]{3}$' and destination <> origin),
  flight_type text not null check (flight_type in ('CLC','Non-CLC')),
  departure_at timestamptz not null,
  operational_date date generated always as (((departure_at at time zone 'Asia/Ho_Chi_Minh') - interval '6 hours')::date) stored,
  complex boolean not null default false,
  status text not null default 'Scheduled' check (status in ('Scheduled','Cancelled')),
  unique(flight_number, departure_at)
);
create index flights_operational_date_idx on public.flights(operational_date);
create index qualifications_staff_idx on public.qualifications(staff_id);
-- Only user-owned profile records are readable by this invoker function.
create function public.pqc_is_manager() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists(select 1 from public.profiles where id=(select auth.uid()) and role in ('admin','supervisor'));
$$;
revoke all on function public.pqc_is_manager() from public,anon;
grant execute on function public.pqc_is_manager() to authenticated;
do $$
declare tbl text;
begin
  foreach tbl in array array['airlines','aircraft_types','qualifications','shift_codes','flights'] loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('revoke all on public.%I from anon, authenticated',tbl);
    execute format('grant select, insert, update on public.%I to authenticated',tbl);
    execute format('create policy manager_read on public.%I for select to authenticated using ((select public.pqc_is_manager()))',tbl);
    execute format('create policy manager_insert on public.%I for insert to authenticated with check ((select public.pqc_is_manager()))',tbl);
    execute format('create policy manager_update on public.%I for update to authenticated using ((select public.pqc_is_manager())) with check ((select public.pqc_is_manager()))',tbl);
  end loop;
  foreach tbl in array array['airlines','aircraft_types','shift_codes'] loop
    execute format('create policy member_read on public.%I for select to authenticated using (exists(select 1 from public.profiles where id=(select auth.uid())))',tbl);
  end loop;
end $$;
create policy own_qualification_read on public.qualifications for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.staff_id=qualifications.staff_id));
-- Immutable identities. No DELETE grant; preserve historic records.
revoke update on public.airlines, public.aircraft_types, public.shift_codes, public.qualifications, public.flights from authenticated;
grant update (name,active) on public.airlines, public.aircraft_types to authenticated;
grant update (start_time,active) on public.shift_codes to authenticated;
grant update (authorized,complex_authorized,certificate_expiry,notes) on public.qualifications to authenticated;
grant update (flight_number,airline_code,aircraft_code,origin,destination,flight_type,departure_at,complex,status) on public.flights to authenticated;
commit;
