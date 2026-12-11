// Asistente del radar: guía a quien no sabe exactamente qué infraestructura tiene
// y responde preguntas sobre el radar (prioridades, lo explotado hoy, pronóstico).
// Corre en el navegador sobre los datos ya cargados de Supabase; muestra sus pasos.

const AREAS = [
  { id: "vpn", q: "¿Cómo entra la gente desde fuera de la oficina? (VPN o acceso remoto)", exp: "internet", crit: 3,
    hint: "Las VPN siempre están expuestas a internet y son lo primero que atacan.",
    picks: [["Fortinet", "FortiOS"], ["Ivanti", "Connect Secure"], ["Palo Alto Networks", "PAN-OS"], ["Cisco", "Adaptive Security Appliance"], ["SonicWall", "SMA"], ["Citrix", "NetScaler"], ["Check Point", "Quantum"]] },
  { id: "firewall", q: "¿Qué firewall protege la red?", exp: "internet", crit: 3, hint: "Si no sabes, busca la marca en el equipo del rack o en la factura del proveedor de red.",
    picks: [["Fortinet", "FortiOS"], ["Palo Alto Networks", "PAN-OS"], ["Cisco", "Firepower"], ["SonicWall", "SonicOS"], ["Sophos", "Firewall"], ["Juniper", "Junos"]] },
  { id: "correo", q: "¿Dónde viven el correo y los documentos del equipo?", exp: "internet", crit: 3,
    hint: "Si usan Microsoft 365 o Google Workspace en la nube, el servidor lo parcha el proveedor: elige «En la nube».",
    picks: [["Microsoft", "Exchange Server"], ["Microsoft", "SharePoint"], ["Synacor", "Zimbra"], ["Roundcube", "Webmail"], ["Atlassian", "Confluence"]], cloud: true },
  { id: "servidores", q: "¿Sobre qué corren sus servidores y aplicaciones?", exp: "interna", crit: 3, hint: "Pregúntale a quien administra los servidores: «¿usamos VMware, Windows Server o Linux?».",
    picks: [["VMware", "vCenter Server"], ["VMware", "ESXi"], ["Microsoft", "Windows"], ["Linux", "Kernel"], ["Apache", "Tomcat"], ["Oracle", "WebLogic"], ["Microsoft", "Internet Information Services"]] },
  { id: "dev", q: "¿Qué herramientas usa el equipo de desarrollo?", exp: "interna", crit: 2, hint: "Repositorios, integración continua, tickets.",
    picks: [["Jenkins", "Jenkins"], ["GitLab", "GitLab"], ["JetBrains", "TeamCity"], ["Atlassian", "Jira"], ["Atlassian", "Bitbucket"], ["Apache", "Struts"]] },
  { id: "usuarios", q: "¿Qué usan las computadoras y celulares del personal?", exp: "interna", crit: 2, hint: "Aquí casi todos tienen algo: sistema operativo, Office y navegador.",
    picks: [["Microsoft", "Windows"], ["Microsoft", "Office"], ["Google", "Chromium"], ["Apple", "macOS"], ["Apple", "iOS"], ["Mozilla", "Firefox"]] },
  { id: "red", q: "¿Qué equipos de red tienen? (routers, switches, wifi)", exp: "interna", crit: 3, hint: "La marca suele estar impresa en el equipo.",
    picks: [["Cisco", "IOS XE"], ["Cisco", "IOS"], ["Juniper", "Junos"], ["MikroTik", "RouterOS"], ["Zyxel", ""], ["D-Link", ""]] },
];
const SYN = [
  [/\b(vpn|acceso remoto|teletrabajo|home office)\b/, { area: "vpn" }],
  [/\bfirewall\b/, { area: "firewall" }],
  [/\bforti(gate|net|os)?\b/, { vendor: "Fortinet", product: "FortiOS", area: "vpn" }],
  [/\b(palo alto|globalprotect|pan os)\b/, { vendor: "Palo Alto Networks", product: "PAN-OS", area: "firewall" }],
  [/\b(ivanti|pulse secure|pulse)\b/, { vendor: "Ivanti", product: "Connect Secure", area: "vpn" }],
  [/\b(anyconnect|asa)\b/, { vendor: "Cisco", product: "Adaptive Security Appliance", area: "vpn" }],
  [/\bsonicwall\b/, { vendor: "SonicWall", product: "SonicOS", area: "firewall" }],
  [/\b(citrix|netscaler)\b/, { vendor: "Citrix", product: "NetScaler", area: "vpn" }],
  [/\bexchange\b/, { vendor: "Microsoft", product: "Exchange Server", area: "correo" }],
  [/\b(office 365|o365|m365|microsoft 365|outlook|teams)\b/, { hint: "Microsoft 365 en la nube lo parcha Microsoft. Lo que sí les toca es Office instalado en las computadoras.", vendor: "Microsoft", product: "Office", area: "usuarios" }],
  [/\b(gmail|google workspace|g suite|gsuite)\b/, { hint: "Google Workspace lo parcha Google. Lo que sí les toca son los navegadores del personal.", vendor: "Google", product: "Chromium", area: "usuarios" }],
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
  [/\b(chrome|chromium|navegador|navegadores|edge)\b/, { vendor: "Google", product: "Chromium", area: "usuarios" }],
  [/\b(office|word|excel)\b/, { vendor: "Microsoft", product: "Office", area: "usuarios" }],
  [/\b(iphone|ipad|ios)\b/, { vendor: "Apple", product: "iOS", area: "usuarios" }],
  [/\b(mac|macbook|macos)\b/, { vendor: "Apple", product: "macOS", area: "usuarios" }],
  [/\bfirefox\b/, { vendor: "Mozilla", product: "Firefox", area: "usuarios" }],
  [/\b(cisco|router|routers|switch|switches)\b/, { vendor: "Cisco", product: "IOS XE", area: "red" }],
  [/\bmikrotik\b/, { vendor: "MikroTik", product: "RouterOS", area: "red" }],
];

