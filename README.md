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

## Asistente
No hace falta saber exactamente qué infraestructura tiene el equipo: el asistente guía con 7 preguntas por área (acceso remoto, firewall, correo, servidores, desarrollo, computadoras, red) o entiende descripciones libres ("tenemos una VPN Fortinet, correo en Office 365 y servidores Windows") y propone los productos con historial de explotación para confirmar. También responde: qué parchar primero, si lo explotado esta semana te afecta, qué viene el próximo mes y qué está vencido. Muestra sus pasos.

## Desplegar en Vercel
Es un sitio estático: importa el repo en Vercel con Framework "Other", sin comando de build y con la raíz como carpeta de salida. No necesita variables de entorno: la URL de Supabase y la llave pública (anon) están en `app.js`, y la seguridad la ponen las políticas RLS. Las llaves privadas viven solo en Supabase.
