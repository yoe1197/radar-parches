// Vistas de operación del equipo: Tablero (kanban) y Calendario de ventanas de mantenimiento.
// Cada movimiento se guarda en patch_actions (Supabase) con quién lo hizo y llega por Realtime a todo el equipo.
let currentView = "red";
const COLS = [
  { id: "pendiente", t: ["Pendiente", "Pending"], c: C.red },
  { id: "programado", t: ["Programado", "Scheduled"], c: C.blu },
  { id: "parchado", t: ["Parchado", "Patched"], c: C.grn },
  { id: "aceptado", t: ["Riesgo aceptado", "Risk accepted"], c: C.acc },
];
const board = { prio: { alta: true, media: true, baja: false }, more: false, month: null };
const fmtDate = (d) => (d ? new Date(d + (String(d).length === 10 ? "T12:00:00" : "")).toLocaleDateString(LOC(), { day: "numeric", month: "short" }) : "—");
const actor = () => window.USER_NAME || tr("Invitado", "Guest");
// quien decidió: «Invitado» / "Guest" se guarda en el idioma de quien lo hizo; se muestra en el idioma actual
const whoLabel = (a) => (/^(invitado|guest)$/i.test(a || "") ? tr("Invitado", "Guest") : a);

// una tarjeta por vulnerabilidad del inventario, con su última decisión
function tasks() {
  const byCve = new Map();
  for (const e of exposure) {
    let t = byCve.get(e.v.cve_id);
    if (!t) { t = { v: e.v, best: e, assets: new Set() }; byCve.set(e.v.cve_id, t); }
    t.assets.add(e.inv.asset); if (e.score > t.best.score) t.best = e;
  }
  for (const t of byCve.values()) { t.act = actionOf(t.v.cve_id); t.col = t.act && t.act.status !== "pendiente" ? t.act.status : "pendiente"; }
  return [...byCve.values()].sort((a, b) => b.best.score - a.best.score);
}
const prioOf = (s) => (s >= 70 ? "alta" : s >= 45 ? "media" : "baja");

async function moveTask(cve, status, windowAt, note) {
  const row = { team: TEAM, cve_id: cve, status, window_at: status === "programado" ? windowAt : null, actor: actor(), note: note || null };
  const { error } = await sb.from("patch_actions").insert(row);
  toast(error ? tr("No se pudo guardar: ", "Could not save: ") + error.message : `${cve}: ${status === "pendiente" ? tr("pendiente", "pending") : stLabel(status)} ${tr("· lo ve todo el equipo", "· the whole team sees it")}`);
}

// diálogo para elegir la fecha de la ventana
let dlgArgs = null; // para volver a pintarlo si cambian de idioma con el diálogo abierto
function askWindow(cve, def, done) {
  dlgArgs = { cve, done };
  const d = $("dlg");
  d.innerHTML = `<b>${tr("Programar ventana", "Schedule window")}</b><div class="mut" style="margin:4px 0 10px">${cve}</div>
    <label class="why">${tr("Fecha de la ventana de mantenimiento", "Maintenance window date")}</label><input type="date" id="dlgDate" value="${def}">
    <label class="why" style="display:block;margin-top:8px">${tr("Nota para el equipo (opcional)", "Note for the team (optional)")}</label><input id="dlgNote" maxlength="280" placeholder="${tr("p. ej. reiniciar el clúster en horario nocturno", "e.g. restart the cluster overnight")}">
    <div class="acts" style="justify-content:flex-end"><button id="dlgCancel">${tr("Cancelar", "Cancel")}</button><button class="pri" id="dlgOk">${tr("Guardar", "Save")}</button></div>`;
  d.classList.add("open"); $("dlgDate").focus();
  $("dlgCancel").onclick = () => d.classList.remove("open");
  $("dlgOk").onclick = () => { d.classList.remove("open"); done($("dlgDate").value, $("dlgNote").value.trim()); };
}
const nextWindow = () => new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);

