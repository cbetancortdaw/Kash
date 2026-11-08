-- 1) Cobros repetidos (una fila por cada serie, por ejemplo "Spotify")
create table public.recurring_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  start_date date not null,
  end_date date,
  day_of_month smallint not null check (day_of_month between 1 and 31),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);

alter table public.recurring_items enable row level security;

create policy "recurrentes_select_propios" on public.recurring_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.recurring_items from anon, authenticated;
grant select on public.recurring_items to authenticated;

-- 2) Cada mes de una serie es un movimiento enlazado a ella
alter table public.transactions
  add column if not exists recurring_id uuid
    references public.recurring_items(id) on delete set null,
  add column if not exists occurrence_date date;

alter table public.transactions
  add constraint transactions_recurring_occurrence_key
  unique (recurring_id, occurrence_date);

create index if not exists transactions_recurring_idx
  on public.transactions (recurring_id);

-- 3) Los datos de enlace no se pueden tocar desde la app, solo desde las funciones
revoke update on public.transactions from anon, authenticated;
grant update (category_id, amount_cents, date, note, status, completed_at)
  on public.transactions to authenticated;

revoke insert on public.transactions from anon, authenticated;
grant insert (category_id, amount_cents, date, note, status, completed_at)
  on public.transactions to authenticated;

-- 4) Fecha de hoy en España
create or replace function public.hoy_madrid()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Europe/Madrid')::date $$;

-- 5) Crea los movimientos de cada mes que falten (uso interno)
create or replace function public.generate_recurring(
  p_user uuid,
  p_from date,
  p_to date,
  p_recurring uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mes_actual date := date_trunc('month', public.hoy_madrid())::date;
begin
  insert into public.transactions
    (user_id, category_id, amount_cents, date, note, status, completed_at,
     recurring_id, occurrence_date)
  select
    r.user_id, r.category_id, r.amount_cents, occ.fecha, r.note,
    case when m.mes < mes_actual then 'completado' else 'pendiente' end,
    case when m.mes < mes_actual then now() end,
    r.id, occ.fecha
  from public.recurring_items r
  cross join (
    select g::date as mes
    from generate_series(
      date_trunc('month', p_from)::date,
      date_trunc('month', p_to)::date,
      interval '1 month'
    ) as g
  ) m
  cross join lateral (
    select (m.mes + (least(
      r.day_of_month,
      extract(day from (m.mes + interval '1 month - 1 day'))::int
    ) - 1))::date as fecha
  ) occ
  where r.user_id = p_user
    and (p_recurring is null or r.id = p_recurring)
    and occ.fecha >= r.start_date
    and (r.end_date is null or occ.fecha <= r.end_date)
  on conflict (recurring_id, occurrence_date) do nothing;
end;
$$;

-- 6) Al abrir un mes, se completan los cobros que falten
create or replace function public.ensure_recurring_month(p_month date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  hoy date := public.hoy_madrid();
begin
  if uid is null then
    raise exception 'No autenticado' using errcode = '28000';
  end if;
  if p_month < (hoy - interval '5 years')::date
     or p_month > (hoy + interval '5 years')::date then
    return;
  end if;
  perform public.generate_recurring(uid, p_month, p_month);
end;
$$;

-- 7) Crear un cobro repetido
create or replace function public.create_recurring(
  p_category_id uuid,
  p_amount_cents bigint,
  p_start date,
  p_end date,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  hoy date := public.hoy_madrid();
  nuevo uuid;
begin
  if uid is null then
    raise exception 'No autenticado' using errcode = '28000';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'El importe no es válido.';
  end if;
  if p_start is null
     or p_start < (hoy - interval '5 years')::date
     or p_start > (hoy + interval '5 years')::date then
    raise exception 'La fecha de inicio no es válida.';
  end if;
  if p_end is not null and p_end < p_start then
    raise exception 'La fecha final no puede ser anterior a la de inicio.';
  end if;
  if not exists (select 1 from public.categories where id = p_category_id) then
    raise exception 'La categoría no existe.';
  end if;

  insert into public.recurring_items
    (user_id, category_id, amount_cents, start_date, end_date, day_of_month, note)
  values (
    uid, p_category_id, p_amount_cents, p_start, p_end,
    extract(day from p_start)::int,
    nullif(left(trim(coalesce(p_note, '')), 200), '')
  )
  returning id into nuevo;

  -- Se crean los meses desde el inicio hasta el mes actual
  perform public.generate_recurring(uid, p_start, greatest(p_start, hoy), nuevo);
  return nuevo;
end;
$$;

-- 8) Cambiar la fecha final (null = siempre) o dejar de repetir
create or replace function public.set_recurring_end(p_recurring uuid, p_end date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r public.recurring_items%rowtype;
begin
  if uid is null then
    raise exception 'No autenticado' using errcode = '28000';
  end if;

  select * into r from public.recurring_items
  where id = p_recurring and user_id = uid;
  if not found then
    raise exception 'No se encontró la repetición.';
  end if;

  if p_end is null then
    update public.recurring_items set end_date = null where id = r.id;
    return;
  end if;

  -- Se quitan los pendientes posteriores; lo completado se conserva
  delete from public.transactions
  where recurring_id = r.id and user_id = uid
    and status = 'pendiente' and occurrence_date > p_end;

  if p_end < r.start_date then
    delete from public.recurring_items where id = r.id;
  else
    update public.recurring_items set end_date = p_end where id = r.id;
  end if;
end;
$$;

-- 9) Permisos: solo los usuarios con sesión pueden usar las funciones públicas
revoke execute on function public.generate_recurring(uuid, date, date, uuid)
  from public, anon, authenticated;

revoke execute on function public.ensure_recurring_month(date) from public, anon;
grant execute on function public.ensure_recurring_month(date) to authenticated;

revoke execute on function public.create_recurring(uuid, bigint, date, date, text)
  from public, anon;
grant execute on function public.create_recurring(uuid, bigint, date, date, text)
  to authenticated;

revoke execute on function public.set_recurring_end(uuid, date) from public, anon;
grant execute on function public.set_recurring_end(uuid, date) to authenticated;