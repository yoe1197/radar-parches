// Asistente del radar (español / inglés): guía a quien no sabe exactamente qué infraestructura tiene
// y responde preguntas sobre el radar. Entiende los dos idiomas sin importar el que esté activo.
// Corre en el navegador sobre los datos ya cargados de Supabase y muestra sus pasos.

const AREAS = [
  { id: "vpn", exp: "internet", crit: 3, label: ["VPN / acceso remoto", "VPN / remote access"],
    q: ["¿Cómo entra la gente desde fuera de la oficina? (VPN o acceso remoto)", "How do people connect from outside the office? (VPN or remote access)"],
    hint: ["Las VPN siempre están expuestas a internet y son lo primero que atacan.", "VPNs are always internet-facing and are the first thing attackers go after."],
    picks: [["Fortinet", "FortiOS"], ["Ivanti", "Connect Secure"], ["Palo Alto Networks", "PAN-OS"], ["Cisco", "Adaptive Security Appliance"], ["SonicWall", "SMA"], ["Citrix", "NetScaler"], ["Check Point", "Quantum"]] },
  { id: "firewall", exp: "internet", crit: 3, label: ["Firewall", "Firewall"],
    q: ["¿Qué firewall protege la red?", "Which firewall protects the network?"],
    hint: ["Si no sabes, busca la marca en el equipo del rack o en la factura del proveedor de red.", "If you're not sure, check the brand on the rack device or on the network provider's invoice."],
    picks: [["Fortinet", "FortiOS"], ["Palo Alto Networks", "PAN-OS"], ["Cisco", "Firepower"], ["SonicWall", "SonicOS"], ["Sophos", "Firewall"], ["Juniper", "Junos"]] },
  { id: "correo", exp: "internet", crit: 3, label: ["Correo", "Email"], cloud: true,
    q: ["¿Dónde viven el correo y los documentos del equipo?", "Where do the team's email and documents live?"],
    hint: ["Si usan Microsoft 365 o Google Workspace en la nube, el servidor lo parcha el proveedor: elige «En la nube».", "If you use Microsoft 365 or Google Workspace in the cloud, the provider patches the server: choose “In the cloud”."],
    picks: [["Microsoft", "Exchange Server"], ["Microsoft", "SharePoint"], ["Synacor", "Zimbra"], ["Roundcube", "Webmail"], ["Atlassian", "Confluence"]] },
  { id: "servidores", exp: "interna", crit: 3, label: ["Servidores", "Servers"],
    q: ["¿Sobre qué corren sus servidores y aplicaciones?", "What do your servers and applications run on?"],
    hint: ["Pregúntale a quien administra los servidores: «¿usamos VMware, Windows Server o Linux?».", "Ask whoever runs the servers: “do we use VMware, Windows Server or Linux?”."],
    picks: [["VMware", "vCenter Server"], ["VMware", "ESXi"], ["Microsoft", "Windows"], ["Linux", "Kernel"], ["Apache", "Tomcat"], ["Oracle", "WebLogic"], ["Microsoft", "Internet Information Services"]] },
  { id: "dev", exp: "interna", crit: 2, label: ["Desarrollo", "Development"],
    q: ["¿Qué herramientas usa el equipo de desarrollo?", "Which tools does the development team use?"],
    hint: ["Repositorios, integración continua, tickets.", "Repositories, continuous integration, ticketing."],
    picks: [["Jenkins", "Jenkins"], ["GitLab", "GitLab"], ["JetBrains", "TeamCity"], ["Atlassian", "Jira"], ["Atlassian", "Bitbucket"], ["Apache", "Struts"]] },
  { id: "usuarios", exp: "interna", crit: 2, label: ["Computadoras", "Computers"],
    q: ["¿Qué usan las computadoras y celulares del personal?", "What do staff computers and phones use?"],
    hint: ["Aquí casi todos tienen algo: sistema operativo, Office y navegador.", "Almost everyone has something here: operating system, Office and a browser."],
    picks: [["Microsoft", "Windows"], ["Microsoft", "Office"], ["Google", "Chromium"], ["Apple", "macOS"], ["Apple", "iOS"], ["Mozilla", "Firefox"]] },
  { id: "red", exp: "interna", crit: 3, label: ["Red", "Network"],
    q: ["¿Qué equipos de red tienen? (routers, switches, wifi)", "What network gear do you have? (routers, switches, wifi)"],
    hint: ["La marca suele estar impresa en el equipo.", "The brand is usually printed on the device."],
    picks: [["Cisco", "IOS XE"], ["Cisco", "IOS"], ["Juniper", "Junos"], ["MikroTik", "RouterOS"], ["Zyxel", ""], ["D-Link", ""]] },
];
const L = (pair) => pair[LANG === "en" ? 1 : 0];
const SYN = [
  [/\b(vpn|acceso remoto|teletrabajo|home office|remote access)\b/, { area: "vpn" }],
  [/\bfirewall\b/, { area: "firewall" }],
  [/\bforti(gate|net|os)?\b/, { vendor: "Fortinet", product: "FortiOS", area: "vpn" }],
  [/\b(palo alto|globalprotect|pan os)\b/, { vendor: "Palo Alto Networks", product: "PAN-OS", area: "firewall" }],
  [/\b(ivanti|pulse secure|pulse)\b/, { vendor: "Ivanti", product: "Connect Secure", area: "vpn" }],
  [/\b(anyconnect|asa)\b/, { vendor: "Cisco", product: "Adaptive Security Appliance", area: "vpn" }],
  [/\bsonicwall\b/, { vendor: "SonicWall", product: "SonicOS", area: "firewall" }],
  [/\b(citrix|netscaler)\b/, { vendor: "Citrix", product: "NetScaler", area: "vpn" }],
  [/\bexchange\b/, { vendor: "Microsoft", product: "Exchange Server", area: "correo" }],
  [/\b(office 365|o365|m365|microsoft 365|outlook|teams)\b/, { hint: ["Microsoft 365 en la nube lo parcha Microsoft. Lo que sí les toca es Office instalado en las computadoras.", "Microsoft patches Microsoft 365 in the cloud. What you do own is Office installed on computers."], vendor: "Microsoft", product: "Office", area: "usuarios" }],
  [/\b(gmail|google workspace|g suite|gsuite)\b/, { hint: ["Google Workspace lo parcha Google. Lo que sí les toca son los navegadores del personal.", "Google patches Google Workspace. What you do own are staff browsers."], vendor: "Google", product: "Chromium", area: "usuarios" }],
  [/\bsharepoint\b/, { vendor: "Microsoft", product: "SharePoint", area: "correo" }],
  [/\bzimbra\b/, { vendor: "Synacor", product: "Zimbra", area: "correo" }],
  [/\b(windows|active directory|directorio activo)\b/, { vendor: "Microsoft", product: "Windows", area: "servidores" }],
  [/\b(vmware|esxi|vcenter|vsphere)\b/, { vendor: "VMware", product: "vCenter Server", area: "servidores" }],
  [/\b(esxi|vsphere)\b/, { vendor: "VMware", product: "ESXi", area: "servidores" }],
  [/\b(linux|ubuntu|centos|red hat|redhat|debian)\b/, { vendor: "Linux", product: "Kernel", area: "servidores" }],
  [/\btomcat\b/, { vendor: "Apache", product: "Tomcat", area: "servidores" }],
  [/\b(weblogic|oracle)\b/, { vendor: "Oracle", product: "WebLogic", area: "servidores" }],
  [/\biis\b/, { vendor: "Microsoft", product: "Internet Information Services", area: "servidores" }],
  [/\bjenkins\b/, { vendor: "Jenkins", product: "Jenkins", area: "dev" }],
  [/\bgitlab\b/, { vendor: "GitLab", product: "GitLab", area: "dev" }],
  [/\bteamcity\b/, { vendor: "JetBrains", product: "TeamCity", area: "dev" }],
  [/\bjira\b/, { vendor: "Atlassian", product: "Jira", area: "dev" }],
  [/\b(confluence|wiki)\b/, { vendor: "Atlassian", product: "Confluence", area: "correo" }],
  [/\bstruts\b/, { vendor: "Apache", product: "Struts", area: "dev" }],
  [/\b(chrome|chromium|navegador|navegadores|browser|browsers|edge)\b/, { vendor: "Google", product: "Chromium", area: "usuarios" }],
  [/\b(office|word|excel)\b/, { vendor: "Microsoft", product: "Office", area: "usuarios" }],
  [/\b(iphone|ipad|ios)\b/, { vendor: "Apple", product: "iOS", area: "usuarios" }],
  [/\b(mac|macbook|macos)\b/, { vendor: "Apple", product: "macOS", area: "usuarios" }],
  [/\bfirefox\b/, { vendor: "Mozilla", product: "Firefox", area: "usuarios" }],
  [/\b(cisco|router|routers|switch|switches)\b/, { vendor: "Cisco", product: "IOS XE", area: "red" }],
  [/\bmikrotik\b/, { vendor: "MikroTik", product: "RouterOS", area: "red" }],
];

