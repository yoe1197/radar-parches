// Ayuda flotante (español / inglés): cómo se usa el radar, qué representa cada elemento
// y glosario para quien es nuevo en seguridad.
const STEPS = [
  { t: ["Arma el inventario", "Build the inventory"], d: ["En «Asistente», cambia a «Agregar al inventario». Te guío por área o describes lo que usan con tus palabras; no hace falta saber versiones.", "In “Assistant”, switch to “Add to inventory”. I'll guide you by area or you describe what you use in your own words; no versions needed."], hl: "#paneChat", tab: "paneChat" },
  { t: ["Revisa qué parchar primero", "Check what to patch first"], d: ["La pestaña «Prioridades» ordena lo pendiente de 0 a 100: arriba lo más urgente.", "The “Priorities” tab ranks pending items from 0 to 100: most urgent on top."], hl: '[data-tab="paneQueue"]', tab: "paneQueue" },
  { t: ["Entiende el porqué", "Understand why"], d: ["Haz clic en un nodo de la red o en una fila. El panel «Detalle» explica de dónde sale su prioridad y qué pide CISA.", "Click a node in the network or a row. The “Details” panel explains where its priority comes from and what CISA requires."], hl: "#right" },
  { t: ["Decide y avisa al equipo", "Decide and tell the team"], d: ["En el detalle de una vulnerabilidad: «Programar ventana» con fecha, «Marcar parchado» o «Aceptar riesgo». Todo el equipo lo ve al instante.", "In a vulnerability's details: “Schedule window” with a date, “Mark patched” or “Accept risk”. The whole team sees it instantly."], hl: "#right" },
  { t: ["Quita lo que estorba", "Hide what gets in the way"], d: ["Los filtros de arriba ocultan tipos de nodo sin rehacer la red: deja solo lo alto, solo lo expuesto a internet o sube el EPSS mínimo.", "The filters above hide node types without rebuilding the network: keep only high, only internet-facing, or raise the minimum EPSS."], hl: "#filters" },
  { t: ["Planea el próximo mes", "Plan next month"], d: ["La pestaña «Pronóstico» dice qué proveedores tienen más probabilidad de una nueva vulnerabilidad explotada y cuántas te tocarían.", "The “Forecast” tab shows which vendors are most likely to get a new exploited vulnerability and how many would hit you."], hl: '[data-tab="paneFc"]', tab: "paneFc" },
  { t: ["Cambia la vista", "Change the view"], d: ["«Red» o «Ejes»: en ejes, las vulnerabilidades se acomodan por EPSS, recencia y prioridad, y puedes intercambiar cada eje.", "“Network” or “Axes”: in axes, vulnerabilities are placed by EPSS, recency and priority, and you can swap each axis."], hl: "#viewSeg" },
  { t: ["Mantén los datos al día", "Keep the data fresh"], d: ["El indicador «Datos en vivo» dice cuándo se actualizó por última vez. «Actualizar» trae ya lo último de CISA y FIRST; también corre solo cada 6 horas.", "The “Live data” indicator shows when it was last updated. “Refresh” pulls the latest from CISA and FIRST right now; it also runs on its own every 6 hours."], hl: "#live" },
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
  if (s.tab) document.querySelector(`#left .tab[data-tab="${s.tab}"]`)?.click();
  const el = document.querySelector(s.hl); if (!el) return;
  if (["#right", "#viewSeg", "#live"].includes(s.hl)) $("help").classList.remove("open");
  el.classList.add("hl"); setTimeout(() => el.classList.remove("hl"), 2600);
});
// cualquier término subrayado en la app abre su explicación
document.addEventListener("click", (e) => { const t = e.target.closest(".term"); if (t) { e.stopPropagation(); window.openHelp("glosario", t.dataset.term); } });
// primera visita: señalar el botón de ayuda
if (!localStorage.getItem("radar-ayuda-vista")) { setTimeout(() => { $("fab").classList.add("hl"); setTimeout(() => $("fab").classList.remove("hl"), 3500); }, 2500); localStorage.setItem("radar-ayuda-vista", "1"); }
langHooks.push(() => { if ($("help").classList.contains("open")) renderHelp(); });
