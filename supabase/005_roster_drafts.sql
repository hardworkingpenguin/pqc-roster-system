-- Apply once after 004. Append-only EXPERIMENTAL drafts + reviews. No publication pathway.
begin;
create table public.roster_drafts (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(btrim(name)) between 1 and 100),
 period_start date not null,
 period_end date not null check(period_end>=period_start),
 source text not null check(source in ('demo','selected')),
 rule_version integer not null references public.roster_rule_versions(version),
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=15000000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create table public.roster_draft_reviews (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references public.roster_drafts(id),
 decision text not null check(decision in ('reviewed','changes_requested')),
 note text not null check(char_length(btrim(note)) between 1 and 500),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index roster_drafts_date on public.roster_drafts(created_at desc);
create index roster_draft_reviews_draft on public.roster_draft_reviews(draft_id,created_at desc);
alter table public.roster_drafts enable row level security;
alter table public.roster_draft_reviews enable row level security;
revoke all on public.roster_drafts,public.roster_draft_reviews from public,anon,authenticated;
grant select on public.roster_drafts,public.roster_draft_reviews to authenticated;
grant insert (name,period_start,period_end,source,rule_version,fingerprint,snapshot) on public.roster_drafts to authenticated;
grant insert (draft_id,decision,note) on public.roster_draft_reviews to authenticated;
create policy roster_drafts_manager_read on public.roster_drafts for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','supervisor'))
);
create policy roster_drafts_manager_insert on public.roster_drafts for insert to authenticated with check (
 created_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','supervisor'))
);
create policy roster_draft_reviews_manager_read on public.roster_draft_reviews for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','supervisor'))
);
create policy roster_draft_reviews_manager_insert on public.roster_draft_reviews for insert to authenticated with check (
 created_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','supervisor'))
);
-- No UPDATE/DELETE grants. Review only means reviewed for testing; not authorization to operate.
commit;
