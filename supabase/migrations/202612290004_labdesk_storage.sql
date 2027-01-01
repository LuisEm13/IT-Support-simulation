-- LabDesk only. project_ref = txbtnravlqseugsulzdk
begin;
-- PDFs are generated locally from verified records. GLBs remain static assets.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('profile-avatars','profile-avatars',false,2097152,array['image/png','image/jpeg','image/webp']),
('lab-attachments','lab-attachments',false,5242880,array['image/png','image/jpeg','text/plain','application/pdf'])
on conflict(id) do nothing;
create policy lab_private_avatar_read on storage.objects for select to authenticated
 using(bucket_id='profile-avatars' and (select lab_private.active()) and split_part(name,'/',1)=(select auth.uid())::text);
create policy lab_private_avatar_upload on storage.objects for insert to authenticated
 with check(bucket_id='profile-avatars' and (select lab_private.active()) and split_part(name,'/',1)=(select auth.uid())::text and name ~ '^[a-f0-9-]+/[a-f0-9-]+\.(png|jpeg|webp)$');
create policy lab_private_files_read on storage.objects for select to authenticated
 using(bucket_id='lab-attachments' and (select lab_private.active()) and split_part(name,'/',1)=(select auth.uid())::text
 and exists(select from public.tickets where user_id=(select auth.uid()) and session_id=split_part(name,'/',2)));
create policy lab_private_files_upload on storage.objects for insert to authenticated
 with check(bucket_id='lab-attachments' and (select lab_private.active()) and split_part(name,'/',1)=(select auth.uid())::text
 and name ~ '^[a-f0-9-]+/[a-zA-Z0-9_-]+/[a-f0-9-]+\.(png|jpeg|pdf|txt)$'
 and exists(select from public.tickets where user_id=(select auth.uid()) and session_id=split_part(name,'/',2) and status<>'Closed'));
create policy lab_attachment_record on public.ticket_attachments for insert to authenticated
 with check(user_id=(select auth.uid()) and (select lab_private.active())
 and exists(select from storage.objects where bucket_id='lab-attachments' and name=path));
grant insert(user_id,session_id,path,filename) on public.ticket_attachments to authenticated;
create policy lab_private_remove on storage.objects for delete to authenticated
 using(bucket_id in ('profile-avatars','lab-attachments') and (select lab_private.active()) and split_part(name,'/',1)=(select auth.uid())::text);
create policy lab_remove_attachment_record on public.ticket_attachments for delete to authenticated
 using(user_id=(select auth.uid()) and (select lab_private.active()));
grant delete on public.ticket_attachments to authenticated;
commit;
