-- LabDesk only. project_ref = txbtnravlqseugsulzdk
-- Keep messages and fictional employee profiles in the existing ticket checkpoint.
begin;
create table if not exists public.lab_ai_usage (
  user_id uuid not null,
  session_id text not null,
  turn_id uuid not null,
  requested_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  model text not null check(length(model) between 1 and 80),
  outcome text not null default 'pending'
    check(outcome in ('pending','ok','invalid','timeout','unavailable','quota','blocked')),
  attempts smallint not null default 0 check(attempts between 0 and 2),
  input_tokens int not null default 0 check(input_tokens>=0),
  output_tokens int not null default 0 check(output_tokens>=0),
  primary key (user_id,turn_id),
  foreign key(user_id,session_id) references public.laboratory_sessions(user_id,session_id) on delete cascade
);
create index if not exists ai_owner_time on public.lab_ai_usage(user_id,requested_at desc);
create index if not exists ai_session on public.lab_ai_usage(user_id,session_id);
alter table public.lab_ai_usage enable row level security;
revoke all on public.lab_ai_usage from public,anon,authenticated;
grant select on public.lab_ai_usage to authenticated;
do $$begin
 if not exists(select from pg_policies where schemaname='public' and tablename='lab_ai_usage' and policyname='read_own') then
   create policy read_own on public.lab_ai_usage for select to authenticated
    using (user_id=(select auth.uid()) and (select lab_private.active()));
 end if;
end$$;

-- The Edge function verifies Auth before passing the account UUID. Learners
-- cannot call either RPC or insert their own usage. Serialize reservations per owner.
create or replace function public.lab_ai_reserve(
  owner_id uuid, lab_session text, turn uuid, model_name text, minute_cap int, day_cap int
) returns jsonb language plpgsql security definer set search_path='' as $$
declare context_data jsonb; recent int; daily int;
begin
 perform 1 from public.profiles where id=owner_id and not suspended for update;
 if not found then return null; end if;
 select t.details->'aiTurn' into context_data from public.tickets t
 join public.laboratory_sessions s using (user_id,session_id)
 join public.laboratory_configurations c using (user_id,session_id)
 where t.user_id=owner_id and t.session_id=lab_session and t.status='In progress'
   and s.lab_id='desk' and not s.submitted
   and c.configuration->'support'=t.details
   and t.details#>>'{aiTurn,id}'=turn::text
   and t.details#>>'{chat,-1,2,id}'=turn::text
   and t.details#>>'{aiTurn,question}'=t.details#>>'{chat,-1,0}'
   and t.details#>>'{aiTurn,suggested}'=t.details#>>'{chat,-1,1}';
 if context_data is null or octet_length(context_data::text)>16000 then return null; end if;
 select count(*) filter(where requested_at>clock_timestamp()-interval '1 minute'), count(*)
   into recent,daily from public.lab_ai_usage
   where user_id=owner_id and requested_at>clock_timestamp()-interval '24 hours';
 if recent>=least(coalesce(minute_cap,0),30) or daily>=least(coalesce(day_cap,0),500)
   then return jsonb_build_object('limited',true); end if;
 insert into public.lab_ai_usage(user_id,session_id,turn_id,model) values(owner_id,lab_session,turn,model_name)
   on conflict do nothing;
 if not found then return null; end if;
 return context_data;
end $$;

create or replace function public.lab_ai_finish(
 owner_id uuid, turn uuid, result text, request_count int, tokens_in int, tokens_out int
) returns void language sql security definer set search_path='' as $$
 update public.lab_ai_usage set outcome=result,completed_at=clock_timestamp(),attempts=request_count,
 input_tokens=tokens_in,output_tokens=tokens_out
 where user_id=owner_id and turn_id=turn and outcome='pending' and result<>'pending'
$$;
revoke all on function public.lab_ai_reserve(uuid,text,uuid,text,int,int),
 public.lab_ai_finish(uuid,uuid,text,int,int,int) from public,anon,authenticated;
grant execute on function public.lab_ai_reserve(uuid,text,uuid,text,int,int),
 public.lab_ai_finish(uuid,uuid,text,int,int,int) to service_role;
commit;
