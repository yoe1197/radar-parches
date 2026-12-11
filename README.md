# Radar de parches

Previsualizador de oportunidades de parcheo para el equipo de TI. Cruza la infraestructura que mantiene el equipo con lo que **ya se está explotando** y con lo que **probablemente se explote**, en una red 3D navegable.

- **CISA KEV**: vulnerabilidades con explotación confirmada (se actualiza a diario).
- **FIRST EPSS**: probabilidad de explotación en los próximos 30 días.
- **Próximo paso**: probabilidad por proveedor de una nueva entrada en KEV en 30 días (Poisson con más peso a los meses recientes) y una **red neuronal LSTM** (TensorFlow.js, entrenada en el navegador) que pronostica la carga mensual de parches, comparada contra una línea base.

## Supabase
- **Database**: `vulns`, `inventory`, `patch_actions`, `sync_runs` (RLS activado).
- **Edge Function** `sync-kev`: baja KEV y EPSS y los guarda.
- **Realtime**: el inventario, las ventanas de parche y las sincronizaciones se ven al instante en todo el equipo.

Usa el parámetro `?equipo=nombre` para separar inventarios. Solo usa fuentes públicas; no escanea ninguna red.