// ---------- glosario: qué es y qué significa en la operación ----------
const GLOSS = [
  { key: "kev", re: /\bkev\b|known exploited|catalogo de cisa/, term: ["KEV · vulnerabilidades explotadas conocidas", "KEV · Known Exploited Vulnerabilities"],
    que: ["Catálogo de CISA (la agencia de ciberseguridad de EE. UU.) con las vulnerabilidades que atacantes reales ya están usando. Se actualiza a diario.", "CISA's catalog (the US cybersecurity agency) of vulnerabilities real attackers are already using. Updated daily."],
    op: ["Si algo de tu inventario está en KEV, el riesgo no es teórico: hay ataques confirmados. Por eso este radar solo muestra vulnerabilidades de KEV.", "If something in your inventory is in KEV, the risk isn't theoretical: there are confirmed attacks. That's why this radar only shows KEV vulnerabilities."] },
  { key: "epss", re: /\bepss\b/, term: ["EPSS · probabilidad de explotación", "EPSS · Exploit Prediction Scoring System"],
    que: ["Probabilidad (de 0 a 100%) de que una vulnerabilidad se explote en los próximos 30 días. La calcula FIRST cada día con un modelo de aprendizaje automático.", "Probability (0 to 100%) that a vulnerability will be exploited in the next 30 days. FIRST computes it daily with a machine-learning model."],
    op: ["Marca la urgencia: con EPSS alto, programa la ventana esta semana. En la red es el tamaño de la esfera.", "It sets the urgency: with a high EPSS, schedule the window this week. In the network it's the size of the sphere."] },
  { key: "percentil", re: /percentil/, term: ["Percentil EPSS", "EPSS percentile"],
    que: ["Qué porcentaje de todas las vulnerabilidades conocidas tiene un EPSS menor que esta.", "What share of all known vulnerabilities has a lower EPSS than this one."],
    op: ["Percentil 99% quiere decir que está entre el 1% más peligroso de todo lo conocido.", "The 99th percentile means it's among the most dangerous 1% of everything known."] },
  { key: "cve", re: /\bcve\b/, term: ["CVE", "CVE"],
    que: ["Identificador único de una vulnerabilidad: CVE-año-número.", "Unique identifier of a vulnerability: CVE-year-number."],
    op: ["Es el nombre con el que la buscas en el aviso del fabricante, en el parche o en el ticket del equipo.", "It's the name you use to find it in the vendor advisory, the patch or the team ticket."] },
  { key: "cwe", re: /\bcwe\b|patron|pattern|weakness/, term: ["CWE · patrón de ataque", "CWE · attack pattern"],
    que: ["Tipo de debilidad (por ejemplo, inyección de comandos o autenticación rota). Muchas vulnerabilidades comparten patrón.", "Type of weakness (for example, command injection or broken authentication). Many vulnerabilities share a pattern."],
    op: ["Si un patrón se está explotando hoy en otro producto, revisa tus activos con la misma debilidad: es una señal temprana. En la red son los nodos pequeños verde agua.", "If a pattern is being exploited today in another product, review your assets with the same weakness: it's an early signal. In the network they're the small teal nodes."] },
  { key: "ransomware", re: /ransom/, term: ["Uso en ransomware", "Ransomware use"],
    que: ["CISA reporta que la vulnerabilidad se ha usado en campañas de secuestro de datos.", "CISA reports the vulnerability has been used in ransomware campaigns."],
    op: ["Súbele prioridad: el impacto típico es información cifrada y operación detenida.", "Raise its priority: the typical impact is encrypted data and halted operations."] },
  { key: "vence", re: /fecha limite|\bvence\b|due date|deadline/, term: ["Fecha límite CISA", "CISA due date"],
    que: ["Plazo que CISA da a las agencias federales de EE. UU. para corregir cada vulnerabilidad de KEV.", "The deadline CISA gives US federal agencies to fix each KEV vulnerability."],
    op: ["Úsala como referencia de buena práctica: si ya pasó y sigue pendiente, el equipo va atrasado respecto al estándar.", "Use it as a best-practice reference: if it has passed and it's still pending, the team is behind the standard."] },
  { key: "prioridad", re: /prioridad|priority|calificacion|score|ranking|ranked/, term: ["Prioridad (0 a 100)", "Priority (0 to 100)"],
    que: ["Suma de cinco factores: EPSS (hasta 40), exposición a internet (20), criticidad del activo (15), uso en ransomware (15) y qué tan reciente es (10).", "Sum of five factors: EPSS (up to 40), internet exposure (20), asset criticality (15), ransomware use (15) and recency (10)."],
    op: ["Ordena la fila de parches. 70 o más es alta (rosa neón), de 45 a 69 media (ámbar), menos es baja (gris).", "It orders the patch queue. 70 or more is high (neon pink), 45 to 69 medium (amber), below that low (gray)."] },
  { key: "exposicion", re: /exposicion|expuesto|exposure|exposed|internet facing/, term: ["Exposición", "Exposure"],
    que: ["Si el activo se alcanza desde internet o solo desde la red interna.", "Whether the asset is reachable from the internet or only from the internal network."],
    op: ["Lo expuesto a internet se ataca primero; para llegar a un activo interno, el atacante ya tendría que estar dentro.", "Internet-facing assets get attacked first; to reach an internal one, the attacker would already have to be inside."] },
  { key: "criticidad", re: /criticidad|critico|criticality|critical/, term: ["Criticidad", "Criticality"],
    que: ["Cuánto afecta a la operación si el activo falla: baja, importante o crítica.", "How much operations suffer if the asset fails: low, important or critical."],
    op: ["La define el equipo. Se cambia en el detalle de cada activo.", "The team sets it. Change it in each asset's details."] },
  { key: "recent", re: /fuera de (tu|mi) stack|outside (your|my) stack|morad|purple|violet/, term: ["Explotada fuera de tu stack", "Exploited outside your stack"],
    que: ["Vulnerabilidades que CISA agregó en los últimos 30 días y que no tocan tu inventario.", "Vulnerabilities CISA added in the last 30 days that don't touch your inventory."],
    op: ["Es el contexto de lo que se ataca hoy. Si comparten patrón con tus activos, revísalos.", "It's the context of what's being attacked today. If they share a pattern with your assets, review them."] },
  { key: "aceptado", re: /riesgo aceptado|aceptar (el )?riesgo|accepted risk|risk accepted|accept (the )?risk/, term: ["Riesgo aceptado", "Risk accepted"],
    que: ["Decisión consciente de no parchar por ahora: no aplica, otro control lo mitiga o el sistema se va a retirar.", "A deliberate decision not to patch for now: it doesn't apply, another control mitigates it, or the system is being retired."],
    op: ["Sale de la fila de pendientes, pero queda registrado quién lo decidió.", "It leaves the pending queue, but who decided it stays on record."] },
  { key: "tablero", re: /tablero|kanban|\bboard\b/, term: ["Tablero del equipo", "Team board"],
    que: ["Una tarjeta por vulnerabilidad de tu inventario, en cuatro columnas: Pendiente, Programado, Parchado y Riesgo aceptado.", "One card per vulnerability in your inventory, in four columns: Pending, Scheduled, Patched and Risk accepted."],
    op: ["Arrastra la tarjeta a su columna; en Programado eliges la fecha. Todo el equipo ve quién la movió.", "Drag the card to its column; in Scheduled you pick the date. The whole team sees who moved it."] },
  { key: "ventana", re: /ventana|calendario|maintenance window|\bwindow\b|calendar/, term: ["Ventana de mantenimiento y Calendario", "Maintenance window and Calendar"],
    que: ["La ventana es la fecha acordada para aplicar un parche, normalmente fuera de horario. El Calendario las muestra junto con las fechas límite de CISA.", "A window is the agreed date to apply a patch, usually off-hours. The Calendar shows them next to the CISA due dates."],
    op: ["Programa desde el Tablero o el detalle; para reprogramar, arrastra la ventana a otro día.", "Schedule from the Board or the details; to reschedule, drag the window to another day."] },
  { key: "cuenta", re: /invitado|\bguest\b|cuenta|account|sesion|login|sign in/, term: ["Cuenta o invitado", "Account or guest"],
    que: ["Con cuenta, el radar recuerda tu equipo y el inventario que describes. Como invitado ves el equipo de ejemplo.", "With an account, the radar keeps your team and the inventory you describe. As a guest you see the sample team."],
    op: ["Lo que se agrega o programa se guarda por equipo y lo ven todos sus integrantes en tiempo real.", "Whatever is added or scheduled is saved per team, and all its members see it in real time."] },
  { key: "estados", re: /programad|parchad|aceptad|estado|scheduled|patched|accepted|status/, term: ["Programado, parchado y aceptado", "Scheduled, patched and accepted"],
    que: ["Decisiones del equipo sobre cada vulnerabilidad. Se guardan en Supabase y todos las ven al instante.", "The team's decisions on each vulnerability. They're stored in Supabase and everyone sees them instantly."],
    op: ["Programa una ventana con fecha, márcala como parchada al terminar o acepta el riesgo si no aplica.", "Schedule a window with a date, mark it patched when done, or accept the risk if it doesn't apply."] },
  { key: "pronostico", re: /pronostico|poisson|probabilidad a 30|proximo paso|forecast|next step/, term: ["Probabilidad a 30 días por proveedor", "30-day probability per vendor"],
    que: ["Modelo de Poisson con las vulnerabilidades de cada proveedor que entraron a KEV cada mes, dando más peso a lo reciente.", "A Poisson model over each vendor's monthly KEV additions, weighting recent months more."],
    op: ["Indica dónde conviene reservar ventanas de mantenimiento el próximo mes.", "It tells you where to reserve maintenance windows next month."] },
  { key: "lstm", re: /lstm|red neuronal|neural/, term: ["Red neuronal LSTM", "LSTM neural network"],
    que: ["Red neuronal para series de tiempo. Se entrena en tu navegador con las altas mensuales de KEV desde 2023 y se compara con dos líneas base; se usa el modelo con menor error.", "A neural network for time series. It trains in your browser on monthly KEV additions since 2023 and is compared with two baselines; the lowest-error model is used."],
    op: ["Estima la carga de parches del mes; con la proporción de tu stack, cuántas te tocarían a ti.", "It estimates the month's patch workload; with your stack's share, how many would hit you."] },
  { key: "linea", re: /linea base|baseline/, term: ["Línea base", "Baseline"],
    que: ["Pronóstico simple de referencia: «igual que el mes pasado» o «promedio de 3 meses».", "A simple reference forecast: “same as last month” or “3-month average”."],
    op: ["Si la red neuronal no le gana a la línea base, no se usa. Así se sabe si el modelo aporta.", "If the neural network doesn't beat the baseline, it isn't used. That's how you know the model adds value."] },
  { key: "sync", re: /sincroniz|\bsync|datos en vivo|live data|actualizar|\brefresh/, term: ["Datos en vivo y Actualizar", "Live data and Refresh"],
    que: ["«Datos en vivo» dice cuándo se bajaron por última vez KEV (CISA) y EPSS (FIRST). Una Edge Function de Supabase los actualiza sola cada 6 horas.", "“Live data” shows when KEV (CISA) and EPSS (FIRST) were last downloaded. A Supabase Edge Function refreshes them every 6 hours."],
    op: ["«Actualizar» los trae en ese momento; úsalo cuando salga un aviso nuevo. Todo el equipo ve el cambio.", "“Refresh” pulls them right now; use it when a new advisory comes out. The whole team sees the change."] },
];
const glossAnswer = (g) => `<b>${L(g.term)}</b><p style="margin:6px 0">${L(g.que)}</p><div class="why" style="color:#bff6ff"><b>${tr("En la operación:", "In operations:")}</b> ${L(g.op)}</div>`;

