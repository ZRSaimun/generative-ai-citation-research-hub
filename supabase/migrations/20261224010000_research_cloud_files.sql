create table if not exists public.research_files(
  id uuid primary key default gen_random_uuid(),
  file_number bigint generated always as identity unique,
  display_name text not null check (char_length(display_name) between 1 and 200),
  original_file_name text not null check (char_length(original_file_name) between 1 and 255),
  mime_type text not null default 'application/octet-stream',
  file_size bigint not null check (file_size >= 0 and file_size <= 52428800),
  storage_path text not null unique,
  sha256 text not null unique check (sha256 ~ '^[a-f0-9]{64}$'),
  description text not null default '' check (char_length(description) <= 2000),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.research_files enable row level security;

create policy research_files_auth_read on public.research_files
  for select to authenticated using (true);

create policy research_files_collector_insert on public.research_files
  for insert to authenticated
  with check (public.current_role() in ('admin','collector') and uploaded_by = auth.uid());

create or replace function public.prevent_research_file_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'Research cloud files are append-only.';
end;
$$;

drop trigger if exists research_files_immutable on public.research_files;
create trigger research_files_immutable
  before update or delete on public.research_files
  for each row execute procedure public.prevent_research_file_mutation();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'research-files',
  'research-files',
  false,
  52428800,
  array[
    'application/pdf', 'text/plain', 'text/markdown', 'text/csv',
    'application/json', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint', 'image/png', 'image/jpeg', 'application/zip'
  ]
)
on conflict (id) do update set file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types,
  public = false;

drop policy if exists research_files_storage_read on storage.objects;
create policy research_files_storage_read on storage.objects
  for select to authenticated using (bucket_id = 'research-files');

drop policy if exists research_files_storage_insert on storage.objects;
create policy research_files_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'research-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

revoke update, delete on public.research_files from authenticated;
grant select, insert on public.research_files to authenticated;
