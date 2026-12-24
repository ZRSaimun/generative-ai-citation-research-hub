create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  insert into public.users(id,email,role)
  values(
    new.id,
    new.email,
    case
      when not exists (select 1 from public.users where role='admin'::public.app_role)
        then 'admin'::public.app_role
      else 'viewer'::public.app_role
    end
  )
  on conflict(id) do nothing;
  return new;
end;
$$;

create policy users_admin_update on public.users
  for update to authenticated
  using (public.current_role()='admin')
  with check (public.current_role()='admin');

grant update on public.users to authenticated;