// intenciones, en los dos idiomas
const RX = {
  define: /(\bque es\b|\bque son\b|que significa|que quiere decir|explica|para que sirve|what is|what are|what s\b|whats\b|what does|meaning|explain|define)/,
  guide: /(\bno se\b|ni idea|no tengo idea|no sabemos|guia|guiame|empezar|guide me|dont know|don t know|no idea|not sure|walk me)/,
  team: /(crear (el |un |mi )?inventario|nuevo inventario|inventario nuevo|nuevo equipo|new inventory|new team|create (a |an |the |my |our )?(new )?(team|inventory))/,
  first: /(primero|prioridad|urgente|parch|first|priorit|urgent|\bpatch)/,
  recent: /(\bhoy\b|reciente|semana|nuevo|nueva|ultim|ahora|afecta|today|recent|this week|latest|affect)/,
  next: /(proxim|viene|pronostico|futuro|predic|mes que|next month|coming|forecast|future|predict|upcoming)/,
  overdue: /(venc|limite|atrasad|tarde|overdue|deadline|\blate\b|past due)/,
  ransom: /ransom/,
  internet: /(internet|expuest|exposed|facing)/,
  summary: /(resumen|como estamos|estado|summary|status|overview|how are we)/,
};
// «¿qué es…?» / "what is…?" busca en el glosario, salvo que pregunten por sus propios datos
// («¿a qué estamos expuestos?», "what are we exposed to?"); «qué significa» / "what does… mean" siempre es definición
const STRONG_DEFINE = /(que significa|que quiere decir|para que sirve|explica|what does|meaning|explain|define)/;
const PERSONAL = /\b(i|we|my|our|us|me|tengo|tenemos|estamos|mi|mis|nuestro|nuestra|nuestros|nuestras|nos)\b/;
function termAsked(t) {
  if (!RX.define.test(t)) return null;
  if (!STRONG_DEFINE.test(t) && PERSONAL.test(t) && ["first", "recent", "next", "overdue", "ransom", "internet", "summary"].some((k) => RX[k].test(t))) return null;
  return GLOSS.find((x) => x.re.test(t)) || null;
}
// el nombre de invitado queda guardado en el idioma con que se entró: mostrarlo en el idioma actual
const userName = () => { const n = window.USER_NAME || ""; return /^(invitado|guest)$/i.test(n) ? tr("Invitado", "Guest") : n; };
// prefijo del nombre de cada activo nuevo, en el idioma de quien lo agrega
const ASSET_EN = { correo: "email", servidores: "servers", usuarios: "computers", red: "network" };

