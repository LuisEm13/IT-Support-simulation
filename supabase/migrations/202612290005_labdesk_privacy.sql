-- LabDesk only. project_ref = txbtnravlqseugsulzdk
begin;
-- Administrative summaries do not require raw private checkpoints or conversations.
alter policy read_own on public.lab_progress using (user_id=(select auth.uid()) and (select lab_private.active()));
alter policy read_own on public.lab_results using (user_id=(select auth.uid()) and (select lab_private.active()));
alter policy read_own on public.tickets using (user_id=(select auth.uid()) and (select lab_private.active()));
alter policy read_own on public.lab_completions using (user_id=(select auth.uid()) and (select lab_private.active()));
alter policy read_own on public.user_achievements using (user_id=(select auth.uid()) and (select lab_private.active()));
create function public.lab_admin_summary() returns table(lab text, passes bigint) language sql stable security definer set search_path='' as $$
 select r.lab,count(*) from public.lab_results r where r.passed and (select lab_private.admin()) group by r.lab
$$;
revoke all on function public.lab_admin_summary() from public,anon,authenticated;
grant execute on function public.lab_admin_summary() to authenticated;

-- Assign the published training requests once per learner. Link a queued request
-- to its first guided session when that simulation is launched.
create function lab_private.queue_tickets() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.tickets(user_id,session_id,scenario,details,priority)
 select new.id,'queue-'||id,id,'{"claimed":false,"closed":false}'::jsonb,priority from public.ticket_categories
 on conflict do nothing;
 return new;
end $$;
create trigger lab_ticket_inbox after insert on public.profiles for each row execute function lab_private.queue_tickets();
create function lab_private.match_ticket() returns trigger language plpgsql set search_path='' as $$
begin
 if new.session_id like 'desk-Guided-%' then
  update public.tickets set session_id=new.session_id,details=new.details,updated_at=now()
   where user_id=new.user_id and session_id='queue-'||new.scenario
    and not exists(select from public.tickets t where t.user_id=new.user_id and t.session_id=new.session_id);
  if found then return null; end if;
 end if;
 return new;
end $$;
create trigger lab_link_ticket before insert on public.tickets for each row execute function lab_private.match_ticket();
revoke all on function lab_private.match_ticket(),lab_private.queue_tickets() from public,anon,authenticated;
-- Existing learners keep all existing work. Only fill absent assignments.
insert into public.tickets(user_id,session_id,scenario,details,priority)
 select p.id,'queue-'||c.id,c.id,'{"claimed":false,"closed":false}'::jsonb,c.priority from public.profiles p cross join public.ticket_categories c
 where not exists(select from public.tickets t where t.user_id=p.id and t.scenario=c.id and t.session_id like 'desk-Guided-%')
 on conflict do nothing;
create index tickets_owner_scenario on public.tickets(user_id,scenario,created_at desc);
create index results_user_reports on public.lab_results(user_id,recorded_at desc);
-- Never allow an award unless the submitted attempt is a passing assessment
-- for the current catalog, even if another writer is introduced in future.
create function lab_private.validate_certificate() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(
   select from public.lab_results r join public.assessments a on a.lab_id=r.lab
   join public.lab_settings cfg on cfg.id=1
   where r.user_id=new.user_id and r.id=new.attempt and r.mode='Assessment' and r.passed
   and r.score>=(cfg.config->>'pass')::int and a.certificate_title=new.title
   and r.feedback->'timedOut'='false'::jsonb and r.feedback->'missing'='[]'::jsonb
   and not exists (select from public.assessment_questions q where q.lab_id=r.lab
    and not coalesce((r.feedback->'checks'->(q.position-1)) @> jsonb_build_object('name',q.objective,'done',true),false))
 ) then raise exception 'Assessment conditions not satisfied'; end if;
 return new;
end $$;
create trigger lab_certificate_check before insert on public.certificates for each row execute function lab_private.validate_certificate();
revoke all on function lab_private.validate_certificate() from public,anon,authenticated;
commit;
