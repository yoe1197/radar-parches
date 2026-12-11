-- Tablero y calendario: quién movió cada tarea y la opción de regresarla a pendiente.
alter table public.patch_actions drop constraint if exists patch_actions_status_check;
alter table public.patch_actions add constraint patch_actions_status_check
  check (status in ('pendiente','programado','parchado','aceptado'));
alter table public.patch_actions add column if not exists actor text check (char_length(actor) <= 60);
alter table public.patch_actions add column if not exists created_by uuid default auth.uid();
alter table public.patch_actions add column if not exists note text check (char_length(note) <= 280);
alter table public.inventory add column if not exists created_by uuid default auth.uid();
create index if not exists patch_actions_team_cve on public.patch_actions (team, cve_id, created_at desc);
