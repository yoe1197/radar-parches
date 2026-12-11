// Ayuda flotante: cómo se usa el radar, qué representa cada elemento y glosario para quien es nuevo en seguridad.
const STEPS = [
  { t: "Arma el inventario", d: "En «Asistente», cambia a «Agregar al inventario». Te guío por área o describes lo que usan con tus palabras; no hace falta saber versiones.", hl: "#paneChat", tab: "paneChat" },
  { t: "Revisa qué parchar primero", d: "La pestaña «Prioridades» ordena lo pendiente de 0 a 100: arriba lo más urgente.", hl: '[data-tab="paneQueue"]', tab: "paneQueue" },
  { t: "Entiende el porqué", d: "Haz clic en un nodo de la red o en una fila. El panel «Detalle» explica de dónde sale su prioridad y qué pide CISA.", hl: "#right" },
  { t: "Decide y avisa al equipo", d: "En el detalle de una vulnerabilidad: «Programar ventana» con fecha, «Marcar parchado» o «Aceptar riesgo». Todo el equipo lo ve al instante.", hl: "#right" },
  { t: "Quita lo que estorba", d: "Los filtros de arriba ocultan tipos de nodo sin rehacer la red: deja solo lo alto, solo lo expuesto a internet o sube el EPSS mínimo.", hl: "#filters" },
  { t: "Planea el próximo mes", d: "La pestaña «Pronóstico» dice qué proveedores tienen más probabilidad de una nueva vulnerabilidad explotada y cuántas te tocarían.", hl: '[data-tab="paneFc"]', tab: "paneFc" },
  { t: "Cambia la vista", d: "«Ver por ejes» acomoda las vulnerabilidades por EPSS, recencia y prioridad; puedes intercambiar cada eje.", hl: "#mode" },
  { t: "Mantén los datos al día", d: "«Sincronizar CISA + FIRST» baja los catálogos en el momento. También corre solo cada 6 horas.", hl: "#sync" },
];
const LEGEND = [
  ["Poliedro de vidrio con aristas cian", "Un activo de tu equipo (servidor, VPN, correo…). Su tamaño crece con las vulnerabilidades que le aplican.", "#e8fff6"],
  ["Esfera rosa neón", "Prioridad alta (70 o más): parchar ya.", "#ff2d6f"],
  ["Esfera ámbar", "Prioridad media (45 a 69): planear en la siguiente ventana.", "#ffb547"],
  ["Esfera gris", "Prioridad baja.", "#7c8a89"],
  ["Esfera cian", "Programada: ya tiene ventana de mantenimiento.", "#22d3ee"],
  ["Esfera verde neón", "Parchada.", "#00ff9c"],
  ["Esfera violeta", "Explotada en los últimos 30 días, fuera de tu stack: contexto de lo que se ataca hoy.", "#b388ff"],
  ["Nodo pequeño verde agua", "Patrón de ataque (CWE) que une vulnerabilidades parecidas.", "#5eead4"],
  ["Partículas que viajan por una línea", "Prioridad alta sin decisión del equipo todavía.", "#00ff9c"],
  ["Tamaño de la esfera", "Probabilidad EPSS de explotación en 30 días: más grande, más probable.", "#3ecf8e"],
];

let helpTab = "como";
function renderHelp(focus) {
  document.querySelectorAll("#help .tab").forEach((x) => x.classList.toggle("act", x.dataset.htab === helpTab));
  const B = $("helpBody");
  if (helpTab === "como") {
    B.innerHTML = `<p class="why">El radar cruza lo que mantiene tu equipo con lo que atacantes reales ya explotan (CISA KEV) y con lo que probablemente se explote (EPSS), para decidir qué parchar y cuándo.</p>` +
      STEPS.map((s, i) => `<div class="step"><b class="n">${i + 1}</b><div class="grow"><b>${s.t}</b><div class="why" style="margin-top:2px">${s.d}</div>
        <div class="acts" style="margin-top:6px"><button data-show="${i}">Muéstrame</button></div></div></div>`).join("") +
      `<h2>Moverte en la red 3D</h2><div class="why">Arrastra para girar · rueda para acercar · clic derecho y arrastra para mover · clic en un nodo para ver su detalle.</div>`;
  } else if (helpTab === "red") {
    B.innerHTML = `<p class="why">Qué representa cada elemento en la operación del equipo:</p><div class="lg">` +
      LEGEND.map(([a, b, c]) => `<i class="dot" style="width:12px;height:12px;background:${c};box-shadow:0 0 10px ${c}"></i><div><b>${a}</b><div class="why" style="margin:0">${b}</div></div>`).join("") + `</div>`;
  } else {
    B.innerHTML = `<input id="glq" placeholder="Busca un término (EPSS, KEV, CWE…)" style="margin:6px 0 4px">` +
      GLOSS.map((g) => `<div class="gl" id="gl-${g.key}"><h3>${g.term}</h3><p>${g.que}</p><p class="op"><b>En la operación:</b> ${g.op}</p></div>`).join("") +
      `<p class="why">También puedes preguntarle al asistente: «¿qué es EPSS?».</p>`;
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
  if (s.hl === "#right" || s.hl === "#mode" || s.hl === "#sync") $("help").classList.remove("open");
  el.classList.add("hl"); setTimeout(() => el.classList.remove("hl"), 2600);
});
// cualquier término subrayado en la app abre su explicación
document.addEventListener("click", (e) => { const t = e.target.closest(".term"); if (t) { e.stopPropagation(); window.openHelp("glosario", t.dataset.term); } });
// primera visita: señalar el botón de ayuda
if (!localStorage.getItem("radar-ayuda-vista")) { setTimeout(() => { $("fab").classList.add("hl"); setTimeout(() => $("fab").classList.remove("hl"), 3500); }, 2500); localStorage.setItem("radar-ayuda-vista", "1"); }