const msgs = $("msgs");
const chat = { area: -1, sel: new Map(), pending: null, awaitingTeam: false, greeted: false, mode: "preguntar" };
const kevFor = (vendor, product) => vulns.filter((v) => matches({ vendor, product }, v));
const inInventory = (vendor, product) => inventory.some((i) => norm(i.vendor) === norm(vendor) && norm(i.product) === norm(product));
const slug = (s) => norm(s).replace(/ /g, "-").slice(0, 24);

// opciones de respuesta (píldoras) y acciones de avance (botones aparte, con otro estilo)
function bot(html, { steps, opts } = {}) {
  const d = document.createElement("div"); d.className = "msg bot";
  const attrs = (o) => `${o.say ? `data-say="${esc(o.say)}"` : ""} ${o.act ? `data-act2="${esc(o.act)}"` : ""}`;
  const ans = (opts || []).filter((o) => !o.kind), acts = (opts || []).filter((o) => o.kind);
  d.innerHTML = (steps ? `<div class="steps">${steps.map((s) => `<div>${s}</div>`).join("")}</div>` : "") + html +
    (ans.length ? `<div class="opts">${ans.map((o) => `<span class="opt ${o.sel ? "sel" : ""}" ${attrs(o)}>${o.label}</span>`).join("")}</div>` : "") +
    (acts.length ? `<div class="optActs">${acts.map((o) => `<button class="optBtn ${o.kind}" ${attrs(o)}>${o.label}</button>`).join("")}</div>` : "");
  msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
}
function me(t) { const d = document.createElement("div"); d.className = "msg me"; d.textContent = t; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; }
const cveRow = (e) => `<div class="row" data-id="c:${e.v.cve_id}"><i class="dot" style="background:${colorFor(e.score, e.status)};box-shadow:0 0 8px ${colorFor(e.score, e.status)}"></i><div class="grow"><div class="ell"><b>${e.v.cve_id}</b> <span class="mut">${esc(e.inv.asset)}</span></div><div class="ell mut">${reasons(e)}</div></div><div class="num">${e.score.toFixed(0)}</div></div>`;
function reasons(e) {
  const r = [`EPSS ${pct(e.v.epss)}`];
  if (e.inv.exposure === "internet") r.push(tr("expuesto a internet", "internet-facing"));
  if (e.v.ransomware === "Known") r.push(tr("usada en ransomware", "used in ransomware"));
  if (daysTo(e.v.due_date) < 0) r.push(tr("vencida según CISA", "past CISA due date"));
  return r.join(" · ");
}
const pendientes = () => { const seen = new Set(); return exposure.filter((e) => !e.status && !seen.has(e.v.cve_id) && seen.add(e.v.cve_id)); };
const read = (text) => tr(`Leí: «${esc(text)}»`, `Read: “${esc(text)}”`);