// ---------- glosario: qué es y qué significa en la operación ----------
const GLOSS = [
  { key: "kev", re: /\bkev\b|known exploited|catalogo de cisa/, term: "KEV · vulnerabilidades explotadas conocidas",
    que: "Catálogo de CISA (la agencia de ciberseguridad de EE. UU.) con las vulnerabilidades que atacantes reales ya están usando. Se actualiza a diario.",
    op: "Si algo de tu inventario está en KEV, el riesgo no es teórico: hay ataques confirmados. Por eso este radar solo muestra vulnerabilidades de KEV." },
  { key: "epss", re: /\bepss\b/, term: "EPSS · probabilidad de explotación",
    que: "Probabilidad (de 0 a 100%) de que una vulnerabilidad se explote en los próximos 30 días. La calcula FIRST cada día con un modelo de aprendizaje automático.",
    op: "Marca la urgencia: con EPSS alto, programa la ventana esta semana. En la red es el tamaño de la esfera." },
  { key: "percentil", re: /percentil/, term: "Percentil EPSS",
    que: "Qué porcentaje de todas las vulnerabilidades conocidas tiene un EPSS menor que esta.",
    op: "Percentil 99% quiere decir que está entre el 1% más peligroso de todo lo conocido." },
  { key: "cve", re: /\bcve\b/, term: "CVE",
    que: "Identificador único de una vulnerabilidad: CVE-año-número.",
    op: "Es el nombre con el que la buscas en el aviso del fabricante, en el parche o en el ticket del equipo." },
  { key: "cwe", re: /\bcwe\b|patron/, term: "CWE · patrón de ataque",
    que: "Tipo de debilidad (por ejemplo, inyección de comandos o autenticación rota). Muchas vulnerabilidades comparten patrón.",
    op: "Si un patrón se está explotando hoy en otro producto, revisa tus activos con la misma debilidad: es una señal temprana. En la red son los nodos pequeños verde agua." },
  { key: "ransomware", re: /ransom/, term: "Uso en ransomware",
    que: "CISA reporta que la vulnerabilidad se ha usado en campañas de secuestro de datos.",
    op: "Súbele prioridad: el impacto típico es información cifrada y operación detenida." },
  { key: "vence", re: /fecha limite|vence|vencid/, term: "Fecha límite CISA",
    que: "Plazo que CISA da a las agencias federales de EE. UU. para corregir cada vulnerabilidad de KEV.",
    op: "Úsala como referencia de buena práctica: si ya pasó y sigue pendiente, el equipo va atrasado respecto al estándar." },
  { key: "prioridad", re: /prioridad|calificacion|score/, term: "Prioridad (0 a 100)",
    que: "Suma de cinco factores: EPSS (hasta 40), exposición a internet (20), criticidad del activo (15), uso en ransomware (15) y qué tan reciente es (10).",
    op: "Ordena la fila de parches. 70 o más es alta (rosa neón), de 45 a 69 media (ámbar), menos es baja (gris)." },
  { key: "exposicion", re: /exposicion|expuesto/, term: "Exposición",
    que: "Si el activo se alcanza desde internet o solo desde la red interna.",
    op: "Lo expuesto a internet se ataca primero; para llegar a un activo interno, el atacante ya tendría que estar dentro." },
  { key: "criticidad", re: /criticidad|critico/, term: "Criticidad",
    que: "Cuánto afecta a la operación si el activo falla: baja, importante o crítica.",
    op: "La define el equipo. Se cambia en el detalle de cada activo." },
  { key: "recent", re: /fuera de (tu|mi) stack|morad/, term: "Explotada fuera de tu stack",
    que: "Vulnerabilidades que CISA agregó en los últimos 30 días y que no tocan tu inventario.",
    op: "Es el contexto de lo que se ataca hoy. Si comparten patrón con tus activos, revísalos." },
  { key: "estados", re: /programad|parchad|aceptad|estado/, term: "Programado, parchado y aceptado",
    que: "Decisiones del equipo sobre cada vulnerabilidad. Se guardan en Supabase y todos las ven al instante.",
    op: "Programa una ventana con fecha, márcala como parchada al terminar o acepta el riesgo si no aplica." },
  { key: "pronostico", re: /pronostico|poisson|probabilidad a 30|proximo paso/, term: "Probabilidad a 30 días por proveedor",
    que: "Modelo de Poisson con las vulnerabilidades de cada proveedor que entraron a KEV cada mes, dando más peso a lo reciente.",
    op: "Indica dónde conviene reservar ventanas de mantenimiento el próximo mes." },
  { key: "lstm", re: /lstm|red neuronal/, term: "Red neuronal LSTM",
    que: "Red neuronal para series de tiempo. Se entrena en tu navegador con las altas mensuales de KEV desde 2023 y se compara con dos líneas base; se usa el modelo con menor error.",
    op: "Estima la carga de parches del mes; con la proporción de tu stack, cuántas te tocarían a ti." },
  { key: "linea", re: /linea base/, term: "Línea base",
    que: "Pronóstico simple de referencia: «igual que el mes pasado» o «promedio de 3 meses».",
    op: "Si la red neuronal no le gana a la línea base, no se usa. Así se sabe si el modelo aporta." },
  { key: "sync", re: /sincroniz/, term: "Sincronizar CISA + FIRST",
    que: "Vuelve a bajar KEV (CISA) y EPSS (FIRST) con una Edge Function de Supabase. También corre sola cada 6 horas.",
    op: "Úsalo cuando salga un aviso nuevo y quieras verlo ya en la red." },
];
const glossAnswer = (g) => `<b>${g.term}</b><p style="margin:6px 0">${g.que}</p><div class="why" style="color:#bff6ff"><b>En la operación:</b> ${g.op}</div>`;

