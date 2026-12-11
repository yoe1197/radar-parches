-- Radar de parches: KEV (CISA) + EPSS (FIRST) cruzados con el inventario del equipo de TI.

-- Catálogo de vulnerabilidades explotadas (lo llena la Edge Function sync-kev).
create table if not exists public.vulns (
  cve_id          text primary key,
  vendor          text not null,
  product         text not null,
  name            text,
  description     text,
  required_action text,
  date_added      date,
  due_date        date,
  ransomware      text,
  cwes            text[] default '{}',
  epss            double precision,
  percentile      double precision,
  updated_at      timestamptz default now()
);
create index if not exists vulns_vendor_product on public.vulns (lower(vendor), lower(product));
create index if not exists vulns_date_added on public.vulns (date_added desc);

-- Inventario que mantiene el equipo (activo -> producto).
create table if not exists public.inventory (
  id          uuid primary key default gen_random_uuid(),
  team        text not null default 'demo',
  asset       text not null,
  vendor      text not null,
  product     text not null,
  exposure    text not null default 'interna' check (exposure in ('internet','interna')),
  criticality int  not null default 2 check (criticality between 1 and 3),
  created_at  timestamptz default now()
);

-- Decisiones del equipo sobre cada parche (se comparten en tiempo real).
create table if not exists public.patch_actions (
  id         uuid primary key default gen_random_uuid(),
  team       text not null default 'demo',
  cve_id     text not null references public.vulns(cve_id) on delete cascade,
  asset      text,
  status     text not null check (status in ('programado','parchado','aceptado')),
  window_at  date,
  created_at timestamptz default now()
);

-- Bitácora de sincronizaciones.
create table if not exists public.sync_runs (
  id        bigint generated always as identity primary key,
  ran_at    timestamptz default now(),
  kev_total int,
  new_cves  int,
  epss_rows int,
  newest    text[]
);

alter table public.vulns         enable row level security;
alter table public.inventory     enable row level security;
alter table public.patch_actions enable row level security;
alter table public.sync_runs     enable row level security;

-- Demo pública: todos leen; el inventario y las decisiones se escriben con la llave pública.
-- vulns y sync_runs solo los escribe la Edge Function (service role).
create policy "vulns lectura"     on public.vulns         for select using (true);
create policy "sync lectura"      on public.sync_runs     for select using (true);
create policy "inv lectura"       on public.inventory     for select using (true);
create policy "inv alta"          on public.inventory     for insert with check (char_length(asset) <= 80 and char_length(team) <= 40);
create policy "inv baja"          on public.inventory     for delete using (true);
create policy "acciones lectura"  on public.patch_actions for select using (true);
create policy "acciones alta"     on public.patch_actions for insert with check (char_length(team) <= 40);

alter publication supabase_realtime add table public.inventory, public.patch_actions, public.sync_runs, public.vulns;

-- Inventario de ejemplo para el equipo "demo".
insert into public.inventory (team, asset, vendor, product, exposure, criticality) values
  ('demo','vpn-perimetro','Fortinet','FortiOS','internet',3),
  ('demo','firewall-dc','Palo Alto Networks','PAN-OS','internet',3),
  ('demo','acceso-remoto','Ivanti','Connect Secure','internet',3),
  ('demo','correo','Microsoft','Exchange Server','internet',3),
  ('demo','estaciones','Microsoft','Windows','interna',2),
  ('demo','virtualizacion','VMware','vCenter Server','interna',3),
  ('demo','wiki-ti','Atlassian','Confluence','interna',2),
  ('demo','apps-java','Apache','Tomcat','internet',2),
  ('demo','gateway-citrix','Citrix','NetScaler','internet',3),
  ('demo','router-core','Cisco','IOS XE','interna',3),
  ('demo','ci-cd','Jenkins','Jenkins','interna',2),
  ('demo','navegadores','Google','Chromium V8','interna',1);
