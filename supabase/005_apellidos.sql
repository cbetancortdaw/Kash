-- 1) Nueva columna de apellidos
alter table public.profiles
  add column if not exists last_name text
  check (last_name is null or char_length(trim(last_name)) between 1 and 80);

-- 2) El usuario puede editar su nombre y sus apellidos, y nada más
grant update (display_name, last_name) on public.profiles to authenticated;

-- 3) El perfil automático del registro ahora guarda también los apellidos
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nombre text;
  apellidos text;
begin
  nombre := left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 50);
  if nombre = '' then
    nombre := left(split_part(coalesce(new.email, ''), '@', 1), 50);
  end if;
  if nombre = '' then
    nombre := 'Usuario';
  end if;

  apellidos := left(trim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), 80);

  insert into public.profiles (id, display_name, last_name, accepted_terms_at)
  values (
    new.id,
    nombre,
    nullif(apellidos, ''),
    case when new.raw_user_meta_data ->> 'accepted_terms' = 'true' then now() end
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;