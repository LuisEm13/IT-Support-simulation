-- LabDesk only. Intended Supabase project_ref = txbtnravlqseugsulzdk.
-- This SQL uses the current database. Verify its identity and migration history first.
begin;

create schema if not exists lab_private;
revoke all on schema lab_private from public;
grant usage on schema lab_private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Technician' check(length(display_name) between 1 and 128),
 is_admin boolean not null default false,
 suspended boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.lab_settings (
 id smallint primary key check(id=1),
 config jsonb not null check(jsonb_typeof(config)='object' and (config->>'pass')::int between 1 and 100)
);
insert into public.lab_settings values(1,'{"pass":80,"disabled":[],"retired":[],"maintenance":false}');

create table public.lab_progress (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 revision uuid not null default gen_random_uuid(),
 state jsonb not null check(jsonb_typeof(state)='object' and jsonb_typeof(state->'sessions')='object' and jsonb_typeof(state->'results')='array'),
 updated_at timestamptz not null default now()
);
create table public.lab_results (
 user_id uuid references public.profiles(id) on delete cascade,
 id uuid not null,
 lab text not null,
 mode text not null check(mode in ('Assessment','Guided','Practice')),
 score smallint not null check(score between 0 and 100),
 passed boolean not null,
 feedback jsonb not null,
 recorded_at timestamptz not null default now(),
 primary key(user_id,id)
);
create table public.lab_completions (
 user_id uuid references public.profiles(id) on delete cascade,
 lab text not null,
 completed_at timestamptz not null default now(),
 primary key(user_id,lab)
);
create table public.tickets (
 user_id uuid references public.profiles(id) on delete cascade,
 session_id text,
 scenario text not null,
 details jsonb not null,
 updated_at timestamptz not null default now(),
 primary key(user_id,session_id)
);
create table public.user_achievements (
 user_id uuid references public.profiles(id) on delete cascade,
 award text,
 earned_at timestamptz not null default now(),
 primary key(user_id,award)
);
create table public.certificates (
 id uuid primary key,
 user_id uuid not null,
 attempt uuid not null,
 title text not null,
 name text not null check(length(name) between 1 and 128),
 issued_at timestamptz not null default now(),
 revoked boolean not null default false,
 unique(user_id,title),
 foreign key(user_id,attempt) references public.lab_results(user_id,id) on delete cascade
);
create index certificates_attempt on public.certificates(user_id,attempt);