// ---------- guía por áreas ----------
const nextLabel = (n, i) => (n ? tr(`Agregar ${n} y seguir`, `Add ${n} and continue`) : i === AREAS.length - 1 ? tr("Terminar", "Finish") : tr("Siguiente área", "Next area"));
function showArea(i) {
  chat.area = i; chat.sel = new Map();
  if (i >= AREAS.length) return finishGuide();
  const a = AREAS[i];
  const opts = a.picks.map(([v, p]) => ({ v, p, n: kevFor(v, p).length })).filter((x) => x.n > 0)
    .map((x) => ({ label: `${esc(x.v)} ${esc(x.p || tr("(todos)", "(all)"))} <small>· ${x.n} KEV${inInventory(x.v, x.p) ? tr(" · ya está", " · already added") : ""}</small>`, act: `pick|${x.v}|${x.p}` }));
  if (a.cloud) opts.push({ label: tr("En la nube (Microsoft 365 / Google)", "In the cloud (Microsoft 365 / Google)"), act: "cloud" });
  opts.push({ label: nextLabel(0, i), act: "done", kind: "next" }, { label: tr("No tenemos / no sé", "We don't have it / not sure"), act: "skip", kind: "ghost" });
  bot(`<b>${i + 1} ${tr("de", "of")} ${AREAS.length}.</b> ${L(a.q)}<div class="why">${L(a.hint)}</div><div class="why">${tr("Marca los que tengan (puedes elegir varios) o descríbelo abajo con tus palabras.", "Pick the ones you have (you can choose several) or describe it below in your own words.")}</div>`, { opts });
  renderTools();
}
async function addItems(items, why) {
  const rows = items.filter((x) => !inInventory(x.vendor, x.product)).map((x) => {
    const a = AREAS.find((z) => z.id === x.area) || AREAS[3];
    return { team: TEAM, asset: `${(LANG === "en" && ASSET_EN[a.id]) || a.id}-${slug(x.product || x.vendor)}`, vendor: x.vendor, product: x.product, exposure: a.exp, criticality: a.crit };
  });
  if (!rows.length) { bot(tr("Eso ya estaba en el inventario.", "That was already in the inventory.")); return 0; }
  const { error } = await sb.from("inventory").insert(rows);
  if (error) { bot(tr("No pude guardarlo: ", "I couldn't save it: ") + esc(error.message)); return 0; }
  const n = rows.reduce((s, r) => s + kevFor(r.vendor, r.product).length, 0);
  const names = rows.map((r) => esc(r.asset)).join(", ");
  const marks = rows.map((r) => `${esc(r.asset)}: ${r.exposure === "internet" ? tr("expuesto a internet", "internet-facing") : tr("red interna", "internal network")}`).join("; ");
  bot(tr(`Agregué <b>${rows.length}</b> activo${rows.length > 1 ? "s" : ""} (${names}), con <b>${n}</b> vulnerabilidades explotadas que les aplican.`, `I added <b>${rows.length}</b> asset${rows.length > 1 ? "s" : ""} (${names}), with <b>${n}</b> exploited vulnerabilities that apply.`) +
    `<div class="why">${why || ""} ${tr(`Los marqué como ${marks}. Si no es así, cámbialo en el detalle del activo.`, `I marked them as ${marks}. If that's wrong, change it in the asset's details.`)}</div>`);
  return rows.length;
}
async function finishGuide() {
  chat.area = -1; renderTools();
  setTimeout(() => {
    const top = pendientes().slice(0, 3);
    bot(tr(`Listo. Tu radar tiene <b>${inventory.length}</b> activos y <b>${exposure.length}</b> exposiciones a vulnerabilidades que ya se explotan. Lo primero que yo parcharía:`, `Done. Your radar has <b>${inventory.length}</b> assets and <b>${exposure.length}</b> exposures to vulnerabilities that are already being exploited. What I'd patch first:`) + top.map(cveRow).join(""),
      { opts: [{ label: tr("¿Qué viene el próximo mes?", "What's coming next month?"), say: tr("¿Qué viene el próximo mes?", "What's coming next month?") }, { label: tr("¿Me afecta lo de esta semana?", "Does this week's affect me?"), say: tr("¿Me afecta lo explotado esta semana?", "Does what was exploited this week affect me?") }] });
  }, 1200);
}

// ---------- texto libre: entender lo que describen ----------
function interpret(text) {
  const t = " " + norm(text) + " ", found = [], hints = [], areas = [], seen = new Set(), heard = [];
  for (const [re, out] of SYN) {
    const m = t.match(re); if (!m) continue;
    heard.push(m[0].trim());
    if (out.hint) hints.push(L(out.hint));
    if (out.vendor) { const k = out.vendor + "|" + out.product; if (!seen.has(k)) { seen.add(k); found.push({ ...out }); } }
    else if (out.area) areas.push(out.area);
  }
  // marcas que aparecen en KEV aunque no estén en la lista de sinónimos
  const vendors = [...new Set(vulns.map((v) => v.vendor))];
  for (const vn of vendors) {
    const nv = norm(vn); if (nv.length < 4 || !t.includes(" " + nv + " ") || found.some((f) => norm(f.vendor) === nv)) continue;
    const byProd = {}; for (const v of vulns) if (v.vendor === vn) byProd[v.product] = (byProd[v.product] || 0) + 1;
    const top = Object.entries(byProd).sort((a, b) => b[1] - a[1])[0];
    heard.push(nv); found.push({ vendor: vn, product: top[0], area: "servidores" });
  }
  return { found, hints, areas, heard: [...new Set(heard)] };
}

