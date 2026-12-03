insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('approval-media','approval-media',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm']);

create function public.can_submit_review(target text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.clients c where c.id=target and (
 exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')
 or exists(select 1 from public.client_memberships m where m.client_id=c.id and m.user_id=auth.uid() and m.role in ('operator','strategist','admin','owner'))
 or exists(select 1 from public.workspace_memberships m where m.workspace_id=c.workspace_id and m.user_id=auth.uid() and m.role in ('operator','strategist','admin','owner'))))
$$;
create policy review_upload on storage.objects for insert to authenticated with check (
 bucket_id='approval-media' and (storage.foldername(name))[2]=auth.uid()::text and public.can_submit_review((storage.foldername(name))[1]));
create policy review_preview on storage.objects for select to authenticated using (
 bucket_id='approval-media' and (public.can_submit_review((storage.foldername(name))[1])
 or exists(select 1 from public.client_memberships m where m.client_id=(storage.foldername(name))[1] and m.user_id=auth.uid())
 or exists(select 1 from public.workspace_memberships m join public.clients c on c.workspace_id=m.workspace_id where c.id=(storage.foldername(name))[1] and m.user_id=auth.uid())));
create function public.submit_review_media(target text, upload_id uuid, caption text, filename text) returns text
language plpgsql security definer set search_path='' as $$
declare
 object_key text := target||'/'||auth.uid()::text||'/'||upload_id::text;
 record_id text := 'upload-'||upload_id::text;
 media_type text;
begin
 if not public.can_submit_review(target) then raise exception 'Upload permission required'; end if;
 if nullif(trim(caption),'') is null or length(caption)>10000 then raise exception 'Enter a caption of up to 10000 characters'; end if;
 select metadata->>'mimetype' into media_type from storage.objects where bucket_id='approval-media' and name=object_key;
 if media_type is null then raise exception 'Upload not found'; end if;
 perform pg_advisory_xact_lock(hashtextextended(record_id,0));
 if exists(select 1 from public.assets where id=record_id and client_id=target and url='/api/review-media?key='||object_key) then return record_id; end if;
 insert into public.assets(id,client_id,name,asset_type,status,url) values(record_id,target,left(filename,240),case when media_type like 'video/%' then 'Video' else 'Photo' end,'Ready','/api/review-media?key='||object_key);
 insert into public.posts(id,client_id,platform,content,cta,publish_date,goal,status) values(record_id,target,'Instagram',trim(caption),'',current_date,'','Draft');
 insert into public.post_assets(post_id,asset_id) values(record_id,record_id);
 insert into public.approval_requests(id,workspace_id,client_id,entity_type,entity_id,summary,requester_name,status,requested_at)
 select record_id,c.workspace_id,target,'post',record_id,left(trim(caption),100),coalesce((select full_name from public.profiles where id=auth.uid()),'Marketing team'),'Pending',now() from public.clients c where c.id=target;
 return record_id;
end $$;
revoke all on function public.submit_review_media(text,uuid,text,text), public.can_submit_review(text) from public, anon;
grant execute on function public.submit_review_media(text,uuid,text,text), public.can_submit_review(text) to authenticated;