const msgs = $("msgs");
const chat = { area: -1, sel: new Map(), pending: null, awaitingTeam: false, greeted: false, mode: "preguntar" };
const kevFor = (vendor, product) => vulns.filter((v) => matches({ vendor, product }, v));
const inInventory = (vendor, product) => inventory.some((i) => norm(i.vendor) === norm(vendor) && norm(i.product) === norm(product));
const slug = (s) => norm(s).replace(/ /g, "-").slice(0, 24);

function bot(html, { steps, opts } = {}) {
  const d = document.createElement("div"); d.className = "msg bot";
  d.innerHTML = (steps ? `<div class="steps">${steps.map((s) => `<div>${s}</div>`).join("")}</div>` : "") + html +
    (opts ? `<div class="opts">${opts.map((o) => `<span class="opt ${o.sel ? "sel" : ""}" ${o.say ? `data-say="${esc(o.say)}"` : ""} ${o.act ? `data-act2="${esc(o.act)}"` : ""}>${o.label}</span>`).join("")}</div>` : "");
  msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
}
function me(t) { const d = document.createElement("div"); d.className = "msg me"; d.textContent = t; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; }
const cveRow = (e) => `<div class="row" data-id="c:${e.v.cve_id}"><i class="dot" style="background:${colorFor(e.score, e.status)};box-shadow:0 0 8px ${colorFor(e.score, e.status)}"></i><div class="grow"><div class="ell"><b>${e.v.cve_id}</b> <span class="mut">${esc(e.inv.asset)}</span></div><div class="ell mut">${reasons(e)}</div></div><div class="num">${e.score.toFixed(0)}</div></div>`;
function reasons(e) {
  const r = [`EPSS ${pct(e.v.epss)}`];
  if (e.inv.exposure === "internet") r.push("expuesto a internet");
  if (e.v.ransomware === "Known") r.push("usada en ransomware");
  if (daysTo(e.v.due_date) < 0) r.push("vencida según CISA");
  return r.join(" · ");
}
const pendientes = () => { const seen = new Set(); return exposure.filter((e) => !e.status && !seen.has(e.v.cve_id) && seen.add(e.v.cve_id)); };

