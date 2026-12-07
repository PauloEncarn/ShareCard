-- Buyer-reported purchases. The browser never writes this table directly;
-- the ShareCard route validates the buyer, workspace and allocation first.
create table if not exists public.purchase_disputes (
  id uuid primary key default gen_random_uuid(),
  master_id uuid not null references public.profiles(id) on delete cascade,
  buyer_account_id uuid not null references public.profiles(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  transaction_source_id text not null,
  merchant text not null,
  cents bigint not null,
  reason text check (char_length(reason) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (master_id, buyer_account_id, transaction_source_id)
);

create index if not exists purchase_disputes_master_status_idx
on public.purchase_disputes (master_id, status, created_at desc);

alter table public.purchase_disputes enable row level security;

create policy "members read own disputes" on public.purchase_disputes
for select using (
  buyer_account_id = auth.uid() or public.is_space_master(master_id)
);
