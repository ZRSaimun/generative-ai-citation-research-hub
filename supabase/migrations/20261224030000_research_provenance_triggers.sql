create or replace function public.log_research_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log(user_id, action, object_type, object_id, details)
  values (
    auth.uid(),
    case when TG_OP = 'INSERT' then 'create' else lower(TG_OP) end,
    TG_TABLE_NAME,
    new.id,
    jsonb_build_object('source', 'database_trigger', 'table', TG_TABLE_NAME)
  );
  return new;
end;
$$;

drop trigger if exists citation_audit_change_log on public.citation_audits;
create trigger citation_audit_change_log after insert on public.citation_audits for each row execute function public.log_research_change();

drop trigger if exists correction_record_change_log on public.correction_records;
create trigger correction_record_change_log after insert on public.correction_records for each row execute function public.log_research_change();

drop trigger if exists research_file_change_log on public.research_files;
create trigger research_file_change_log after insert on public.research_files for each row execute function public.log_research_change();