// ---------- guía por áreas ----------
function showArea(i) {
  chat.area = i; chat.sel = new Map();
  if (i >= AREAS.length) return finishGuide();
  const a = AREAS[i];
  const opts = a.picks.map(([v, p]) => ({ v, p, n: kevFor(v, p).length })).filter((x) => x.n > 0)
    .map((x) => ({ label: `${esc(x.v)} ${esc(x.p || "(todos)")} <small>· ${x.n} KEV${inInventory(x.v, x.p) ? " · ya está" : ""}</small>`, act: `pick|${x.v}|${x.p}` }));
  opts.push({ label: "<b>Listo, siguiente</b>", act: "done" }, { label: "No tenemos / no sé", act: "skip" });
  if (a.cloud) opts.splice(opts.length - 2, 0, { label: "En la nube (Microsoft 365 / Google)", act: "cloud" });
  bot(`<b>${i + 1} de ${AREAS.length}.</b> ${a.q}<div class="why">${a.hint}</div><div class="why">Marca los que tengan (puedes elegir varios) o descríbelo abajo con tus palabras.</div>`, { opts });
  renderTools();
}
async function addItems(items, why) {
  const rows = items.filter((x) => !inInventory(x.vendor, x.product)).map((x) => {
    const a = AREAS.find((z) => z.id === x.area) || AREAS[3];
    return { team: TEAM, asset: `${a.id}-${slug(x.product || x.vendor)}`, vendor: x.vendor, product: x.product, exposure: a.exp, criticality: a.crit };
  });
  if (!rows.length) { bot("Eso ya estaba en el inventario."); return 0; }
  const { error } = await sb.from("inventory").insert(rows);
  if (error) { bot("No pude guardarlo: " + esc(error.message)); return 0; }
  const n = rows.reduce((s, r) => s + kevFor(r.vendor, r.product).length, 0);
  bot(`Agregué <b>${rows.length}</b> activo${rows.length > 1 ? "s" : ""} (${rows.map((r) => esc(r.asset)).join(", ")}), con <b>${n}</b> vulnerabilidades explotadas que les aplican.` +
    `<div class="why">${why || ""} Los marqué como ${rows.map((r) => `${esc(r.asset)}: ${r.exposure === "internet" ? "expuesto a internet" : "red interna"}`).join("; ")}. Si no es así, cámbialo en el detalle del activo.</div>`);
  return rows.length;
}
async function finishGuide() {
  chat.area = -1; renderTools();
  setTimeout(() => {
    const top = pendientes().slice(0, 3);
    bot(`Listo. Tu radar tiene <b>${inventory.length}</b> activos y <b>${exposure.length}</b> exposiciones a vulnerabilidades que ya se explotan. Lo primero que yo parcharía:` + top.map(cveRow).join(""),
      { opts: [{ label: "¿Qué viene el próximo mes?", say: "¿Qué viene el próximo mes?" }, { label: "¿Me afecta lo de esta semana?", say: "¿Me afecta lo explotado esta semana?" }] });
  }, 1200);
}

