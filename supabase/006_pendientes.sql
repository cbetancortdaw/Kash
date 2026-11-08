alter table public.transactions
  add column if not exists status text not null default 'completado'
    check (status in ('pendiente', 'completado')),
  add column if not exists completed_at timestamptz;

alter table public.transactions
  add constraint transactions_completed_at_check
  check (status = 'completado' or completed_at is null);

create index if not exists transactions_user_status_date_idx
  on public.transactions (user_id, status, date);