create function lab_private.enroll() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,coalesce(nullif(left(trim(to_jsonb(new)#>>'{raw_user_meta_data,full_name}'),128),''),'Technician')) on conflict do nothing;
 return new;
end $$;
create trigger lab_enroll after insert on auth.users for each row execute function lab_private.enroll();
insert into public.profiles(id) select id from auth.users on conflict do nothing;

create function lab_private.admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and is_admin and not suspended)
$$;
create function lab_private.active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and not suspended)
$$;

-- Report tables are read-only to students. Derive them from saved lab state in one transaction.
create function lab_private.record_session() returns trigger language plpgsql security definer set search_path='' as $$
declare
 u uuid:=new.user_id;
 r jsonb;
 s jsonb;
 w jsonb;
 v_lab text;
 pass_mark int;
 valid boolean;
 titles constant jsonb:='{"network":"Network Troubleshooting Technician","topology":"Network Support Technician","ad":"Active Directory Administrator","server":"Windows Server Administrator","hardware":"Computer Hardware Technician","teardown":"PC Service Technician","installation":"Network Installation Technician","cable":"LAN Cabling Technician","os":"Operating System Support","security":"IT Security Fundamentals","desk":"Help Desk Support Specialist"}';
 durations constant jsonb:='{"network":15,"topology":10,"ad":45,"server":25,"hardware":20,"teardown":30,"installation":30,"cable":15,"os":20,"security":20,"desk":20}';
 components constant jsonb:='["studs","board","cpu","paste","cooler","ram1","ram2","nvme","psu","gpu","ssd","hdd","sata","drive","atx","eps","pcie","front","fan"]';
begin
 new.updated_at:=now();
 new.revision:=gen_random_uuid();
 if new.state::text ~* '"(passcode|password|access_token|refresh_token|service_role|client_secret)"\s*:' then raise exception 'Do not save credentials in lab state'; end if;
 select (config->>'pass')::int into pass_mark from public.lab_settings where id=1;
 for s in select value from jsonb_each(new.state->'sessions') loop
   w:=s->'w';
   if w->>'lab'='desk' then
     insert into public.tickets(user_id,session_id,scenario,details)
     values(u,concat(s->>'key','-',s->>'started'),w->>'ticket',w->'support')
     on conflict(user_id,session_id) do update set details=excluded.details,updated_at=now() where public.tickets.details is distinct from excluded.details;
   end if;
 end loop;
 if new.state->>'latest' is not null then
   insert into public.user_achievements(user_id,award) values(u,'First session') on conflict do nothing;
 end if;
 for r in select value from jsonb_array_elements(new.state->'results') loop
   v_lab:=r->>'id';
   if not (titles ? v_lab) or exists(select from public.lab_results where user_id=u and id=(r->>'key')::uuid) then continue; end if;
   select value into s from jsonb_each(new.state->'sessions') where value->'result'=r and value->'w'->>'lab'=v_lab and value->>'mode'=r->>'mode' limit 1;
   w:=s->'w';
   valid:=coalesce(s is not null and (r->>'passed')::boolean and not (r->>'timedOut')::boolean and r->'missing'='[]'::jsonb
     and jsonb_typeof(r->'checks')='array' and jsonb_array_length(r->'checks')>0
     and not exists(select from jsonb_array_elements(r->'checks') item where item->'done' is distinct from 'true'::jsonb)
     and (r->>'score')::int=100-least(40,4*jsonb_array_length(r->'errors'))
     and (r->>'mode'<>'Assessment' or (
       (r->>'score')::int>=pass_mark and w->'errors'=r->'errors'
       and ((r->>'date')::bigint-(s->>'started')::bigint) between 0 and (durations->>v_lab)::int*60000
       and case v_lab
         when 'network' then w->'evidence' @> '{"config":true,"diagnosed":true,"gateway":true,"verified":true,"retest":true}' and w#>>'{nodes,PC01,dns}'=w#>>'{nodes,DC01,ip}'
         when 'topology' then w#>'{evidence,rack,PP}'='true'::jsonb and w->'evidence' @> '{"gateway":true,"site":true}' and w#>>'{nodes,PC01,vlan}'=w#>>'{nodes,PC02,vlan}'
         when 'ad' then w @> '{"policy":true,"evidence":{"dhcpVerified":true},"nodes":{"PC01":{"policy":true},"PC02":{"policy":true}}}' and w->'evidence' @> '{"remote":true}' and length(w->>'domain')>0 and w#>>'{nodes,PC01,opened}'<>'' and w#>>'{nodes,PC02,opened}'<>''
         when 'server' then w @> '{"backup":true,"scope":{"active":true},"evidence":{"renew":true,"dhcpVerified":true},"roles":["DNS","DHCP","Backup","File Services"]}'
         when 'hardware' then case when w ? 'rig' then
           w @> '{"rig":{"down":false,"post":true,"live":true,"bios":true,"checkedBuild":true,"panel":true,"ac":true,"screws":{"panel":2}},"kit":{"boot":"NVMe SSD"}}'
           and w#>'{rig,installed}' @> components
           else w->'kit' @> '{"post":true,"boot":"SATA SSD","placed":[0,1,2,3,4,5,6,7,8,9]}' end
         when 'teardown' then w @> '{"rig":{"down":true,"live":false,"ac":false,"opened":true}}'
           and w#>'{rig,tray}' @> components and w#>'{rig,checked}' @> components
         when 'installation' then w @> '{"room":{"configured":true,"test":[{"id":"SW01","ok":true},{"id":"DC01","ok":true},{"id":"LT01","ok":true},{"id":"R01","ok":true}]},"nodes":{"PC01":{"ip":"192.168.50.100","gateway":"192.168.50.1","vlan":1}}}'
           and jsonb_array_length(w#>'{room,cables}')=6
           and w#>'{room,placed}' ?& array['SW01','R01','DC01','PP','WA','PC01','LT01']
         when 'cable' then w#>'{cable,report,pass}'='true'::jsonb and w#>'{cable,result}' in ('[1,2,3,4,5,6,7,8]'::jsonb,'[3,6,1,4,5,2,7,8]'::jsonb)
         when 'os' then w @> '{"install":{"step":5},"nodes":{"PC01":{"driver":true,"updates":true}}}'
         when 'security' then w @> '{"reported":true,"least":true,"evidence":{"isolated":true,"restored":true,"scan":true},"nodes":{"PC01":{"quarantine":true,"firewall":true}}}'
         when 'desk' then w->'support' @> '{"closed":true,"confirmed":true,"claimed":true}' and length(w#>>'{support,notes}')>=25
         else false end)),false);
   insert into public.lab_results(user_id,id,lab,mode,score,passed,feedback)
     values(u,(r->>'key')::uuid,v_lab,r->>'mode',(r->>'score')::int,valid,r) returning passed into valid;
   if valid then
     insert into public.lab_completions(user_id,lab) values(u,v_lab) on conflict do nothing;
     insert into public.user_achievements(user_id,award) values(u,'First completed lab') on conflict do nothing;
     if v_lab='desk' then insert into public.user_achievements(user_id,award) values(u,'Support technician') on conflict do nothing; end if;
     if not exists (select 1 from jsonb_object_keys(titles) as expected(lab_id)
       where not exists (select 1 from public.lab_completions where user_id=u and lab=expected.lab_id))
     then insert into public.user_achievements(user_id,award) values(u,'All paths complete') on conflict do nothing; end if;
     if r->>'mode'='Assessment' then
       if (r->>'score')::int=100 then insert into public.user_achievements(user_id,award) values(u,'Perfect assessment') on conflict do nothing; end if;
       insert into public.certificates(id,user_id,attempt,title,name,issued_at)
         values(gen_random_uuid(),u,(r->>'key')::uuid,titles->>v_lab,coalesce(nullif(left(trim(new.state->>'name'),128),''),'Technician'),now()) on conflict do nothing;
     end if;
   end if;
 end loop;
 return new;
end $$;
create trigger lab_records before insert or update on public.lab_progress for each row execute function lab_private.record_session();

do $$
declare rel text;
begin
 foreach rel in array array['profiles','lab_settings','lab_progress','tickets','lab_results','lab_completions','user_achievements','certificates'] loop
   execute format('alter table public.%I enable row level security',rel);
   execute format('revoke all on table public.%I from public, anon, authenticated',rel);
   execute format('grant select on table public.%I to authenticated',rel);
   if rel not in ('profiles','lab_settings') then
     execute format('create policy read_own on public.%I for select to authenticated using ((user_id=(select auth.uid()) and (select lab_private.active())) or (select lab_private.admin()))',rel);
   end if;
 end loop;
end $$;

grant insert(user_id,state),update(user_id,state) on public.lab_progress to authenticated;
grant update(is_admin,suspended) on public.profiles to authenticated;
grant update(config) on public.lab_settings to authenticated;
grant update(revoked) on public.certificates to authenticated;
create policy read_profile on public.profiles for select to authenticated using(id=(select auth.uid()) or (select lab_private.admin()));
create policy manage_other_members on public.profiles for update to authenticated using(id<>(select auth.uid()) and (select lab_private.admin())) with check(id<>(select auth.uid()) and (select lab_private.admin()));
create policy read_config on public.lab_settings for select to authenticated using((select lab_private.active()));
create policy manage_config on public.lab_settings for update to authenticated using((select lab_private.admin())) with check((select lab_private.admin()));
create policy manage_cert on public.certificates for update to authenticated using((select lab_private.admin())) with check((select lab_private.admin()));
create policy start_progress on public.lab_progress for insert to authenticated with check(user_id=(select auth.uid()) and (select lab_private.active()));
create policy save_progress on public.lab_progress for update to authenticated using(user_id=(select auth.uid()) and (select lab_private.active())) with check(user_id=(select auth.uid()) and (select lab_private.active()));

-- Public lookups require the exact UUID. No table access or account identifiers are exposed.
create function public.lab_verify(code uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',c.name,'title',c.title,'date',c.issued_at,'revoked',c.revoked)
 from public.certificates c join public.lab_results r on r.user_id=c.user_id and r.id=c.attempt
 where c.id=code and r.passed and r.mode='Assessment'
$$;
revoke all on function public.lab_verify(uuid) from public;
grant execute on function public.lab_verify(uuid) to anon,authenticated;
revoke all on all functions in schema lab_private from public,anon,authenticated;
grant execute on function lab_private.admin(),lab_private.active() to authenticated;
commit;
