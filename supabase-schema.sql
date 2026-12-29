create table if not exists public.grooming_consents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  signed_at timestamptz not null default now(),
  consent_version text not null,
  arrival_at timestamptz not null,
  estimated_pickup time not null,
  guardian_name text not null,
  guardian_id text not null,
  guardian_phone text not null,
  guardian_address text not null,
  alternate_name text not null,
  alternate_phone text not null,
  pet_name text not null,
  species text not null check (species in ('Canino', 'Felino')),
  breed text not null,
  sex text not null check (sex in ('Hembra', 'Macho')),
  age text not null,
  weight_kg numeric(7, 2) not null check (weight_kg >= 0),
  vaccines_current boolean not null,
  health_conditions text[] not null check (cardinality(health_conditions) > 0),
  health_details text not null default '',
  medications text not null,
  services text[] not null check (cardinality(services) > 0),
  other_service text not null default '',
  grooming_instructions text not null,
  agreed_price_cop bigint not null check (agreed_price_cop >= 0),
  intake_condition text not null,
  belongings text not null,
  declarations text[] not null,
  emergency_choice text not null check (
    emergency_choice in (
      'Atención inmediata y llamada simultánea',
      'Llamar antes; atender si peligra la vida'
    )
  ),
  photo_video_consent boolean not null default true check (photo_video_consent),
  personal_data_consent boolean not null default true check (personal_data_consent),
  whatsapp_promotions boolean not null,
  terms_accepted boolean not null default true check (terms_accepted),
  signature_data text not null
);

create index if not exists grooming_consents_guardian_name_idx
  on public.grooming_consents (guardian_name);

create index if not exists grooming_consents_pet_name_idx
  on public.grooming_consents (pet_name);

alter table public.grooming_consents enable row level security;

revoke all on table public.grooming_consents from public, anon, authenticated;
grant usage on schema public to anon, authenticated;

grant insert (
  consent_version,
  arrival_at,
  estimated_pickup,
  guardian_name,
  guardian_id,
  guardian_phone,
  guardian_address,
  alternate_name,
  alternate_phone,
  pet_name,
  species,
  breed,
  sex,
  age,
  weight_kg,
  vaccines_current,
  health_conditions,
  health_details,
  medications,
  services,
  other_service,
  grooming_instructions,
  agreed_price_cop,
  intake_condition,
  belongings,
  declarations,
  emergency_choice,
  photo_video_consent,
  personal_data_consent,
  whatsapp_promotions,
  terms_accepted,
  signature_data
) on public.grooming_consents to anon;

grant select on public.grooming_consents to authenticated;

drop policy if exists "Public can submit consents" on public.grooming_consents;
create policy "Public can submit consents"
  on public.grooming_consents
  for insert
  to anon
  with check (true);

drop policy if exists "Team can read consents" on public.grooming_consents;
create policy "Team can read consents"
  on public.grooming_consents
  for select
  to authenticated
  using (true);