// ---------- preguntas sobre el radar ----------
function answer(text) {
  const t = norm(text);
  const isQ = /\?|^(que|qué|como|cual|estoy|estamos|me |nos |hay|tengo|tenemos algo|what|how|which|am i|are we|do we|is |are |does)/.test(text.trim().toLowerCase());
  const steps0 = [read(text)];
  if (chat.awaitingTeam) {
    chat.awaitingTeam = false; const s = slug(text) || tr("mi-equipo", "my-team");
    bot(tr(`Creando el inventario del equipo <b>${esc(s)}</b>…`, `Creating the inventory for team <b>${esc(s)}</b>…`));
    setTimeout(() => (window.switchTeam ? window.switchTeam(s) : (location.search = "?equipo=" + encodeURIComponent(s))), 700); return;
  }
  {
    const g = termAsked(t);
    if (g) return bot(glossAnswer(g), { steps: [...steps0, tr(`Busqué «${L(g.term)}» en el glosario del radar`, `Looked up “${L(g.term)}” in the radar glossary`)], opts: [{ label: tr("Ver en la ayuda", "Open in help"), act: "help|" + g.key }] });
  }
  if (RX.guide.test(t)) return showArea(0);
  if (RX.team.test(t)) { chat.awaitingTeam = true; return bot(tr("¿Cómo se llama tu equipo? Creo un inventario vacío solo para ustedes y te guío desde cero.", "What's your team's name? I'll create an empty inventory just for you and guide you from scratch.")); }
  if (!inventory.length && !(RX.first.test(t) || RX.recent.test(t) || RX.next.test(t))) return describe(text, steps0);

  if (RX.first.test(t)) {
    const top = pendientes().slice(0, 4);
    return bot(tr("Estas son las que más urgen en tu inventario:", "These are the most urgent in your inventory:") + top.map(cveRow).join("") +
      `<div class="why">${tr("La prioridad suma EPSS (40), exposición a internet (20), criticidad (15), uso en ransomware (15) y recencia (10).", "Priority adds up EPSS (40), internet exposure (20), criticality (15), ransomware use (15) and recency (10).")}</div>`,
      { steps: [...steps0, tr(`Crucé ${inventory.length} activos con ${vulns.length.toLocaleString(LOC())} vulnerabilidades explotadas`, `Matched ${inventory.length} assets against ${vulns.length.toLocaleString(LOC())} exploited vulnerabilities`), tr(`Ordené ${pendientes().length} pendientes por prioridad`, `Ranked ${pendientes().length} pending items by priority`)] });
  }
  if (RX.recent.test(t)) {
    const rec = vulns.filter((v) => daysSince(v.date_added) <= 14);
    const mine = exposure.filter((e) => daysSince(e.v.date_added) <= 14);
    const myCwe = new Set(exposure.flatMap((e) => e.v.cwes || []));
    const near = rec.filter((v) => !mine.some((e) => e.v.cve_id === v.cve_id) && (v.cwes || []).some((w) => myCwe.has(w))).slice(0, 4);
    const k = new Set(mine.map((e) => e.v.cve_id)).size;
    return bot((mine.length ? tr(`<b>Sí:</b> ${k} de lo explotado en 14 días toca tu inventario:`, `<b>Yes:</b> ${k} of what was exploited in the last 14 days touches your inventory:`) + mine.slice(0, 4).map(cveRow).join("")
      : tr("<b>No directamente:</b> nada de lo que CISA agregó en 14 días toca tu inventario.", "<b>Not directly:</b> nothing CISA added in the last 14 days touches your inventory.")) +
      (near.length ? `<div class="why">${tr("Pero estas usan el mismo patrón de ataque que vulnerabilidades de tu stack (señal temprana):", "But these use the same attack pattern as vulnerabilities in your stack (early signal):")}</div>` + near.map((v) => `<div class="row" data-id="c:${v.cve_id}"><i class="dot" style="background:${C.pur}"></i><div class="grow ell"><b>${v.cve_id}</b> <span class="mut">${esc(v.vendor)} ${esc(v.product)} · ${(v.cwes || []).join(", ")}</span></div></div>`).join("") : ""),
      { steps: [...steps0, tr(`Tomé las ${rec.length} vulnerabilidades que CISA agregó en los últimos 14 días`, `Took the ${rec.length} vulnerabilities CISA added in the last 14 days`), tr("Busqué coincidencias por producto y por patrón de ataque (CWE)", "Looked for matches by product and by attack pattern (CWE)")] });
  }
  if (RX.next.test(t)) {
    const top = vendorFc.slice(0, 4);
    return bot(tr("Para los próximos 30 días, la probabilidad de que CISA confirme una nueva vulnerabilidad explotada:", "For the next 30 days, the probability that CISA confirms a new exploited vulnerability:") +
      top.map((r) => `<div class="row"><div class="grow"><div class="ell">${esc(r.vendor)}</div><div class="bar"><i style="width:${(r.p * 100).toFixed(0)}%"></i></div></div><div class="num">${pct(r.p)}</div></div>`).join("") +
      (FC ? `<div class="why">${tr(`La red neuronal LSTM (modelo elegido: ${FC.best}) pronostica <b style="color:${C.neo}">${FC.next.toFixed(0)}</b> nuevas en ${FC.mes}; por la proporción de tu stack, unas <b style="color:${C.neo}">${(FC.next * FC.share).toFixed(1)}</b> te tocarían. Reserva ventanas de mantenimiento para ${esc(top[0]?.vendor || "")} y ${esc(top[1]?.vendor || "")}.`,
        `The LSTM neural network (chosen model: ${FC.best}) forecasts <b style="color:${C.neo}">${FC.next.toFixed(0)}</b> new ones in ${FC.mes}; given your stack's share, about <b style="color:${C.neo}">${(FC.next * FC.share).toFixed(1)}</b> would hit you. Reserve maintenance windows for ${esc(top[0]?.vendor || "")} and ${esc(top[1]?.vendor || "")}.`)}</div>`
        : `<div class="why">${tr("La LSTM sigue entrenando; pregúntame en unos segundos.", "The LSTM is still training; ask me again in a few seconds.")}</div>`),
      { steps: [...steps0, tr("Conté las altas mensuales en KEV de cada proveedor de tu stack", "Counted monthly KEV additions for each vendor in your stack"), tr("Apliqué Poisson con más peso a los meses recientes", "Applied Poisson weighting recent months more"), FC ? tr(`Comparé la LSTM contra 2 líneas base (error ${FC.errs.lstm.toFixed(1)} vs ${FC.errs.naive.toFixed(1)})`, `Compared the LSTM with 2 baselines (error ${FC.errs.lstm.toFixed(1)} vs ${FC.errs.naive.toFixed(1)})`) : tr("Entrenando LSTM…", "Training LSTM…")] });
  }
  if (RX.overdue.test(t)) {
    const od = pendientes().filter((e) => daysTo(e.v.due_date) < 0);
    return bot(tr(`<b>${od.length}</b> pendientes ya pasaron la fecha límite que CISA da a las agencias federales:`, `<b>${od.length}</b> pending items are past the due date CISA gives federal agencies:`) + od.slice(0, 4).map(cveRow).join(""), { steps: [...steps0, tr("Comparé la fecha límite de cada KEV con hoy", "Compared each KEV due date with today")] });
  }
  if (RX.ransom.test(t)) {
    const r = pendientes().filter((e) => e.v.ransomware === "Known");
    F.ransom = true; renderFilters(); refreshVis();
    return bot(tr(`<b>${r.length}</b> pendientes se han usado en campañas de ransomware. Dejé el filtro «Solo ransomware» activo en la red.`, `<b>${r.length}</b> pending items have been used in ransomware campaigns. I turned on the “Ransomware only” filter in the network.`) + r.slice(0, 4).map(cveRow).join(""));
  }
  if (RX.internet.test(t)) {
    const r = pendientes().filter((e) => e.inv.exposure === "internet");
    F.internet = true; renderFilters(); refreshVis();
    return bot(tr(`<b>${r.length}</b> pendientes están en activos expuestos a internet. Activé el filtro en la red.`, `<b>${r.length}</b> pending items are on internet-facing assets. I turned on that filter in the network.`) + r.slice(0, 4).map(cveRow).join(""));
  }
  if (RX.summary.test(t)) {
    const p = pendientes(), hi = p.filter((e) => e.score >= 70).length, md = p.filter((e) => e.score >= 45 && e.score < 70).length;
    const sch = actions.filter((a) => a.status === "programado").length, pat = actions.filter((a) => a.status === "parchado").length;
    return bot(tr(`Inventario: <b>${inventory.length}</b> activos. Pendientes: <b>${p.length}</b> (alta ${hi}, media ${md}). Programadas: ${sch}. Parchadas: ${pat}.`, `Inventory: <b>${inventory.length}</b> assets. Pending: <b>${p.length}</b> (high ${hi}, medium ${md}). Scheduled: ${sch}. Patched: ${pat}.`));
  }
  return describe(text, steps0, isQ);
}
function describe(text, steps0, isQ) {
  const r = interpret(text);
  const steps = [...steps0, r.heard.length ? tr(`Reconocí: ${r.heard.map(esc).join(", ")}`, `Recognized: ${r.heard.map(esc).join(", ")}`) : tr("No reconocí marcas ni productos", "I didn't recognize brands or products"),
    tr(`Busqué en ${vulns.length.toLocaleString(LOC())} vulnerabilidades explotadas (CISA KEV)`, `Searched ${vulns.length.toLocaleString(LOC())} exploited vulnerabilities (CISA KEV)`)];
  if (!r.found.length) {
    if (r.areas.length) { bot(tr("Va, revisemos esa parte juntos.", "OK, let's go through that part together."), { steps }); return showArea(AREAS.findIndex((a) => a.id === r.areas[0])); }
    return bot(tr("No ubiqué productos en lo que escribiste. ¿Te guío con 7 preguntas sencillas por área? No necesitas saber versiones ni modelos.", "I couldn't find products in what you wrote. Want me to guide you with 7 simple questions by area? You don't need to know versions or models."),
      { steps, opts: [{ label: tr("Sí, guíame", "Yes, guide me"), say: tr("guíame", "guide me") }, { label: tr("¿Qué parcho primero?", "What should I patch first?"), say: tr("¿Qué parcho primero?", "What should I patch first?") }] });
  }
  if (isQ) {
    const parts = r.found.map((f) => {
      const ex = exposure.filter((e) => matches({ vendor: f.vendor, product: f.product }, e.v));
      return ex.length ? `<b>${esc(f.vendor)} ${esc(f.product)}</b>: ${ex.length} ${tr("exposiciones en tu inventario.", "exposures in your inventory.")}` + pendientes().filter((e) => ex.includes(e)).slice(0, 3).map(cveRow).join("")
        : `<b>${esc(f.vendor)} ${esc(f.product)}</b> ${tr("no está en tu inventario", "isn't in your inventory")} (${kevFor(f.vendor, f.product).length} ${tr("KEV en total", "KEV in total")}).`;
    });
    chat.pending = r.found.filter((f) => !inInventory(f.vendor, f.product));
    return bot(parts.join("<br>"), { steps, opts: chat.pending.length ? [{ label: tr("Agregarlo al inventario", "Add it to the inventory"), act: "addpending", kind: "next" }] : null });
  }
  chat.pending = r.found;
  bot(tr("Creo que tienen esto. Confirma y lo agrego al inventario:", "I think you have this. Confirm and I'll add it to the inventory:") + (r.hints.length ? `<div class="why">${r.hints.map(esc).join("<br>")}</div>` : ""), {
    steps: [...steps, tr(`Encontré ${r.found.length} producto${r.found.length > 1 ? "s" : ""} con historial de explotación`, `Found ${r.found.length} product${r.found.length > 1 ? "s" : ""} with a history of exploitation`)],
    opts: r.found.map((f, i) => ({ label: `${esc(f.vendor)} ${esc(f.product)} <small>· ${kevFor(f.vendor, f.product).length} KEV${inInventory(f.vendor, f.product) ? tr(" · ya está", " · already added") : ""}</small>`, act: `toggle|${i}`, sel: !inInventory(f.vendor, f.product) }))
      .concat([{ label: tr("Agregar seleccionados", "Add selected"), act: "addpending", kind: "next" }, { label: tr("No es eso, guíame", "That's not it, guide me"), say: tr("guíame", "guide me"), kind: "ghost" }]),
  });
}

