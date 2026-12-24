-- Apply once after 003_requests.sql; no existing records are changed.
begin;
create table public.roster_rule_versions (
 version integer primary key check (version > 0),
 catalog_revision text not null check (catalog_revision = '2026-12-24-draft'),
 settings jsonb not null,
 review_notes jsonb not null,
 reason text not null check (char_length(btrim(reason)) between 1 and 300),
 created_by uuid,
 created_at timestamptz not null default now()
);
alter table public.roster_rule_versions enable row level security;
revoke all on public.roster_rule_versions from public, anon, authenticated;
grant select on public.roster_rule_versions to authenticated;
create policy roster_rule_versions_read on public.roster_rule_versions for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','supervisor'))
);
insert into public.roster_rule_versions(version,catalog_revision,settings,review_notes,reason)
values(1,'2026-12-24-draft','{"gap_easy":60,"gap_medium":45,"gap_peak":30,"gap_non_clc":75,"density_easy":2,"density_medium":3,"density_peak":3,"weight_density":35,"weight_distribution":25,"weight_fairness":20,"weight_interval":15,"weight_meal":5}','{}','Cấu hình đề xuất ban đầu — chưa phê duyệt khai thác');
create function public.pqc_save_roster_rules(p_expected_version integer,p_settings jsonb,p_review_notes jsonb,p_reason text)
returns public.roster_rule_versions
language plpgsql security definer set search_path = '' as $$
declare
 r public.roster_rule_versions;
 item record;
 n integer;
 total integer := 0;
 current_version integer;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','supervisor')) then
  raise exception 'Không có quyền lưu cấu hình.' using errcode='42501';
 end if;
 if p_settings is null or jsonb_typeof(p_settings) <> 'object' or p_review_notes is null or jsonb_typeof(p_review_notes) <> 'object' or p_reason is null or char_length(btrim(p_reason)) not between 1 and 300 then
  raise exception 'Dữ liệu cấu hình không hợp lệ.';
 end if;
 if (select count(*) from jsonb_object_keys(p_settings)) <> 12 then raise exception 'Cấu hình phải có đúng 12 tham số.'; end if;
 for item in select * from (values
  ('gap_easy',45,480),('gap_medium',30,480),('gap_peak',15,480),('gap_non_clc',60,480),
  ('density_easy',1,60),('density_medium',1,60),('density_peak',1,60),
  ('weight_density',0,100),('weight_distribution',0,100),('weight_fairness',0,100),('weight_interval',0,100),('weight_meal',0,100)
 ) as v(k,lo,hi) loop
  if jsonb_typeof(p_settings->item.k) is distinct from 'number' or coalesce(p_settings->>item.k,'') !~ '^[0-9]{1,3}$' then
   raise exception 'Tham số không hợp lệ: %',item.k;
  end if;
  n := (p_settings->>item.k)::integer;
  if n not between item.lo and item.hi then raise exception 'Giá trị ngoài giới hạn: %',item.k; end if;
  if item.k like 'weight_%' then total := total+n; end if;
 end loop;
 if total <> 100 then raise exception 'Tổng trọng số phải bằng 100%%.'; end if;
 for item in select * from jsonb_each(p_review_notes) loop
  if item.key !~ '^P(0[1-9]|1[0-9]|2[0-3])$' or jsonb_typeof(item.value) <> 'string' or char_length(item.value #>> '{}') > 500 then
   raise exception 'Ghi chú cần xác nhận không hợp lệ.';
  end if;
 end loop;
 perform pg_advisory_xact_lock(80424001);
 select max(version) into current_version from public.roster_rule_versions;
 if p_expected_version is distinct from current_version then raise exception 'Phiên bản đã thay đổi. Hãy tải lại trước khi lưu.' using errcode='40001'; end if;
 insert into public.roster_rule_versions(version,catalog_revision,settings,review_notes,reason,created_by)
 values(current_version+1,'2026-12-24-draft',p_settings,p_review_notes,btrim(p_reason),auth.uid())
 returning * into r;
 return r;
end;
$$;
revoke all on function public.pqc_save_roster_rules(integer,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.pqc_save_roster_rules(integer,jsonb,jsonb,text) to authenticated;
commit;
