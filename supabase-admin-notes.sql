create table if not exists public.notas_administrativas (
  id uuid primary key default gen_random_uuid(),
  tutor text not null,
  mascota text not null,
  telefono text not null,
  version_texto text not null,
  signed_at timestamptz not null,
  author_id uuid not null references auth.users(id) on delete restrict,
  author_email text not null,
  note text not null check (char_length(btrim(note)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists notas_administrativas_identity_idx
  on public.notas_administrativas (tutor, mascota, telefono, version_texto, signed_at);

create index if not exists notas_administrativas_created_at_idx
  on public.notas_administrativas (created_at);

alter table public.notas_administrativas enable row level security;

revoke all on table public.notas_administrativas from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert on table public.notas_administrativas to authenticated;

drop policy if exists "Team can read admin notes" on public.notas_administrativas;
create policy "Team can read admin notes"
  on public.notas_administrativas
  for select
  to authenticated
  using (true);

drop policy if exists "Team can add admin notes" on public.notas_administrativas;
create policy "Team can add admin notes"
  on public.notas_administrativas
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and author_email = (select auth.jwt() ->> 'email')
  );

notify pgrst, 'reload schema';