// ---------- tablero ----------
function renderBoard() {
  const all = tasks();
  const cols = Object.fromEntries(COLS.map((c) => [c.id, []]));
  for (const t of all) if (t.col !== "pendiente" || board.prio[prioOf(t.best.score)]) cols[t.col].push(t);
  const P = [["alta", ["Alta", "High"], C.red], ["media", ["Media", "Medium"], C.amb], ["baja", ["Baja", "Low"], C.low]];
  const head = `<div class="vhead"><b>${tr("Tablero del equipo", "Team board")}</b><span class="mut">${tr("Arrastra una tarjeta para cambiar su estado. Clic para ver el detalle.", "Drag a card to change its status. Click to see the details.")}</span><div class="sp"></div>
    <span class="mut">${tr("Pendientes:", "Pending:")}</span>${P.map(([k, lab, c]) => `<span class="chip ${board.prio[k] ? "" : "off"}" data-prio="${k}"><i class="dot" style="background:${c};color:${c}"></i>${L(lab)}</span>`).join("")}</div>`;
  const card = (t) => {
    const s = t.best.score, col = colorFor(s, t.col === "pendiente" ? null : t.col), od = daysTo(t.v.due_date) < 0 && t.col === "pendiente";
    const meta = t.act && t.col !== "pendiente" ? `<div class="kmeta">${t.col === "programado" ? `🗓 ${fmtDate(t.act.window_at)} · ` : ""}${esc(whoLabel(t.act.actor) || tr("alguien del equipo", "a teammate"))} · ${fmtDate(t.act.created_at)}${t.act.note ? `<br>“${esc(t.act.note)}”` : ""}</div>` : "";
    return `<div class="kcard" draggable="true" data-cve="${t.v.cve_id}" style="--c:${col}"><div class="ktop"><b>${t.v.cve_id}</b><span class="kscore">${s.toFixed(0)}</span></div>
      <div class="ell mut">${esc(t.v.vendor)} ${esc(t.v.product)}</div><div class="ell" style="font-size:12px">${[...t.assets].map(esc).join(", ")}</div>
      <div class="kfoot">EPSS ${pct(t.v.epss)}${t.v.ransomware === "Known" ? ` · <span style="color:${C.red}">ransomware</span>` : ""}${od ? ` · <span style="color:${C.red}">${tr("vencida", "overdue")}</span>` : ""}</div>${meta}</div>`;
  };
  const LIMIT = board.more ? 400 : 25;
  $("view").innerHTML = head + `<div class="kcols">` + COLS.map((c) => {
    const list = cols[c.id];
    return `<div class="kcol" data-col="${c.id}"><div class="khead"><i class="dot" style="background:${c.c};box-shadow:0 0 8px ${c.c}"></i><b>${L(c.t)}</b><span class="mut num">${list.length}</span></div>
      <div class="klist">${list.slice(0, LIMIT).map(card).join("") || `<div class="kempty">${tr("Arrastra aquí", "Drop here")}</div>`}
      ${list.length > LIMIT ? `<button class="kmore" data-more="1">${tr(`Ver ${list.length - LIMIT} más`, `Show ${list.length - LIMIT} more`)}</button>` : ""}</div></div>`;
  }).join("") + `</div>`;
}

// ---------- calendario ----------
function renderCalendar() {
  const now = new Date(); if (!board.month) board.month = new Date(now.getFullYear(), now.getMonth(), 1);
  const m = board.month, y = m.getFullYear(), mo = m.getMonth();
  const first = new Date(y, mo, 1), startDow = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const ev = {};
  const push = (k, html) => (ev[k] = ev[k] || []).push(html);
  const all = tasks();
  for (const t of all) {
    if (t.col === "programado" && t.act?.window_at) push(t.act.window_at, `<span class="cev win" draggable="true" data-cve="${t.v.cve_id}" title="${esc(t.v.vendor + " " + t.v.product)}">${t.v.cve_id} · ${esc([...t.assets][0])}</span>`);
    else if (t.col === "pendiente" && t.v.due_date && t.best.score >= 45) push(t.v.due_date, `<span class="cev due" data-cve="${t.v.cve_id}" title="${tr("Fecha límite CISA", "CISA due date")}">${tr("vence", "due")} ${t.v.cve_id}</span>`);
  }
  const wd = [...Array(7)].map((_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOC(), { weekday: "short" }));
  let cells = "";
  for (let i = 0; i < startDow; i++) cells += `<div class="cday out"></div>`;
  for (let d = 1; d <= days; d++) {
    const dt = new Date(y, mo, d), k = key(dt), isToday = k === key(now), list = ev[k] || [];
    cells += `<div class="cday ${isToday ? "today" : ""}" data-day="${k}"><div class="cnum">${d}</div>${list.slice(0, 4).join("")}${list.length > 4 ? `<span class="mut" style="font-size:10px">+${list.length - 4}</span>` : ""}</div>`;
  }
  const overdue = all.filter((t) => t.col === "pendiente" && daysTo(t.v.due_date) < 0 && t.best.score >= 45).length;
  const sched = all.filter((t) => t.col === "programado").length;
  $("view").innerHTML = `<div class="vhead"><b>${tr("Calendario de ventanas", "Maintenance calendar")}</b>
    <button id="calPrev">‹</button><b style="min-width:130px;text-align:center;text-transform:capitalize">${m.toLocaleDateString(LOC(), { month: "long", year: "numeric" })}</b><button id="calNext">›</button><button id="calToday">${tr("Hoy", "Today")}</button>
    <div class="sp"></div><span class="cev win" style="cursor:default">${tr("ventana programada", "scheduled window")} · ${sched}</span><span class="cev due" style="cursor:default">${tr("fecha límite CISA (pendiente)", "CISA due date (pending)")}</span>
    ${overdue ? `<span class="pill" style="color:${C.red}">${overdue} ${tr(overdue === 1 ? "vencida sin programar" : "vencidas sin programar", "overdue, unscheduled")}</span>` : ""}</div>
    <div class="why" style="margin:0 0 8px">${tr("Arrastra una ventana a otro día para reprogramarla. Programa nuevas desde el Tablero o el detalle de una vulnerabilidad.", "Drag a window to another day to reschedule it. Schedule new ones from the Board or a vulnerability's details.")}</div>
    <div class="cgrid">${wd.map((w) => `<div class="cwd">${w}</div>`).join("")}${cells}</div>`;
  $("calPrev").onclick = () => { board.month = new Date(y, mo - 1, 1); renderCalendar(); };
  $("calNext").onclick = () => { board.month = new Date(y, mo + 1, 1); renderCalendar(); };
  $("calToday").onclick = () => { board.month = null; renderCalendar(); };
}

