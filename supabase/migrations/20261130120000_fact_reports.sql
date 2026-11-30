-- Kart bildirimi: kullanicilar kartta hata bildirir. Okuma/guncelleme/silme istemciye kapali.
create table if not exists public.fact_reports (
  id uuid primary key default gen_random_uuid(),
  fact_id uuid not null references public.facts(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  reason text not null check (reason in ('wrong_information','typo','irrelevant_image','wrong_source','other')),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'new' check (status in ('new','resolved','invalid')),
  created_at timestamptz not null default now()
);

-- hesapli kullanici ayni karta bir kez
create unique index if not exists fact_reports_user_fact_uniq
  on public.fact_reports (user_id, fact_id) where user_id is not null;
create index if not exists fact_reports_status_created_idx
  on public.fact_reports (status, created_at desc);

alter table public.fact_reports enable row level security;

drop policy if exists "Anyone can create fact reports" on public.fact_reports;
create policy "Anyone can create fact reports" on public.fact_reports
  for insert with check (user_id is null or auth.uid() = user_id);
