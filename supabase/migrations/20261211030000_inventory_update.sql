-- El asistente y el panel de detalle ajustan exposición y criticidad de un activo.
create policy "inv cambio" on public.inventory for update using (true)
  with check (exposure in ('internet','interna') and criticality between 1 and 3);
