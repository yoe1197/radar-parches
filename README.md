# Radar de parches

**Qué parchar primero y qué viene después, para el equipo de TI.**

Radar de parches es un previsualizador de oportunidades de mantenimiento y seguridad. Cruza la infraestructura que mantiene el equipo con lo que atacantes reales **ya están explotando** y con lo que **probablemente se explote**. Todo se ve en una red 3D navegable.

## Para quién
Equipos de TI que tienen que decidir con poco tiempo qué actualizar, en qué orden y cuándo programar las ventanas de mantenimiento. También sirve para quien es nuevo en seguridad: la herramienta explica cada término y lo que significa en la operación.

## Qué resuelve
- **Prioriza con evidencia, no con intuición.** Solo muestra vulnerabilidades con explotación confirmada y las ordena de 0 a 100 según su probabilidad de explotación, si el activo está expuesto a internet, qué tan crítico es, si se ha usado en ransomware y qué tan reciente es.
- **Explica el porqué.** Cada vulnerabilidad muestra de dónde sale su prioridad y qué acción recomienda CISA.
- **Anticipa el próximo paso.** Estima la probabilidad de que cada proveedor del stack tenga una nueva vulnerabilidad explotada en los próximos 30 días. Una red neuronal LSTM pronostica la carga de parches del mes y se compara con pronósticos simples de referencia.
- **Coordina al equipo en tiempo real.** Programar una ventana, marcar un parche como aplicado o aceptar un riesgo se ve al instante para todos.

## Qué ves
- **Red 3D:** los activos del equipo son poliedros de vidrio. Cada esfera es una vulnerabilidad explotada: su tamaño es la probabilidad de explotación y su color, el estado (alta, media, baja, programada, parchada). Los nodos pequeños agrupan las vulnerabilidades por patrón de ataque. También aparece lo que se explotó en los últimos 30 días aunque no toque tu inventario, como señal temprana.
- **Filtros** para quitar lo que estorba, y una **vista por ejes** intercambiables: probabilidad, recencia, prioridad, criticidad y vencimiento.
- **Asistente:** quien no sabe exactamente qué infraestructura tiene puede armar el inventario con preguntas sencillas por área, o describiéndola con sus palabras. También responde preguntas como «¿qué parcho primero?», «¿me afecta lo explotado esta semana?» o «¿qué es EPSS?».
- **Ayuda integrada** con un recorrido guiado, la leyenda de la red y un glosario que explica qué es cada término y qué significa en la operación.

## Fuentes de datos
- **CISA KEV:** catálogo de vulnerabilidades explotadas conocidas, actualizado a diario.
- **FIRST EPSS:** probabilidad de explotación en los próximos 30 días.

Solo usa información pública. No escanea ni toca ninguna red o sistema.