// ---------- eventos ----------
function send(text) {
  text = (text || "").trim(); if (!text) return;
  me(text); $("ask").value = "";
  try {
    if (chat.mode === "agregar" && !chat.awaitingTeam && !RX.guide.test(norm(text))) describe(text, [read(text)], false);
    else answer(text);
  } catch (e) { bot(tr("Algo falló al responder: ", "Something failed while answering: ") + esc(e.message)); }
  renderTools(); $("detect").innerHTML = "";
}
$("send").onclick = () => send($("ask").value);
$("ask").addEventListener("keydown", (e) => { if (e.key === "Enter") send($("ask").value); });
msgs.addEventListener("click", async (ev) => {
  const o = ev.target.closest(".opt,.optBtn"); if (!o || o.disabled) return;
  if (o.dataset.say) return send(o.dataset.say);
  const [act, a1, a2] = (o.dataset.act2 || "").split("|");
  if (act === "pick") {
    const k = a1 + "|" + a2; if (chat.sel.has(k)) chat.sel.delete(k); else chat.sel.set(k, { vendor: a1, product: a2, area: AREAS[chat.area].id }); o.classList.toggle("sel");
    const nb = o.closest(".msg").querySelector('.optBtn[data-act2="done"]'); if (nb) nb.textContent = nextLabel(chat.sel.size, chat.area);
  }
  else if (act === "done" || act === "skip" || act === "cloud") o.closest(".msg").querySelectorAll(".optBtn,.opt").forEach((x) => { x.disabled = true; x.classList.add("used"); });
  if (act === "done") { const items = [...chat.sel.values()]; if (items.length) await addItems(items, L(AREAS[chat.area].hint)); showArea(chat.area + 1); }
  else if (act === "skip") { bot(tr("Sin problema, lo dejamos pendiente.", "No problem, we'll leave it for later.")); showArea(chat.area + 1); }
  else if (act === "cloud") { bot(tr("Perfecto: el servidor de correo lo parcha el proveedor. Lo que sí les toca es Office y los navegadores; eso lo vemos en «computadoras del personal».", "Great: the provider patches the mail server. What you do own is Office and browsers; we'll cover that under “staff computers”.")); showArea(chat.area + 1); }
  else if (act === "toggle") { o.classList.toggle("sel"); chat.pending[+a1]._off = !o.classList.contains("sel"); }
  else if (act === "help") { window.openHelp && window.openHelp("glosario", a1); }
  else if (act === "addpending") { const items = (chat.pending || []).filter((x) => !x._off); chat.pending = null; if (items.length) await addItems(items); }
});

// ---------- apoyos arriba del campo: modo, contexto, atajos y lo que el radar va entendiendo ----------
const QUICK = {
  preguntar: () => [
    [tr("¿Qué parcho primero?", "What to patch first?"), "send"], [tr("¿Me afecta lo de esta semana?", "Does this week affect me?"), "send", tr("¿Me afecta lo explotado esta semana?", "Does what was exploited this week affect me?")],
    [tr("¿Qué viene el próximo mes?", "What's coming next month?"), "send"], [tr("¿Qué está vencido?", "What's overdue?"), "send"],
    ["Ransomware", "send", tr("¿Qué tengo con ransomware?", "What do I have with ransomware?")], [tr("Expuesto a internet", "Internet-facing"), "send", tr("¿Qué tengo expuesto a internet?", "What do I have that's internet-facing?")],
    [tr("Resumen", "Summary"), "send", tr("¿Cómo estamos? resumen", "Summary: how are we doing?")], [tr("¿Qué es EPSS?", "What is EPSS?"), "send"], [tr("¿Qué es KEV?", "What is KEV?"), "send"],
    [tr("¿Cómo se calcula la prioridad?", "How is priority calculated?"), "send", tr("¿Qué es la prioridad?", "What is priority?")],
  ],
  agregar: () => [
    [tr("Guíame paso a paso", "Guide me step by step"), "send", tr("guíame", "guide me")], ...AREAS.map((a, i) => [L(a.label), "area", String(i)]),
    [tr("Ejemplo de descripción", "Example description"), "fill", tr("Tenemos una VPN Fortinet, correo en Office 365 y servidores con Windows y VMware", "We have a Fortinet VPN, email on Office 365 and servers running Windows and VMware")],
  ],
};
const INTENT_LABEL = [["define", ["Explicar un término", "Explain a term"]], ["first", ["Prioridades", "Priorities"]], ["recent", ["Explotado reciente", "Recently exploited"]], ["next", ["Pronóstico", "Forecast"]],
  ["overdue", ["Vencidas", "Overdue"]], ["ransom", ["Ransomware", "Ransomware"]], ["internet", ["Exposición", "Exposure"]], ["summary", ["Resumen", "Summary"]]];
