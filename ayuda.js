// Ayuda flotante (español / inglés): cómo se usa el radar, qué representa cada elemento
// y glosario para quien es nuevo en seguridad.
const STEPS = [
  { t: ["Entra con cuenta o como invitado", "Sign in or enter as a guest"], d: ["Con cuenta, el radar recuerda tu equipo y lo que describes. Tu usuario está arriba a la derecha.", "With an account, the radar keeps your team and what you describe. Your user is at the top right."], hl: "#userChip", close: true },
  { t: ["Arma el inventario", "Build the inventory"], d: ["En «Asistente» → «Agregar al inventario»: te guío por área o lo describes con tus palabras, sin versiones.", "In “Assistant” → “Add to inventory”: I guide you by area or you describe it in your own words, no versions needed."], hl: "#paneChat", tab: "paneChat" },
  { t: ["Revisa qué parchar primero", "Check what to patch first"], d: ["«Prioridades» ordena lo pendiente de 0 a 100. Clic en una fila para ver el porqué.", "“Priorities” ranks pending items from 0 to 100. Click a row to see why."], hl: '[data-tab="paneQueue"]', tab: "paneQueue" },
  { t: ["Decide", "Decide"], d: ["En el detalle: programar ventana, marcar parchado o aceptar riesgo. Todo el equipo lo ve al instante.", "In the details: schedule a window, mark patched or accept the risk. The whole team sees it instantly."], hl: "#right", view: "red", close: true },
  { t: ["Mueve el trabajo en el Tablero", "Move work on the Board"], d: ["Arrastra tarjetas entre Pendiente, Programado, Parchado y Riesgo aceptado. Cada una dice quién la movió.", "Drag cards between Pending, Scheduled, Patched and Risk accepted. Each one shows who moved it."], hl: "#viewPanel", view: "tablero", close: true },
  { t: ["Agenda en el Calendario", "Plan on the Calendar"], d: ["Ventanas programadas (cian) y fechas límite de CISA de lo pendiente (rosa). Arrastra una ventana para reprogramarla.", "Scheduled windows (cyan) and CISA due dates of pending items (pink). Drag a window to reschedule it."], hl: "#viewPanel", view: "calendario", close: true },
  { t: ["Explora la red o por ejes", "Explore the network or by axes"], d: ["«Red» muestra cómo se conectan tus activos con lo explotado; «Ejes» acomoda por EPSS, recencia y prioridad. Los filtros ocultan lo que estorba.", "“Network” shows how your assets connect to what's exploited; “Axes” places items by EPSS, recency and priority. Filters hide what gets in the way."], hl: "#axesBar", view: "ejes", close: true },
  { t: ["Planea el próximo mes", "Plan next month"], d: ["«Pronóstico» dice qué proveedores probablemente tengan algo nuevo explotado y cuánto te tocaría.", "“Forecast” shows which vendors will likely get something newly exploited and how much would hit you."], hl: '[data-tab="paneFc"]', tab: "paneFc" },
  { t: ["Datos en vivo e idioma", "Live data and language"], d: ["«Datos en vivo» dice cuándo se actualizó; «Actualizar» trae ya lo último de CISA y FIRST (también corre solo cada 6 h). ES / EN cambia el idioma.", "“Live data” shows when it was last updated; “Refresh” pulls the latest from CISA and FIRST now (it also runs every 6 h). ES / EN switches the language."], hl: "#live", close: true },
];
const LEGEND = [
  [["Poliedro de vidrio con aristas cian", "Glass polyhedron with cyan edges"], ["Un activo de tu equipo (servidor, VPN, correo…). Su tamaño crece con las vulnerabilidades que le aplican.", "An asset of your team (server, VPN, email…). It grows with the vulnerabilities that apply to it."], "#e8fff6"],
  [["Esfera rosa neón", "Neon pink sphere"], ["Prioridad alta (70 o más): parchar ya.", "High priority (70 or more): patch now."], "#ff2d6f"],
  [["Esfera ámbar", "Amber sphere"], ["Prioridad media (45 a 69): planear en la siguiente ventana.", "Medium priority (45 to 69): plan it for the next window."], "#ffb547"],
  [["Esfera gris", "Gray sphere"], ["Prioridad baja.", "Low priority."], "#7c8a89"],
  [["Esfera cian", "Cyan sphere"], ["Programada: ya tiene ventana de mantenimiento.", "Scheduled: it already has a maintenance window."], "#22d3ee"],
  [["Esfera verde neón", "Neon green sphere"], ["Parchada.", "Patched."], "#00ff9c"],
  [["Esfera violeta", "Violet sphere"], ["Explotada en los últimos 30 días, fuera de tu stack: contexto de lo que se ataca hoy.", "Exploited in the last 30 days, outside your stack: context of what's being attacked today."], "#b388ff"],
  [["Nodo pequeño verde agua", "Small teal node"], ["Patrón de ataque (CWE) que une vulnerabilidades parecidas.", "Attack pattern (CWE) linking similar vulnerabilities."], "#5eead4"],
  [["Partículas que viajan por una línea", "Particles traveling along a line"], ["Prioridad alta sin decisión del equipo todavía.", "High priority with no team decision yet."], "#00ff9c"],
  [["Tamaño de la esfera", "Sphere size"], ["Probabilidad EPSS de explotación en 30 días: más grande, más probable.", "EPSS probability of exploitation in 30 days: bigger means more likely."], "#3ecf8e"],
  [["Bloque cian en el Calendario", "Cyan block in the Calendar"], ["Ventana de mantenimiento programada: qué CVE y en qué activo.", "Scheduled maintenance window: which CVE on which asset."], "#22d3ee"],
  [["Contorno rosa en el Calendario", "Pink outline in the Calendar"], ["Fecha límite de CISA de algo que sigue pendiente.", "CISA due date of something still pending."], "#ff2d6f"],
];

