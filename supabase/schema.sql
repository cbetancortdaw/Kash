-- Categorías
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 50),
  type text not null check (type in ('gasto', 'ingreso')),
  created_at timestamptz not null default now(),
  unique (user_id, type, name)
);

-- Movimientos
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  category_id uuid not null
    references public.categories(id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  date date not null default current_date,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);

create index transactions_user_date_idx
  on public.transactions (user_id, date desc);
create index transactions_category_idx
  on public.transactions (category_id);

-- Seguridad: activar RLS
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

-- Políticas de categorías
create policy "categorias_select_propias" on public.categories
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "categorias_insert_propias" on public.categories
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "categorias_update_propias" on public.categories
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "categorias_delete_propias" on public.categories
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas de movimientos (la categoría también tiene que ser del usuario)
create policy "movimientos_select_propios" on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "movimientos_insert_propios" on public.transactions
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = (select auth.uid())
    )
  );

create policy "movimientos_update_propios" on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = (select auth.uid())
    )
  );

create policy "movimientos_delete_propios" on public.transactions
  for delete to authenticated
  using ((select auth.uid()) = user_id);