// ---------- cambiar de vista ----------
function setView(v) {
  currentView = v;
  const op = v === "tablero" || v === "calendario";
  document.querySelectorAll("#viewSeg span").forEach((x) => x.classList.toggle("act", x.dataset.view === v));
  $("viewPanel").classList.toggle("on", op);
  document.body.classList.toggle("opview", op);
  if (!op) setAxesMode(v === "ejes");
  renderViews();
}
window.renderViews = () => { if (currentView === "tablero") renderBoard(); else if (currentView === "calendario") renderCalendar(); };
$("viewSeg").addEventListener("click", (e) => { const v = e.target.closest("[data-view]"); if (v) setView(v.dataset.view); });

// clics y arrastre en tablero y calendario
$("view").addEventListener("click", (e) => {
  const p = e.target.closest("[data-prio]"); if (p) { board.prio[p.dataset.prio] = !board.prio[p.dataset.prio]; return renderBoard(); }
  if (e.target.closest("[data-more]")) { board.more = true; return renderBoard(); }
  const c = e.target.closest("[data-cve]"); if (!c) return;
  const n = nodeById.get("c:" + c.dataset.cve); if (n) select(n, false);
});
let dragCve = null;
$("view").addEventListener("dragstart", (e) => { const c = e.target.closest("[data-cve]"); if (!c) return; dragCve = c.dataset.cve; e.dataTransfer.effectAllowed = "move"; c.classList.add("dragging"); });
$("view").addEventListener("dragend", (e) => { e.target.closest?.("[data-cve]")?.classList.remove("dragging"); document.querySelectorAll(".dropok").forEach((x) => x.classList.remove("dropok")); });
$("view").addEventListener("dragover", (e) => { const z = e.target.closest(".kcol,.cday:not(.out)"); if (!z || !dragCve) return; e.preventDefault(); document.querySelectorAll(".dropok").forEach((x) => x !== z && x.classList.remove("dropok")); z.classList.add("dropok"); });
$("view").addEventListener("drop", (e) => {
  const col = e.target.closest(".kcol"), day = e.target.closest(".cday:not(.out)"); if (!dragCve) return;
  e.preventDefault(); const cve = dragCve; dragCve = null;
  if (col) {
    const st = col.dataset.col;
    if (st === "programado") askWindow(cve, nextWindow(), (d, note) => moveTask(cve, "programado", d, note));
    else moveTask(cve, st);
  } else if (day) moveTask(cve, "programado", day.dataset.day, null);
});
langHooks.push(() => {
  window.renderViews();
  if ($("dlg").classList.contains("open") && dlgArgs) {
    const date = $("dlgDate").value, note = $("dlgNote").value;
    askWindow(dlgArgs.cve, date, dlgArgs.done); $("dlgNote").value = note;
  }
});
