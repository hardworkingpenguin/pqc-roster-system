-- Additive migration: run once after 001 and 002.
begin;
create table public.roster_requests (
  id uuid primary key default gen_random_uuid(),
  staff_id text not null references public.employees(staff_id),
  request_type text not null check (request_type in ('annual_leave','personal_leave','off_day_swap','shift_swap','preferred_shift','other')),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  partner_staff_id text references public.employees(staff_id),
  partner_date date,
  shift_code text references public.shift_codes(code),
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  partner_confirmed boolean not null default false,
  approval_count integer not null default 0 check (approval_count between 0 and 2),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (request_type in ('off_day_swap','shift_swap') and partner_staff_id is not null and partner_staff_id <> staff_id and partner_date is not null and start_date=end_date)
    or (request_type not in ('off_day_swap','shift_swap') and partner_staff_id is null and partner_date is null and not partner_confirmed)
  ),
  check ((request_type='preferred_shift' and shift_code is not null) or (request_type<>'preferred_shift' and shift_code is null))
);
create table public.roster_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.roster_requests(id),
  actor_id uuid not null,
  actor_staff_id text,
  actor_role text not null,
  action text not null check (action in ('submitted','partner_confirmed','partner_declined','approved','rejected','cancelled')),
  note text not null default '' check (char_length(note)<=500),
  created_at timestamptz not null default now()
);
create index roster_requests_staff_idx on public.roster_requests(staff_id,created_at desc);
create index roster_requests_partner_idx on public.roster_requests(partner_staff_id);
create index roster_request_events_request_idx on public.roster_request_events(request_id,created_at);
create unique index roster_request_unique_approval on public.roster_request_events(request_id,actor_id) where action='approved';
alter table public.roster_requests enable row level security;
alter table public.roster_request_events enable row level security;
revoke all on public.roster_requests,public.roster_request_events from public,anon,authenticated;
grant select on public.roster_requests,public.roster_request_events to authenticated;
create policy requests_read on public.roster_requests for select to authenticated using (
  exists (select 1 from public.profiles p where p.id=(select auth.uid()) and
    (p.role in ('admin','supervisor') or p.staff_id=roster_requests.staff_id or p.staff_id=roster_requests.partner_staff_id))
);
create policy request_events_read on public.roster_request_events for select to authenticated using (
  exists(select 1 from public.roster_requests r where r.id=roster_request_events.request_id)
);
-- The authenticated caller never supplies actor identity, status, counters or audit timestamps.
create function public.pqc_submit_request(
  p_staff_id text, p_request_type text, p_start_date date, p_end_date date,
  p_partner_staff_id text, p_partner_date date, p_shift_code text, p_reason text
) returns public.roster_requests
language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles%rowtype;
  result public.roster_requests%rowtype;
  target text;
begin
  select * into actor from public.profiles where id=auth.uid();
  if not found then raise exception 'Tài khoản chưa được cấp quyền.'; end if;
  target:=case when actor.role in ('admin','supervisor') then upper(btrim(p_staff_id)) else actor.staff_id end;
  if target is null or not exists(select 1 from public.employees where staff_id=target and active) then
    raise exception 'Nhân viên không tồn tại hoặc đã ngừng hoạt động.';
  end if;
  if p_request_type in ('off_day_swap','shift_swap') then
    if p_partner_staff_id is null or p_partner_staff_id=target or not exists(select 1 from public.employees where staff_id=p_partner_staff_id and active) then
      raise exception 'Nhân viên đổi ca hoặc đổi ngày nghỉ không hợp lệ.';
    end if;
  end if;
  if p_request_type='preferred_shift' and not exists(select 1 from public.shift_codes where code=p_shift_code and active) then
    raise exception 'Mã ca không tồn tại hoặc đã ngừng hoạt động.';
  end if;
  insert into public.roster_requests(staff_id,request_type,start_date,end_date,partner_staff_id,partner_date,shift_code,reason,created_by)
  values(target,p_request_type,p_start_date,p_end_date,p_partner_staff_id,p_partner_date,p_shift_code,btrim(p_reason),actor.id)
  returning * into result;
  insert into public.roster_request_events(request_id,actor_id,actor_staff_id,actor_role,action)
  values(result.id,actor.id,actor.staff_id,actor.role,'submitted');
  return result;
