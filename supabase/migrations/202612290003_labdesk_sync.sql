-- LabDesk only. project_ref = txbtnravlqseugsulzdk
begin;
-- Earlier table access is replaced by an owner-bound, compare-and-swap RPC.
revoke insert(user_id,state),update(user_id,state) on public.lab_progress from authenticated;

create function lab_private.validate_result() returns trigger language plpgsql set search_path='' as $$
declare total int; done int; errors int; max_score int;
begin
 select count(*) into total from public.assessment_questions where lab_id=new.lab;
 select count(*) into done from public.assessment_questions q
 where q.lab_id=new.lab and new.feedback->'checks'->(q.position-1) @> jsonb_build_object('name',q.objective,'done',true);
 errors:=jsonb_array_length(new.feedback->'errors');
 max_score:=greatest(0,round(100.0*done/nullif(total,0))::int-least(40,4*errors));
 new.passed:=coalesce(new.passed and total>0 and done=total and jsonb_array_length(new.feedback->'checks')=total
   and new.score=max_score and errors>=0,false);
 new.score:=least(new.score,max_score);
 return new;
end $$;
create trigger lab_grade before insert on public.lab_results for each row execute function lab_private.validate_result();

-- Keep only the newest representation of each device or service. Historical
-- events stay append-only. The caller cannot supply a relation or owner name.
create function lab_private.project_state(u uuid,sid text,model jsonb,desk boolean) returns void language plpgsql
set search_path='' as $$
declare rel text; objects jsonb;
begin
 foreach rel in array array['simulation_events','laboratory_events','virtual_computers','computer_components','assembly_sessions','assembly_actions',
 'network_devices','network_interfaces','network_topologies','network_connections','ip_configurations','vlans','network_simulation_sessions',
 'virtual_servers','domains','active_directory_users','active_directory_groups','organizational_units','group_policies','domain_join_records','server_services',
 'ticket_comments','ticket_assignments','ticket_work_logs'] loop
   if not desk and rel like 'ticket_%' then continue; end if;
   objects:=coalesce(model->rel,'{}'::jsonb);
   if rel not in ('simulation_events','laboratory_events','assembly_actions','ticket_comments','ticket_assignments','ticket_work_logs') then
     execute format('update public.%I set current_state=false,updated_at=now() where user_id=$1 and session_id=$2 and current_state and not ($3 ? entity_key)',rel) using u,sid,objects;
   end if;
   if objects='{}'::jsonb then continue; end if;
   execute format('insert into public.%I as old (user_id,session_id,entity_key,details)
     select $1,$2,key,value from jsonb_each($3)
     on conflict(user_id,session_id,entity_key) do update set details=excluded.details,current_state=true,updated_at=now()
     where old.details is distinct from excluded.details or not old.current_state',rel) using u,sid,objects;
 end loop;
end $$;

create function public.lab_save(snapshot jsonb, expected_revision uuid, browser_session uuid, models jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); previous jsonb; current_revision uuid; new_revision uuid;
 item record; s jsonb; w jsonb; lid text; sid text; pct int; result_row record; r jsonb; model jsonb;
begin
 if u is null or not lab_private.active() then raise exception 'Sign in with an active account' using errcode='42501'; end if;
 if snapshot is null or jsonb_typeof(snapshot->'sessions') is distinct from 'object'
    or jsonb_typeof(snapshot->'results') is distinct from 'array'
    or jsonb_typeof(snapshot->'activity') is distinct from 'array'
    or models is null or jsonb_typeof(models)<>'object'
    or models::text ~* '"(passcode|password|access_token|refresh_token|service_role|client_secret)"\s*:'
    then raise exception 'Invalid checkpoint'; end if;
 perform 1 from public.profiles where id=u for update;
 select state,revision into previous,current_revision from public.lab_progress where user_id=u;
 if current_revision is distinct from expected_revision then raise exception 'Checkpoint conflict' using errcode='40001'; end if;
 if exists(select from public.lab_settings where id=1 and config @> '{"maintenance":true}') and not lab_private.admin()
 then raise exception 'Maintenance in progress'; end if;
 update public.profiles set display_name=left(coalesce(nullif(trim(snapshot->>'name'),''),'Technician'),128)
 where id=u and display_name is distinct from snapshot->>'name';
 update public.user_preferences set default_mode=coalesce(snapshot->>'preference','Guided'), avatar_path=nullif(snapshot->>'avatar',''),updated_at=now() where user_id=u;
 insert into public.user_sessions(user_id,id) values(u,browser_session) on conflict(user_id,id) do update set last_seen=now();
 -- A BEFORE INSERT on an upsert would run the scoring trigger twice.
 if previous is null then
   insert into public.lab_progress(user_id,state) values(u,snapshot-'certs'-'awards') returning revision into new_revision;
 else
   update public.lab_progress set state=snapshot-'certs'-'awards' where user_id=u returning revision into new_revision;
 end if;
 insert into public.activity_logs(user_id,event_key,description,created_at)
 select u,md5(a::text),left(a->>'text',512),to_timestamp((a->>'date')::double precision/1000)
 from jsonb_array_elements(snapshot->'activity') a where a ? 'text' and a ? 'date'
 on conflict do nothing;
 for item in select key,value from jsonb_each(snapshot->'sessions') union all
             select key,value from jsonb_each(snapshot->'offices') loop
   s:=item.value; w:=s->'w'; lid:=w->>'lab'; sid:=concat(s->>'key','-',s->>'started');
   if lid='office' then
     if s is not distinct from previous->'offices'->item.key then continue; end if;
     if s->>'key' is distinct from 'office-'||item.key then raise exception 'Invalid office'; end if;
   else
     if s is not distinct from previous->'sessions'->item.key then continue; end if;
     if s->>'key' is distinct from item.key then raise exception 'Invalid session'; end if;
   end if;
   model:=models->sid;
   if model is null then raise exception 'Missing session details'; end if;
   r:=s->'result';
   pct:=least(99,greatest(0,coalesce((model->>'percent')::int,0)));
   if r is not null then
     select * into result_row from public.lab_results where user_id=u and id=(r->>'key')::uuid and lab=lid and mode=s->>'mode';
     if not found then raise exception 'No matching submission'; end if;
     if result_row.passed then pct:=100; end if;
   end if;
   insert into public.laboratory_sessions as existing(user_id,session_id,lab_id,mode,started_at,submitted)
   values(u,sid,lid,s->>'mode',to_timestamp((s->>'started')::double precision/1000),r is not null)
   on conflict(user_id,session_id) do update set submitted=excluded.submitted,updated_at=now()
    where existing.lab_id=excluded.lab_id and existing.mode=excluded.mode and not existing.submitted;
   if not found then raise exception 'Submitted session is locked'; end if;
   insert into public.laboratory_progress values(u,sid,pct,now()) on conflict(user_id,session_id) do update set percent=excluded.percent,updated_at=now();
   insert into public.laboratory_configurations values(u,sid,w,now()) on conflict(user_id,session_id) do update set configuration=excluded.configuration,updated_at=now();
   insert into public.learning_progress(user_id,path_id,percent)
     select u,l.path_id,pct from public.learning_modules l where l.id=lid
     on conflict(user_id,path_id) do update set percent=greatest(public.learning_progress.percent,excluded.percent),updated_at=now();
   if pct=100 then insert into public.lesson_completions(user_id,lesson_id) values(u,lid) on conflict do nothing; end if;
   if lid='desk' then
     update public.tickets t set priority=coalesce(nullif(w#>>'{support,triage}',''),cat.priority)
       from public.ticket_categories cat where t.user_id=u and t.session_id=sid and t.scenario=cat.id;
   end if;
   perform lab_private.project_state(u,sid,model,lid='desk');
   if r is not null and s->>'mode'='Assessment' then
     insert into public.assessment_attempts(user_id,attempt_id,session_id,lab_id) values(u,result_row.id,sid,lid);
     insert into public.assessment_results(user_id,attempt_id,passed,score) values(u,result_row.id,result_row.passed,result_row.score);
     insert into public.assessment_answers(user_id,attempt_id,lab_id,position,done)
       select u,result_row.id,lid,q.position,coalesce((r->'checks'->(q.position-1)->>'done')::boolean,false)
       from public.assessment_questions q where q.lab_id=lid;
   end if;
 end loop;
 return new_revision;
end $$;
revoke all on function lab_private.validate_result(),lab_private.project_state(uuid,text,jsonb,boolean),public.lab_save(jsonb,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.lab_save(jsonb,uuid,uuid,jsonb) to authenticated;
commit;
