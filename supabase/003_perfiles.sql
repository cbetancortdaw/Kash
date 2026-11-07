-- 1) Tabla de perfiles (una fila por usuario)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null
    check (char_length(trim(display_name)) between 1 and 50),
  accepted_terms_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Seguridad: cada usuario solo ve su perfil y solo puede cambiar su nombre
alter table public.profiles enable row level security;

create policy "perfil_select_propio" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "perfil_update_propio" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- 3) Mantener updated_at al día
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- 4) Perfiles para los usuarios que ya existen (nombre = parte del correo antes de la @)
insert into public.profiles (id, display_name)
select
  id,
  left(coalesce(
    nullif(trim(raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(email, '@', 1), ''),
    'Usuario'
  ), 50)
from auth.users
on conflict (id) do nothing;

-- 5) Perfil automático para cada usuario nuevo, con los datos del registro
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nombre text;
begin
  nombre := left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 50);
  if nombre = '' then
    nombre := left(split_part(coalesce(new.email, ''), '@', 1), 50);
  end if;
  if nombre = '' then
    nombre := 'Usuario';
  end if;

  insert into public.profiles (id, display_name, accepted_terms_at)
  values (
    new.id,
    nombre,
    case when new.raw_user_meta_data ->> 'accepted_terms' = 'true' then now() end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;