function renderTools() {
  document.querySelectorAll("#seg span").forEach((x) => x.classList.toggle("act", x.dataset.mode === chat.mode));
  const pend = pendientes().length;
  $("ctx").innerHTML = `<span class="pill">${tr("Equipo", "Team")}: ${esc(TEAM)}</span><span class="pill">${inventory.length} ${tr("activos", "assets")}</span><span class="pill">${pend} ${tr("pendientes", "pending")}</span>` +
    (chat.area >= 0 ? `<span class="pill" style="color:#c9ffe9;border-color:rgba(0,255,156,.5)">${tr("Guía: paso", "Guide: step")} ${chat.area + 1} ${tr("de", "of")} ${AREAS.length}</span>` : "");
  $("qchips").innerHTML = QUICK[chat.mode]().map(([lab, kind, val]) => `<span class="qchip" data-k="${kind}" data-v="${esc(val || lab)}">${esc(lab)}</span>`).join("");
  $("ask").placeholder = chat.mode === "agregar" ? tr("Describe lo que usan, aunque no sepas versiones (ej.: «VPN Fortinet y servidores Windows»)", "Describe what you use, even without versions (e.g. “Fortinet VPN and Windows servers”)") : tr("Pregunta al radar o toca un atajo de arriba", "Ask the radar or tap a shortcut above");
}
function detectTags(text) {
  const t = norm(text); if (!t) { $("detect").innerHTML = ""; return; }
  const tags = [];
  const g = termAsked(t);
  if (chat.mode === "preguntar") for (const [k, lab] of INTENT_LABEL) if (k === "define" ? g : RX[k].test(t)) { tags.push(`<span class="tag i">${tr("Consulta", "Query")}: ${L(lab)}</span>`); break; }
  if (g) tags.push(`<span class="tag i">${tr("Término", "Term")}: ${esc(L(g.term).split(" · ")[0])}</span>`);
  const r = interpret(text);
  for (const f of r.found.slice(0, 5)) tags.push(`<span class="tag p">${esc(f.vendor)} ${esc(f.product)} · ${kevFor(f.vendor, f.product).length} KEV${inInventory(f.vendor, f.product) ? tr(" · en inventario", " · in inventory") : ""}</span>`);
  for (const a of r.areas) { const ar = AREAS.find((x) => x.id === a); tags.push(`<span class="tag i">${tr("Área", "Area")}: ${esc(ar ? L(ar.label) : a)}</span>`); }
  if (!tags.length) tags.push(`<span class="tag n">${tr("Aún no reconozco marcas ni una consulta; sigue escribiendo o toca un atajo", "I don't recognize a brand or a query yet; keep typing or tap a shortcut")}</span>`);
  $("detect").innerHTML = tags.join("");
}
let detT; $("ask").addEventListener("input", (e) => { clearTimeout(detT); detT = setTimeout(() => detectTags(e.target.value), 140); });
$("seg").addEventListener("click", (e) => { const m = e.target.closest("[data-mode]"); if (!m) return; chat.mode = m.dataset.mode; renderTools(); detectTags($("ask").value); $("ask").focus(); });
$("qchips").addEventListener("click", (e) => {
  const c = e.target.closest(".qchip"); if (!c) return;
  if (c.dataset.k === "send") send(c.dataset.v);
  else if (c.dataset.k === "area") { showArea(+c.dataset.v); renderTools(); }
  else if (c.dataset.k === "fill") { $("ask").value = c.dataset.v; detectTags(c.dataset.v); $("ask").focus(); }
});
renderTools();

function greet() {
  const who = userName() ? ` ${esc(userName())}` : "";
  if (!inventory.length) {
    bot(tr(`Hola${who}. Tu equipo <b>${esc(TEAM)}</b> aún no tiene inventario. <b>No necesitas saber exactamente qué tienen:</b> te hago 7 preguntas por área y eliges, o me lo describes como puedas (por ejemplo: «tenemos una VPN Fortinet, correo en Office 365 y servidores Windows»).`,
      `Hi${who}. Your team <b>${esc(TEAM)}</b> has no inventory yet. <b>You don't need to know exactly what you have:</b> I'll ask 7 questions by area and you pick, or describe it however you can (for example: “we have a Fortinet VPN, email on Office 365 and Windows servers”).`),
      { opts: [{ label: tr("Empezar la guía", "Start the guide"), say: tr("guíame", "guide me") }] });
  } else {
    const q = (es, en) => ({ label: tr(es, en), say: tr(es, en) });
    bot(tr(`Hola${who}. El equipo <b>${esc(TEAM)}</b> tiene <b>${inventory.length}</b> activos y <b>${exposure.length}</b> exposiciones a vulnerabilidades que ya se están explotando. Pregúntame lo que necesites o describe lo que usan, como puedas.`,
      `Hi${who}. Team <b>${esc(TEAM)}</b> has <b>${inventory.length}</b> assets and <b>${exposure.length}</b> exposures to vulnerabilities that are already being exploited. Ask me anything or describe what you use, however you can.`), {
      opts: [q("¿Qué parcho primero?", "What should I patch first?"), q("¿Me afecta lo explotado esta semana?", "Does what was exploited this week affect me?"), q("¿Qué viene el próximo mes?", "What's coming next month?"),
        q("¿Qué está vencido?", "What's overdue?"), { label: tr("No sé qué tenemos: guíame", "Not sure what we have: guide me"), say: tr("guíame", "guide me") }, q("Crear el inventario de mi equipo", "Create my team's inventory")],
    });
  }
}
window.onRadarData = () => { renderTools(); if (chat.greeted) return; chat.greeted = true; greet(); };
// al cambiar de idioma: la conversación vuelve a empezar en el idioma nuevo
langHooks.push(() => { msgs.innerHTML = ""; chat.area = -1; chat.pending = null; chat.awaitingTeam = false; renderTools(); if (chat.greeted) greet(); });