let helpTab = "como";
function renderHelp(focus) {
  document.querySelectorAll("#help .tab").forEach((x) => x.classList.toggle("act", x.dataset.htab === helpTab));
  const B = $("helpBody");
  if (helpTab === "como") {
    B.innerHTML = `<p class="why">${tr("El radar cruza lo que mantiene tu equipo con lo que atacantes reales ya explotan (CISA KEV) y con lo que probablemente se explote (EPSS), para decidir qué parchar y cuándo.", "The radar matches what your team maintains against what real attackers already exploit (CISA KEV) and what is likely to be exploited (EPSS), to decide what to patch and when.")}</p>` +
      STEPS.map((s, i) => `<div class="step"><b class="n">${i + 1}</b><div class="grow"><b>${L(s.t)}</b><div class="why" style="margin-top:2px">${L(s.d)}</div>
        <div class="acts" style="margin-top:6px"><button data-show="${i}">${tr("Muéstrame", "Show me")}</button></div></div></div>`).join("") +
      `<h2>${tr("Moverte en la red 3D", "Moving around the 3D network")}</h2><div class="why">${tr("Arrastra para girar · rueda para acercar · clic derecho y arrastra para mover · clic en un nodo para ver su detalle.", "Drag to rotate · scroll to zoom · right-click and drag to pan · click a node to see its details.")}</div>`;
  } else if (helpTab === "red") {
    B.innerHTML = `<p class="why">${tr("Qué representa cada elemento en la operación del equipo:", "What each element means for the team's operations:")}</p><div class="lg">` +
      LEGEND.map(([a, b, c]) => `<i class="dot" style="width:12px;height:12px;background:${c};box-shadow:0 0 10px ${c}"></i><div><b>${L(a)}</b><div class="why" style="margin:0">${L(b)}</div></div>`).join("") + `</div>`;
  } else {
    B.innerHTML = `<input id="glq" placeholder="${tr("Busca un término (EPSS, KEV, CWE…)", "Search a term (EPSS, KEV, CWE…)")}" style="margin:6px 0 4px">` +
      GLOSS.map((g) => `<div class="gl" id="gl-${g.key}"><h3>${L(g.term)}</h3><p>${L(g.que)}</p><p class="op"><b>${tr("En la operación:", "In operations:")}</b> ${L(g.op)}</p></div>`).join("") +
      `<p class="why">${tr("También puedes preguntarle al asistente: «¿qué es EPSS?».", "You can also ask the assistant: “what is EPSS?”.")}</p>`;
    $("glq").oninput = (e) => { const q = norm(e.target.value); document.querySelectorAll(".gl").forEach((d) => (d.style.display = !q || norm(d.textContent).includes(q) ? "" : "none")); };
    if (focus) { const el = $("gl-" + focus); if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 2200); } }
  }
}
window.openHelp = (tab, focus) => { helpTab = tab || "como"; $("help").classList.add("open"); renderHelp(focus); };
$("fab").onclick = () => ($("help").classList.contains("open") ? $("help").classList.remove("open") : window.openHelp(helpTab));
$("helpClose").onclick = () => $("help").classList.remove("open");
document.querySelectorAll("#help .tab").forEach((t) => (t.onclick = () => { helpTab = t.dataset.htab; renderHelp(); }));
$("helpBody").addEventListener("click", (e) => {
  const b = e.target.closest("[data-show]"); if (!b) return;
  const s = STEPS[+b.dataset.show];
  if (s.view && typeof setView === "function") setView(s.view);
  if (s.tab) document.querySelector(`#left .tab[data-tab="${s.tab}"]`)?.click();
  const el = document.querySelector(s.hl); if (!el) return;
  if (s.close) $("help").classList.remove("open");
  el.classList.add("hl"); setTimeout(() => el.classList.remove("hl"), 2600);
});
// cualquier término subrayado en la app abre su explicación
document.addEventListener("click", (e) => { const t = e.target.closest(".term"); if (t) { e.stopPropagation(); window.openHelp("glosario", t.dataset.term); } });
// primera visita: señalar el botón de ayuda
if (!localStorage.getItem("radar-ayuda-vista")) { setTimeout(() => { $("fab").classList.add("hl"); setTimeout(() => $("fab").classList.remove("hl"), 3500); }, 2500); localStorage.setItem("radar-ayuda-vista", "1"); }
langHooks.push(() => {
  if (!$("help").classList.contains("open")) return;
  const q = $("glq")?.value; // conservar la búsqueda del glosario
  renderHelp();
  if (q && $("glq")) { $("glq").value = q; $("glq").dispatchEvent(new Event("input")); }
});
