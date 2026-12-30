create table if not exists public.consentimiento_correcciones (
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

create index if not exists consentimiento_correcciones_identity_idx
  on public.consentimiento_correcciones (tutor, mascota, telefono, version_texto, signed_at);

create index if not exists consentimiento_correcciones_created_at_idx
  on public.consentimiento_correcciones (created_at);

alter table public.consentimiento_correcciones enable row level security;

revoke all on table public.consentimiento_correcciones from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert on table public.consentimiento_correcciones to authenticated;

drop policy if exists "Team can read consent corrections" on public.consentimiento_correcciones;
create policy "Team can read consent corrections"
  on public.consentimiento_correcciones
  for select
  to authenticated
  using (true);

drop policy if exists "Team can add consent corrections" on public.consentimiento_correcciones;
create policy "Team can add consent corrections"
  on public.consentimiento_correcciones
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and author_email = (select auth.jwt() ->> 'email')
  );