end $$;
create function public.pqc_review_request(p_id uuid,p_action text,p_note text default '')
returns public.roster_requests
language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles%rowtype;
  req public.roster_requests%rowtype;
  swap boolean;
  note_text text:=btrim(coalesce(p_note,''));
  next_status text;
  event_action text;
begin
  select * into actor from public.profiles where id=auth.uid();
  if not found then raise exception 'Tài khoản chưa được cấp quyền.'; end if;
  select * into req from public.roster_requests where id=p_id for update;
  if not found then raise exception 'Không tìm thấy yêu cầu hoặc không có quyền.'; end if;
  if actor.role not in ('admin','supervisor') and actor.staff_id is distinct from req.staff_id and actor.staff_id is distinct from req.partner_staff_id then
    raise exception 'Không tìm thấy yêu cầu hoặc không có quyền.';
  end if;
  if req.status<>'pending' then raise exception 'Yêu cầu đã kết thúc.'; end if;
  if char_length(note_text)>500 then raise exception 'Ghi chú tối đa 500 ký tự.'; end if;
  swap:=req.request_type in ('off_day_swap','shift_swap');
  next_status:=req.status;
  if p_action in ('partner_confirm','partner_decline') then
    if not swap or actor.staff_id is distinct from req.partner_staff_id or req.partner_confirmed then
      raise exception 'Không thể xác nhận thay nhân viên đổi ca.';
    end if;
    if p_action='partner_confirm' then
      req.partner_confirmed:=true; event_action:='partner_confirmed';
    else
      next_status:='rejected'; event_action:='partner_declined';
    end if;
  elsif p_action in ('approve','reject') then
    if actor.role not in ('admin','supervisor') or (actor.staff_id is not null and (actor.staff_id=req.staff_id or actor.staff_id=req.partner_staff_id)) then
      raise exception 'Không có quyền tự phê duyệt yêu cầu của mình.';
    end if;
    if p_action='reject' then
      if note_text='' then raise exception 'Vui lòng nhập lý do từ chối.'; end if;
      next_status:='rejected'; event_action:='rejected';
    else
      if swap and not req.partner_confirmed then raise exception 'Chờ nhân viên còn lại xác nhận.'; end if;
      if exists(select 1 from public.roster_request_events e where e.request_id=req.id and e.actor_id=actor.id and e.action='approved') then
        raise exception 'Bạn đã phê duyệt yêu cầu này.';
      end if;
      if not exists(select 1 from public.employees where staff_id=req.staff_id and active)
        or (swap and not exists(select 1 from public.employees where staff_id=req.partner_staff_id and active)) then
        raise exception 'Nhân viên đã ngừng hoạt động.';
      end if;
      req.approval_count:=req.approval_count+1;
      if req.approval_count >= (case when swap then 2 else 1 end) then next_status:='approved'; end if;
      event_action:='approved';
    end if;
  elsif p_action='cancel' then
    if actor.staff_id is distinct from req.staff_id and actor.id<>req.created_by and actor.role not in ('admin','supervisor') then
      raise exception 'Không có quyền hủy yêu cầu.';
    end if;
    next_status:='cancelled'; event_action:='cancelled';
  else raise exception 'Thao tác không hợp lệ.';
  end if;
  update public.roster_requests set status=next_status,partner_confirmed=req.partner_confirmed,approval_count=req.approval_count,updated_at=now()
    where id=req.id returning * into req;
  insert into public.roster_request_events(request_id,actor_id,actor_staff_id,actor_role,action,note)
    values(req.id,actor.id,actor.staff_id,actor.role,event_action,note_text);
  return req;
end $$;
revoke all on function public.pqc_submit_request(text,text,date,date,text,date,text,text) from public,anon,authenticated;
revoke all on function public.pqc_review_request(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pqc_submit_request(text,text,date,date,text,date,text,text) to authenticated;
grant execute on function public.pqc_review_request(uuid,text,text) to authenticated;
commit;