// ---------- texto libre: entender lo que describen ----------
function interpret(text) {
  const t = " " + norm(text) + " ", found = [], hints = [], areas = [], seen = new Set(), heard = [];
  for (const [re, out] of SYN) {
    const m = t.match(re); if (!m) continue;
    heard.push(m[0].trim());
    if (out.hint) hints.push(out.hint);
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
  const isQ = /\?|^(que|qué|como|cual|estoy|estamos|me |nos |hay|tengo|tenemos algo)/.test(text.trim().toLowerCase());
  const steps0 = [`Leí: «${esc(text)}»`];
  if (chat.awaitingTeam) {
    chat.awaitingTeam = false; const s = slug(text) || "mi-equipo";
    bot(`Creando el inventario del equipo <b>${esc(s)}</b>…`); setTimeout(() => (location.search = "?equipo=" + encodeURIComponent(s)), 700); return;
  }
  if (/(que es|que son|que significa|que quiere decir|explica|para que sirve)/.test(t)) {
    const g = GLOSS.find((x) => x.re.test(t));
    if (g) return bot(glossAnswer(g), { steps: [...steps0, `Busqué «${g.term}» en el glosario del radar`], opts: [{ label: "Ver en la ayuda", act: "help|" + g.key }] });
  }
  if (/(no se|ni idea|no tengo idea|no sabemos|guia|guiame|empezar)/.test(t)) return showArea(0);
  if (/(mi equipo|nuevo inventario|crear inventario|crear el inventario)/.test(t)) { chat.awaitingTeam = true; return bot("¿Cómo se llama tu equipo? Creo un inventario vacío solo para ustedes y te guío desde cero."); }
  if (!inventory.length && !/(primero|prioridad|hoy|semana|proxim|pronostico)/.test(t)) return describe(text, steps0);

  if (/(primero|prioridad|urgente|parch)/.test(t)) {
    const top = pendientes().slice(0, 4);
    return bot(`Estas son las que más urgen en tu inventario:` + top.map(cveRow).join("") + `<div class="why">La prioridad suma EPSS (40), exposición a internet (20), criticidad (15), uso en ransomware (15) y recencia (10).</div>`,
      { steps: [...steps0, `Crucé ${inventory.length} activos con ${vulns.length.toLocaleString()} vulnerabilidades explotadas`, `Ordené ${pendientes().length} pendientes por prioridad`] });
  }
  if (/(hoy|reciente|semana|nuevo|nueva|ultim|ahora|afecta)/.test(t)) {
    const rec = vulns.filter((v) => daysSince(v.date_added) <= 14);
    const mine = exposure.filter((e) => daysSince(e.v.date_added) <= 14);
    const myCwe = new Set(exposure.flatMap((e) => e.v.cwes || []));
    const near = rec.filter((v) => !mine.some((e) => e.v.cve_id === v.cve_id) && (v.cwes || []).some((w) => myCwe.has(w))).slice(0, 4);
    return bot((mine.length ? `<b>Sí:</b> ${new Set(mine.map((e) => e.v.cve_id)).size} de lo explotado en 14 días toca tu inventario:` + mine.slice(0, 4).map(cveRow).join("")
      : `<b>No directamente:</b> nada de lo que CISA agregó en 14 días toca tu inventario.`) +
      (near.length ? `<div class="why">Pero estas usan el mismo patrón de ataque que vulnerabilidades de tu stack (señal temprana):</div>` + near.map((v) => `<div class="row" data-id="c:${v.cve_id}"><i class="dot" style="background:${C.pur}"></i><div class="grow ell"><b>${v.cve_id}</b> <span class="mut">${esc(v.vendor)} ${esc(v.product)} · ${(v.cwes || []).join(", ")}</span></div></div>`).join("") : ""),
      { steps: [...steps0, `Tomé las ${rec.length} vulnerabilidades que CISA agregó en los últimos 14 días`, `Busqué coincidencias por producto y por patrón de ataque (CWE)`] });
  }
  if (/(proxim|viene|pronostico|futuro|predic|mes que)/.test(t)) {
    const top = vendorFc.slice(0, 4);
    return bot(`Para los próximos 30 días, la probabilidad de que CISA confirme una nueva vulnerabilidad explotada:` +
      top.map((r) => `<div class="row"><div class="grow"><div class="ell">${esc(r.vendor)}</div><div class="bar"><i style="width:${(r.p * 100).toFixed(0)}%"></i></div></div><div class="num">${pct(r.p)}</div></div>`).join("") +
      (FC ? `<div class="why">La red neuronal LSTM (modelo elegido: ${FC.best}) pronostica <b style="color:${C.neo}">${FC.next.toFixed(0)}</b> nuevas en ${FC.mes}; por la proporción de tu stack, unas <b style="color:${C.neo}">${(FC.next * FC.share).toFixed(1)}</b> te tocarían. Reserva ventanas de mantenimiento para ${esc(top[0]?.vendor || "")} y ${esc(top[1]?.vendor || "")}.</div>` : `<div class="why">La LSTM sigue entrenando; pregúntame en unos segundos.</div>`),
      { steps: [...steps0, "Conté las altas mensuales en KEV de cada proveedor de tu stack", "Apliqué Poisson con más peso a los meses recientes", FC ? `Comparé la LSTM contra 2 líneas base (error ${FC.errs.lstm.toFixed(1)} vs ${FC.errs.naive.toFixed(1)})` : "Entrenando LSTM…"] });
  }
  if (/(venc|limite|atrasad|tarde)/.test(t)) {
    const od = pendientes().filter((e) => daysTo(e.v.due_date) < 0);
    return bot(`<b>${od.length}</b> pendientes ya pasaron la fecha límite que CISA da a las agencias federales:` + od.slice(0, 4).map(cveRow).join(""), { steps: [...steps0, "Comparé la fecha límite de cada KEV con hoy"] });
  }
  if (/ransom/.test(t)) {
    const r = pendientes().filter((e) => e.v.ransomware === "Known");
    F.ransom = true; renderFilters(); refreshVis();
    return bot(`<b>${r.length}</b> pendientes se han usado en campañas de ransomware. Dejé el filtro «Solo ransomware» activo en la red.` + r.slice(0, 4).map(cveRow).join(""));
  }
  if (/(internet|expuest)/.test(t)) {
    const r = pendientes().filter((e) => e.inv.exposure === "internet");
    F.internet = true; renderFilters(); refreshVis();
    return bot(`<b>${r.length}</b> pendientes están en activos expuestos a internet. Activé el filtro en la red.` + r.slice(0, 4).map(cveRow).join(""));
  }
  if (/(resumen|como estamos|estado)/.test(t)) {
    const p = pendientes();
    return bot(`Inventario: <b>${inventory.length}</b> activos. Pendientes: <b>${p.length}</b> (alta ${p.filter((e) => e.score >= 70).length}, media ${p.filter((e) => e.score >= 45 && e.score < 70).length}). Programadas: ${actions.filter((a) => a.status === "programado").length}. Parchadas: ${actions.filter((a) => a.status === "parchado").length}.`);
  }
  return describe(text, steps0, isQ);
}
function describe(text, steps0, isQ) {
  const r = interpret(text);
  const steps = [...steps0, r.heard.length ? `Reconocí: ${r.heard.map(esc).join(", ")}` : "No reconocí marcas ni productos",
    `Busqué en ${vulns.length.toLocaleString()} vulnerabilidades explotadas (CISA KEV)`];
  if (!r.found.length) {
    if (r.areas.length) { bot("Va, revisemos esa parte juntos.", { steps }); return showArea(AREAS.findIndex((a) => a.id === r.areas[0])); }
    return bot(`No ubiqué productos en lo que escribiste. ¿Te guío con 7 preguntas sencillas por área? No necesitas saber versiones ni modelos.`, { steps, opts: [{ label: "Sí, guíame", say: "guíame" }, { label: "¿Qué parcho primero?", say: "¿Qué parcho primero?" }] });
  }
  if (isQ) {
    const parts = r.found.map((f) => {
      const ex = exposure.filter((e) => matches({ vendor: f.vendor, product: f.product }, e.v));
      return ex.length ? `<b>${esc(f.vendor)} ${esc(f.product)}</b>: ${ex.length} exposiciones en tu inventario.` + pendientes().filter((e) => ex.includes(e)).slice(0, 3).map(cveRow).join("")
        : `<b>${esc(f.vendor)} ${esc(f.product)}</b> no está en tu inventario (${kevFor(f.vendor, f.product).length} KEV en total).`;
    });
    chat.pending = r.found.filter((f) => !inInventory(f.vendor, f.product));
    return bot(parts.join("<br>"), { steps, opts: chat.pending.length ? [{ label: "Agregarlo al inventario", act: "addpending" }] : null });
  }
  chat.pending = r.found;
  bot(`Creo que tienen esto. Confirma y lo agrego al inventario:` + (r.hints.length ? `<div class="why">${r.hints.map(esc).join("<br>")}</div>` : ""), {
    steps: [...steps, `Encontré ${r.found.length} producto${r.found.length > 1 ? "s" : ""} con historial de explotación`],
    opts: r.found.map((f, i) => ({ label: `${esc(f.vendor)} ${esc(f.product)} <small>· ${kevFor(f.vendor, f.product).length} KEV${inInventory(f.vendor, f.product) ? " · ya está" : ""}</small>`, act: `toggle|${i}`, sel: !inInventory(f.vendor, f.product) }))
      .concat([{ label: "<b>Agregar seleccionados</b>", act: "addpending" }, { label: "No es eso, guíame", say: "guíame" }]),
  });
}

// ---------- eventos ----------
function send(text) {
  text = (text || "").trim(); if (!text) return;
  me(text); $("ask").value = "";
  try {
    if (chat.mode === "agregar" && !chat.awaitingTeam && !/(guia|guiame|no se|ni idea)/.test(norm(text))) describe(text, [`Leí: «${esc(text)}»`], false);
    else answer(text);
  } catch (e) { bot("Algo falló al responder: " + esc(e.message)); }
  renderTools(); $("detect").innerHTML = "";
}
$("send").onclick = () => send($("ask").value);
$("ask").addEventListener("keydown", (e) => { if (e.key === "Enter") send($("ask").value); });
msgs.addEventListener("click", async (ev) => {
  const o = ev.target.closest(".opt"); if (!o) return;
  if (o.dataset.say) return send(o.dataset.say);
  const [act, a1, a2] = (o.dataset.act2 || "").split("|");
  if (act === "pick") { const k = a1 + "|" + a2; if (chat.sel.has(k)) chat.sel.delete(k); else chat.sel.set(k, { vendor: a1, product: a2, area: AREAS[chat.area].id }); o.classList.toggle("sel"); }
  else if (act === "done") { const items = [...chat.sel.values()]; if (items.length) await addItems(items, AREAS[chat.area].hint); showArea(chat.area + 1); }
  else if (act === "skip") { bot("Sin problema, lo dejamos pendiente."); showArea(chat.area + 1); }
  else if (act === "cloud") { bot("Perfecto: el servidor de correo lo parcha el proveedor. Lo que sí les toca es Office y los navegadores; eso lo vemos en «computadoras del personal»."); showArea(chat.area + 1); }
  else if (act === "toggle") { o.classList.toggle("sel"); chat.pending[+a1]._off = !o.classList.contains("sel"); }
  else if (act === "help") { window.openHelp && window.openHelp("glosario", a1); }
  else if (act === "addpending") { const items = (chat.pending || []).filter((x) => !x._off); chat.pending = null; if (items.length) await addItems(items); }
});


// ---------- apoyos arriba del campo: modo, contexto, atajos y lo que el radar va entendiendo ----------
const QUICK = {
  preguntar: [
    ["¿Qué parcho primero?", "send"], ["¿Me afecta lo de esta semana?", "send", "¿Me afecta lo explotado esta semana?"], ["¿Qué viene el próximo mes?", "send"],
    ["¿Qué está vencido?", "send"], ["Ransomware", "send", "¿Qué tengo con ransomware?"], ["Expuesto a internet", "send", "¿Qué tengo expuesto a internet?"],
    ["Resumen", "send", "¿Cómo estamos? resumen"], ["¿Qué es EPSS?", "send"], ["¿Qué es KEV?", "send"], ["¿Cómo se calcula la prioridad?", "send", "¿Qué es la prioridad?"],
  ],
  agregar: [
    ["Guíame paso a paso", "send", "guíame"], ...AREAS.map((a, i) => [a.id === "vpn" ? "VPN / acceso remoto" : a.id === "dev" ? "Desarrollo" : a.id === "usuarios" ? "Computadoras" : a.id === "red" ? "Red" : a.id[0].toUpperCase() + a.id.slice(1), "area", String(i)]),
    ["Ejemplo de descripción", "fill", "Tenemos una VPN Fortinet, correo en Office 365 y servidores con Windows y VMware"],
  ],
};
const INTENTS = [
  [/(que es|que son|que significa|explica)/, "Explicar un término"], [/(primero|prioridad|urgente|parch)/, "Prioridades"], [/(hoy|reciente|semana|nuev|ultim|afecta)/, "Explotado reciente"],
  [/(proxim|viene|pronostico|futuro|predic)/, "Pronóstico"], [/(venc|limite|atrasad)/, "Vencidas"], [/ransom/, "Ransomware"], [/(internet|expuest)/, "Exposición"],
];
function renderTools() {
  document.querySelectorAll("#seg span").forEach((x) => x.classList.toggle("act", x.dataset.mode === chat.mode));
  const pend = typeof pendientes === "function" ? pendientes().length : 0;
  $("ctx").innerHTML = `<span class="pill">Equipo: ${esc(TEAM)}</span><span class="pill">${inventory.length} activos</span><span class="pill">${pend} pendientes</span>` +
    (chat.area >= 0 ? `<span class="pill" style="color:#c9ffe9;border-color:rgba(0,255,156,.5)">Guía: paso ${chat.area + 1} de ${AREAS.length}</span>` : "");
  $("qchips").innerHTML = QUICK[chat.mode].map(([lab, kind, val]) => `<span class="qchip" data-k="${kind}" data-v="${esc(val || lab)}">${esc(lab)}</span>`).join("");
  $("ask").placeholder = chat.mode === "agregar" ? "Describe lo que usan, aunque no sepas versiones (ej.: «VPN Fortinet y servidores Windows»)" : "Pregunta al radar o toca un atajo de arriba";
}
function detectTags(text) {
  const t = norm(text); if (!t) { $("detect").innerHTML = ""; return; }
  const tags = [];
  if (chat.mode === "preguntar") for (const [re, lab] of INTENTS) if (re.test(t)) { tags.push(`<span class="tag i">Consulta: ${lab}</span>`); break; }
  const g = /(que es|que son|que significa|explica)/.test(t) && GLOSS.find((x) => x.re.test(t)); if (g) tags.push(`<span class="tag i">Término: ${esc(g.term.split(" · ")[0])}</span>`);
  const r = interpret(text);
  for (const f of r.found.slice(0, 5)) tags.push(`<span class="tag p">${esc(f.vendor)} ${esc(f.product)} · ${kevFor(f.vendor, f.product).length} KEV${inInventory(f.vendor, f.product) ? " · en inventario" : ""}</span>`);
  for (const a of r.areas) tags.push(`<span class="tag i">Área: ${esc(a)}</span>`);
  if (!tags.length) tags.push(`<span class="tag n">Aún no reconozco marcas ni una consulta; sigue escribiendo o toca un atajo</span>`);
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

window.onRadarData = () => {
  renderTools();
  if (chat.greeted) return; chat.greeted = true;
  if (!inventory.length) {
    bot(`Tu equipo <b>${esc(TEAM)}</b> aún no tiene inventario. <b>No necesitas saber exactamente qué tienen:</b> te hago 7 preguntas por área y eliges, o me lo describes como puedas (por ejemplo: «tenemos una VPN Fortinet, correo en Office 365 y servidores Windows»).`,
      { opts: [{ label: "Empezar la guía", say: "guíame" }] });
  } else {
    bot(`Hola. El equipo <b>${esc(TEAM)}</b> tiene <b>${inventory.length}</b> activos y <b>${exposure.length}</b> exposiciones a vulnerabilidades que ya se están explotando. Pregúntame lo que necesites o describe lo que usan, como puedas.`, {
      opts: [{ label: "¿Qué parcho primero?", say: "¿Qué parcho primero?" }, { label: "¿Me afecta lo explotado esta semana?", say: "¿Me afecta lo explotado esta semana?" },
        { label: "¿Qué viene el próximo mes?", say: "¿Qué viene el próximo mes?" }, { label: "¿Qué está vencido?", say: "¿Qué está vencido?" },
        { label: "No sé qué tenemos: guíame", say: "guíame" }, { label: "Crear el inventario de mi equipo", say: "crear el inventario de mi equipo" }],
    });
  }
};
