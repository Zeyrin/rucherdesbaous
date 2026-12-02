-- Schéma Supabase pour l'appli Rucher des Baous.
-- À exécuter une fois dans Supabase → SQL Editor → New query → Run.

create table if not exists public.records (
  id uuid primary key,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create index if not exists records_synced_at_idx on public.records (synced_at);
create index if not exists records_kind_idx on public.records (kind);

-- Horodatage serveur + "la modification la plus récente gagne"
create or replace function public.records_before_write()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null; -- on garde la version la plus récente
  end if;
  new.synced_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

-- Sécurité : seuls les utilisateurs connectés (comptes créés par vous) ont accès.
alter table public.records enable row level security;

drop policy if exists "membres lecture" on public.records;
create policy "membres lecture" on public.records
  for select to authenticated using (true);

drop policy if exists "membres ecriture" on public.records;
create policy "membres ecriture" on public.records
  for insert to authenticated with check (true);

drop policy if exists "membres modification" on public.records;
create policy "membres modification" on public.records
  for update to authenticated using (true) with check (true);

-- Pas de suppression physique : l'appli marque les fiches "deleted".
