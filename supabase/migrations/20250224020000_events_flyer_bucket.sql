-- Fix: create public storage bucket for event flyers
-- Run this migration after 20250224010000_events_schema.sql

-- Create the bucket as public (safe to re-run)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'event-flyers', 'event-flyers', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where not exists (select 1 from storage.buckets where id = 'event-flyers');

-- If bucket already exists but is private, make it public
update storage.buckets set public = true where id = 'event-flyers' and public = false;

-- RLS policies for the bucket (allow authenticated uploads, public reads)
create policy "Authenticated users can upload event flyers"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'event-flyers');

create policy "Anyone can view event flyers"
  on storage.objects for select
  using (bucket_id = 'event-flyers');
