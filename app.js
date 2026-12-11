// Radar de parches: KEV (CISA) + EPSS (FIRST) sobre el inventario del equipo, en una red 3D.
const SUPABASE_URL = "https://izvbgppeceoafcgeuywx.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml6dmJncHBlY2VvYWZjZ2V1eXd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NDc5MTcsImV4cCI6MjExMjUyMzkxN30.qTbqIiOa-O4oWr3K9U0WE7whF2cN-4Xu0I0LNiN3RSM"; // llave pública (anon); la seguridad la ponen las políticas RLS
const sb = window.sbClient || supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
// equipo: el de la dirección (?equipo=), si no el de la cuenta, si no el de ejemplo
const TEAM = new URLSearchParams(location.search).get("equipo") || new URLSearchParams(location.search).get("team") || window.USER_TEAM || "demo";

const C = { red: "#ff2d6f", amb: "#ffb547", low: "#7c8a89", blu: "#22d3ee", grn: "#00ff9c", pur: "#b388ff", asset: "#e8fff6", cwe: "#5eead4", neo: "#00ff9c", acc: "#4b5563" };
const CWE = {
  "CWE-78": ["Inyección de comandos del SO", "OS command injection"], "CWE-77": ["Inyección de comandos", "Command injection"], "CWE-502": ["Deserialización insegura", "Insecure deserialization"],
  "CWE-416": ["Uso después de liberar", "Use after free"], "CWE-94": ["Inyección de código", "Code injection"], "CWE-287": ["Autenticación rota", "Broken authentication"],
  "CWE-20": ["Validación de entrada", "Improper input validation"], "CWE-22": ["Path traversal", "Path traversal"], "CWE-787": ["Escritura fuera de límites", "Out-of-bounds write"],
  "CWE-119": ["Desbordamiento de memoria", "Memory buffer overflow"], "CWE-89": ["Inyección SQL", "SQL injection"], "CWE-306": ["Falta de autenticación", "Missing authentication"],
  "CWE-843": ["Confusión de tipos", "Type confusion"], "CWE-79": ["XSS", "XSS"], "CWE-918": ["SSRF", "SSRF"], "CWE-269": ["Gestión de privilegios", "Improper privilege management"],
  "CWE-863": ["Autorización incorrecta", "Incorrect authorization"], "CWE-434": ["Subida de archivos sin control", "Unrestricted file upload"], "CWE-288": ["Evasión de autenticación", "Authentication bypass"],
  "CWE-476": ["Puntero nulo", "Null pointer dereference"], "CWE-125": ["Lectura fuera de límites", "Out-of-bounds read"], "CWE-190": ["Desbordamiento de enteros", "Integer overflow"],
  "CWE-122": ["Desbordamiento de heap", "Heap overflow"], "CWE-284": ["Control de acceso", "Improper access control"], "CWE-862": ["Falta de autorización", "Missing authorization"],
  "CWE-798": ["Credenciales embebidas", "Hard-coded credentials"], "CWE-611": ["XXE", "XXE"], "CWE-400": ["Consumo de recursos", "Uncontrolled resource consumption"],
  "CWE-200": ["Exposición de información", "Information exposure"], "CWE-121": ["Desbordamiento de pila", "Stack overflow"],
};
const cweName = (w) => (CWE[w] ? CWE[w][LANG === "en" ? 1 : 0] : "");
const STATUS = { programado: ["programado", "scheduled"], parchado: ["parchado", "patched"], aceptado: ["riesgo aceptado", "risk accepted"] };
const stLabel = (st) => (STATUS[st] ? STATUS[st][LANG === "en" ? 1 : 0] : st);
const PARTS = { epss: ["EPSS", "EPSS"], exposicion: ["exposición", "exposure"], criticidad: ["criticidad", "criticality"], ransomware: ["ransomware", "ransomware"], recencia: ["recencia", "recency"] };
const DIMS = {
  epss: { label: () => "EPSS", f: (v) => v.percentile ?? 0 },
  recencia: { label: () => tr("Recencia", "Recency"), f: (v) => recency(v) },
  prioridad: { label: () => tr("Prioridad", "Priority"), f: (v) => (v._score ?? 0) / 100 },
  criticidad: { label: () => tr("Criticidad", "Criticality"), f: (v) => (v._crit ?? 2) / 3 },
  vence: { label: () => tr("Vencimiento", "Due date"), f: (v) => { const d = daysTo(v.due_date); return Math.max(0, Math.min(1, 1 - d / 365)); } },
};

let vulns = [], inventory = [], actions = [], lastSync = null, FC = null, vendorFc = [];
let byCve = new Map(), nodeById = new Map(), selected = null, axesMode = false;
const today = new Date();
const daysSince = (d) => (today - new Date(d)) / 864e5;
const daysTo = (d) => (d ? (new Date(d) - today) / 864e5 : 999);
const recency = (v) => Math.exp(-Math.max(0, daysSince(v.date_added)) / 365);
const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const $ = (id) => document.getElementById(id);
// término con explicación: al hacer clic abre la ayuda en esa entrada del glosario
const T = (key, label) => `<span class="term" data-term="${key}">${label}</span>`;
const pct = (x) => (x == null ? "—" : (x * 100).toFixed(x < 0.1 ? 1 : 0) + "%");

function toast(msg, ms = 2600) { const t = $("toast"); t.textContent = msg; t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = "none"), ms); }

// ---------- datos ----------
async function loadVulns() {
  const cols = "cve_id,vendor,product,name,description,required_action,date_added,due_date,ransomware,cwes,epss,percentile";
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("vulns").select(cols).order("date_added", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) break;
  }
  vulns = all; byCve = new Map(vulns.map((v) => [v.cve_id, v]));
}
async function loadInventory() { const { data } = await sb.from("inventory").select("*").eq("team", TEAM).order("created_at"); inventory = data || []; }
async function loadActions() { const { data } = await sb.from("patch_actions").select("*").eq("team", TEAM).order("created_at"); actions = data || []; }
async function loadSync() { const { data } = await sb.from("sync_runs").select("*").order("ran_at", { ascending: false }).limit(1); lastSync = data?.[0] || null; }

function matches(inv, v) {
  const iv = norm(inv.vendor), ip = norm(inv.product), kv = norm(v.vendor), kp = norm(v.product);
  const vOk = kv.includes(iv) || iv.includes(kv);
  return vOk && (kp.includes(ip) || ip.includes(kp));
}
// última decisión del equipo sobre una vulnerabilidad ("pendiente" = se regresó a la fila)
function actionOf(cve) { let a = null; for (const x of actions) if (x.cve_id === cve) a = x; return a; }
function statusOf(cve) { const st = actionOf(cve)?.status; return st && st !== "pendiente" ? st : null; }
function score(v, inv) {
  const p = v.percentile ?? 0, e = inv.exposure === "internet" ? 1 : 0.4, c = inv.criticality / 3;
  const r = v.ransomware === "Known" ? 1 : 0, u = recency(v);
  const parts = { epss: 40 * p, exposicion: 20 * e, criticidad: 15 * c, ransomware: 15 * r, recencia: 10 * u };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}
const stateFor = (s, st) => st || (s >= 70 ? "alta" : s >= 45 ? "media" : "baja");
const STATE_COLOR = { alta: C.red, media: C.amb, baja: C.low, programado: C.blu, parchado: C.grn, aceptado: C.acc, recent: C.pur, asset: C.asset, cwe: C.cwe };
const colorFor = (s, st) => STATE_COLOR[stateFor(s, st)];

// ---------- modelo de exposición ----------
let exposure = []; // {inv, v, score, parts, status}
function computeExposure() {
  exposure = [];
  for (const inv of inventory) for (const v of vulns) if (matches(inv, v)) {
    const { total, parts } = score(v, inv);
    exposure.push({ inv, v, score: total, parts, status: statusOf(v.cve_id, inv.asset) });
  }
  exposure.sort((a, b) => b.score - a.score);
}

// ---------- grafo 3D: nodos de vidrio con brillo neón ----------
const glowTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.22, "rgba(255,255,255,.5)"); r.addColorStop(0.55, "rgba(255,255,255,.1)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
const GEO = { sphere: new THREE.SphereGeometry(1, 28, 18), ico: new THREE.IcosahedronGeometry(1, 0), edges: new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 0)), oct: new THREE.OctahedronGeometry(1, 0) };
const matCache = new Map();
function mats(color, dim) {
  const k = color + (dim ? ":d" : "");
  if (matCache.has(k)) return matCache.get(k);
  const f = dim ? 0.12 : 1;
  const m = {
    core: new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 * f }),
    shell: new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.05, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.2 * f, depthWrite: false }),
    glow: new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.6 * f, blending: THREE.AdditiveBlending, depthWrite: false }),
    edge: new THREE.LineBasicMaterial({ color: C.blu, transparent: true, opacity: 0.9 * f }),
  };
  matCache.set(k, m); return m;
}
function nodeObject(n) {
  const r = 2.4 * Math.cbrt(n.val), g = new THREE.Group(), m = mats(n.color, n._dim);
  const glow = new THREE.Sprite(m.glow), shell = new THREE.Mesh(n.kind === "asset" ? GEO.ico : GEO.sphere, m.shell);
  const core = new THREE.Mesh(n.kind === "asset" ? GEO.oct : GEO.sphere, m.core);
  shell.scale.setScalar(r);
  if (n.kind === "asset") {
    core.scale.setScalar(r * 0.34); glow.scale.setScalar(r * 3);
    const edge = new THREE.LineSegments(GEO.edges, m.edge); edge.scale.setScalar(r * 1.01);
    g.add(glow, shell, edge, core); n._parts = { core, shell, glow, edge };
  } else {
    core.scale.setScalar(r * (n.kind === "cwe" ? 0.55 : 0.4)); glow.scale.setScalar(r * (n.kind === "cwe" ? 2.2 : 3.6));
    g.add(glow, shell, core); n._parts = { core, shell, glow };
  }
  n._obj = g; n._val0 = n.val; n._paintKey = n.color + (n._dim ? ":d" : "");
  return g;
}
function paint(n) {
  if (!n._parts) return;
  const key = n.color + (n._dim ? ":d" : ""); if (key === n._paintKey) return;
  const m = mats(n.color, n._dim); n._paintKey = key;
  n._parts.core.material = m.core; n._parts.shell.material = m.shell; n._parts.glow.material = m.glow; if (n._parts.edge) n._parts.edge.material = m.edge;
}

// ---------- filtros: quitar lo que estorba sin rehacer la red ----------
const F = { kinds: { asset: true, alta: true, media: true, baja: true, programado: true, parchado: true, recent: true, cwe: true }, internet: false, ransom: false, epss: 0, focus: "" };
function visible(n) {
  if (!n) return false;
  const st = n.state === "aceptado" ? "parchado" : n.state;
  if (F.kinds[st] === false) return false;
  if (n.kind === "asset") return (!F.internet || n.ref.exposure === "internet") && (!F.focus || n.id === F.focus);
  if (n.kind === "cwe") return !F.focus || (n.assets || []).includes(F.focus);
  if ((n.ref.epss ?? 0) < F.epss) return false;
  if (F.ransom && n.ref.ransomware !== "Known") return false;
  if (F.internet && !n.internet) return false;
  if (F.focus && !(n.assets || []).includes(F.focus)) return false;
  return true;
}
const vis = (x) => visible(typeof x === "object" ? x : nodeById.get(x));
function refreshVis() { Graph.nodeVisibility((n) => visible(n)).linkVisibility((l) => vis(l.source) && vis(l.target)); }

const Graph = ForceGraph3D()($("graph"))
  .backgroundColor("rgba(0,0,0,0)")
  .showNavInfo(false)
  .nodeLabel((n) => `<div style="background:rgba(6,10,9,.86);border:1px solid rgba(0,255,156,.35);box-shadow:0 0 18px rgba(0,255,156,.2);padding:6px 9px;border-radius:9px;font:12px Inter,system-ui">${n.label}</div>`)
  .nodeVal((n) => n.val)
  .nodeThreeObject((n) => n._obj || nodeObject(n))
  .linkColor((l) => l.color)
  .linkOpacity(0.22)
  .linkWidth((l) => l.w || 0)
  .linkDirectionalParticles((l) => l.particles || 0)
  .linkDirectionalParticleWidth(1.8)
  .linkDirectionalParticleColor(() => C.neo)
  .onNodeClick((n) => select(n, true))
  .onNodeHover((n) => hover(n));
Graph.d3Force("charge").strength(-45);
Graph.scene().fog = new THREE.FogExp2(0x000000, 0.0011);
// hover: el nodo y sus conexiones se iluminan en neón
let hovered = null;
const touches = (l, n) => n && (l.source === n || l.target === n || l.source?.id === n.id || l.target?.id === n.id);
function hover(n) {
  if (n === hovered) return;
  if (hovered?._parts) hovered._parts.glow.scale.multiplyScalar(1 / 1.6);
  hovered = n || null;
  if (hovered?._parts) hovered._parts.glow.scale.multiplyScalar(1.6);
  $("graph").style.cursor = n ? "pointer" : "";
  Graph.linkWidth((l) => (touches(l, hovered) ? 1.2 : l.w || 0)).linkColor((l) => (touches(l, hovered) ? C.neo : l.color));
}
refreshVis();

function upsertNode(spec) {
  let n = nodeById.get(spec.id);
  if (!n) { n = { ...spec }; nodeById.set(spec.id, n); return n; }
  Object.assign(n, spec); paint(n);
  if (n._obj && n._val0) n._obj.scale.setScalar(Math.cbrt(n.val / n._val0));
  return n;
}
function rebuild() {
  computeExposure();
  const keep = new Set(), links = [];
  const add = (spec) => { keep.add(spec.id); return upsertNode(spec); };
  const cveBest = new Map();
  for (const e of exposure) { const b = cveBest.get(e.v.cve_id); if (!b || e.score > b.score) cveBest.set(e.v.cve_id, e); }

  for (const inv of inventory) {
    const n = exposure.filter((e) => e.inv.id === inv.id).length;
    add({ id: "a:" + inv.id, kind: "asset", state: "asset", ref: inv, val: 40 + Math.min(n, 60), color: C.asset,
      label: `<b>${esc(inv.asset)}</b><br>${esc(inv.vendor)} ${esc(inv.product)} · ${n} KEV` });
  }
  for (const [cve, e] of cveBest) {
    const v = e.v; v._score = e.score; v._crit = e.inv.criticality;
    const mine = exposure.filter((x) => x.v.cve_id === cve);
    add({ id: "c:" + cve, kind: "cve", ref: v, best: e, state: stateFor(e.score, e.status), assets: mine.map((x) => "a:" + x.inv.id), internet: mine.some((x) => x.inv.exposure === "internet"), val: 1 + 7 * (v.epss ?? 0), color: colorFor(e.score, e.status),
      label: `<b>${cve}</b> · ${tr("prioridad", "priority")} ${e.score.toFixed(0)}<br>${esc(v.vendor)} ${esc(v.product)}<br>EPSS ${pct(v.epss)}` });
  }
  for (const e of exposure) links.push({ source: "a:" + e.inv.id, target: "c:" + e.v.cve_id, color: e.score >= 70 ? C.red : "#3c4a47", w: e.score >= 70 ? 0.5 : 0, particles: e.score >= 70 && !e.status ? 2 : 0 });

  // lo que se está explotando ahora (últimos 30 días) aunque no esté en tu stack
  const recent = vulns.filter((v) => daysSince(v.date_added) <= 30 && !cveBest.has(v.cve_id));
  for (const v of recent) {
    v._score = 0; v._crit = 1;
    add({ id: "c:" + v.cve_id, kind: "recent", state: "recent", assets: [], internet: false, ref: v, val: 1 + 7 * (v.epss ?? 0), color: C.pur,
      label: `<b>${v.cve_id}</b> · ${haceDias(Math.round(daysSince(v.date_added)))}<br>${esc(v.vendor)} ${esc(v.product)} ${tr("(fuera de tu stack)", "(outside your stack)")}` });
  }
  // patrones de ataque (CWE) que conectan tu stack con lo que se explota hoy
  const cweCount = new Map();
  for (const v of [...[...cveBest.values()].map((e) => e.v), ...recent]) for (const w of v.cwes || []) cweCount.set(w, (cweCount.get(w) || 0) + 1);
  for (const [w, k] of cweCount) {
    if (k < 2) continue;
    const as = new Set(); for (const e of exposure) if ((e.v.cwes || []).includes(w)) as.add("a:" + e.inv.id);
    add({ id: "w:" + w, kind: "cwe", state: "cwe", assets: [...as], ref: w, val: 2 + k / 4, color: C.cwe, label: `<b>${w}</b> · ${cweName(w) || tr("patrón de ataque", "attack pattern")}<br>${k} ${tr("vulnerabilidades", "vulnerabilities")}` });
  }
  for (const v of [...[...cveBest.values()].map((e) => e.v), ...recent]) for (const w of v.cwes || []) if (keep.has("w:" + w)) links.push({ source: "c:" + v.cve_id, target: "w:" + w, color: "#1f5f57" });

  for (const id of [...nodeById.keys()]) if (!keep.has(id)) nodeById.delete(id);
  applyAxes();
  Graph.graphData({ nodes: [...nodeById.values()], links });
  renderQueue(); renderForecast(); renderTicker(); renderFilters(); refreshVis();
  if (window.onRadarData) window.onRadarData();
  if (window.renderViews) window.renderViews();
  if (selected && nodeById.has(selected.id)) select(nodeById.get(selected.id), false);
  renderStatus();
}

function renderStatus() {
  const el = $("status"); delete el.dataset.en; delete el.dataset.es;
  const n = vulns.length.toLocaleString(LOC());
  el.textContent = tr(`${n} KEV · ${inventory.length} activos · ${exposure.length} exposiciones`, `${n} KEV · ${inventory.length} assets · ${exposure.length} exposures`);
  const when = lastSync ? new Date(lastSync.ran_at).toLocaleString(LOC(), { dateStyle: "medium", timeStyle: "short" }) : "—";
  $("statusPop").innerHTML = tr(
    `<b>${n}</b> vulnerabilidades con explotación confirmada por CISA (KEV).<br>Equipo <b>${esc(TEAM)}</b>: <b>${inventory.length}</b> activos en el inventario.<br><b>${exposure.length}</b> exposiciones: cruces entre un activo y una vulnerabilidad explotada que le aplica.<br>Última actualización de datos: ${when}.`,
    `<b>${n}</b> vulnerabilities with exploitation confirmed by CISA (KEV).<br>Team <b>${esc(TEAM)}</b>: <b>${inventory.length}</b> assets in the inventory.<br><b>${exposure.length}</b> exposures: matches between an asset and an exploited vulnerability that applies to it.<br>Last data update: ${when}.`);
  renderLive();
}
let syncing = false;
function ago(d) {
  const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000));
  if (m < 1) return tr("hace un momento", "just now");
  if (m < 60) return tr(`hace ${m} min`, `${m} min ago`);
  const h = Math.round(m / 60); if (h < 48) return tr(`hace ${h} h`, `${h} h ago`);
  return tr(`hace ${Math.round(h / 24)} días`, `${Math.round(h / 24)} days ago`);
}
function renderLive() {
  $("live").classList.toggle("busy", syncing);
  $("liveTxt").textContent = syncing ? tr("Actualizando desde CISA y FIRST…", "Updating from CISA and FIRST…") : tr(`Datos en vivo · ${lastSync ? ago(lastSync.ran_at) : "—"}`, `Live data · ${lastSync ? ago(lastSync.ran_at) : "—"}`);
  $("sync").disabled = syncing;
  $("sync").innerHTML = syncing ? "⟳ …" : `⟳ <span class="syncLbl">${tr("Actualizar", "Refresh")}</span>`;
  $("livePop").innerHTML = tr(
    `<b>Datos en vivo.</b> El radar usa dos fuentes públicas: <b>CISA KEV</b> (vulnerabilidades que atacantes ya explotan) y <b>FIRST EPSS</b> (probabilidad de explotación en 30 días).<br>Se actualizan solas cada 6 horas. <b>Actualizar</b> las trae en este momento y todo el equipo ve el cambio.`,
    `<b>Live data.</b> The radar uses two public sources: <b>CISA KEV</b> (vulnerabilities attackers already exploit) and <b>FIRST EPSS</b> (probability of exploitation in 30 days).<br>They refresh on their own every 6 hours. <b>Refresh</b> pulls them right now and the whole team sees the change.`);
}
setInterval(() => { if (!syncing) renderLive(); }, 30000);

// ---------- dimensiones intercambiables ----------
function renderAxisOptions() {
  for (const id of ["ax", "ay", "az"]) {
    const el = $(id), cur = el.value;
    el.innerHTML = Object.entries(DIMS).map(([k, d]) => `<option value="${k}">${d.label()}</option>`).join("");
    if (cur) el.value = cur;
  }
}
renderAxisOptions();
$("ax").value = "epss"; $("ay").value = "recencia"; $("az").value = "prioridad";
function renderHeaderButtons() {
  $("axesBar").classList.toggle("on", axesMode && !document.body.classList.contains("opview"));
  renderLive();
}
renderHeaderButtons();
function applyAxes() {
  const S = 420, fx = DIMS[$("ax").value].f, fy = DIMS[$("ay").value].f, fz = DIMS[$("az").value].f;
  for (const n of nodeById.values()) {
    if (axesMode && (n.kind === "cve" || n.kind === "recent")) { n.fx = (fx(n.ref) - 0.5) * S; n.fy = (fy(n.ref) - 0.5) * S; n.fz = (fz(n.ref) - 0.5) * S; }
    else { delete n.fx; delete n.fy; delete n.fz; }
  }
}
function setAxesMode(on) {
  if (on === axesMode) { renderHeaderButtons(); return; }
  axesMode = on;
  renderHeaderButtons();
  applyAxes(); Graph.d3ReheatSimulation();
  setTimeout(() => Graph.zoomToFit(900, 70, (n) => visible(n)), 700);
};
for (const id of ["ax", "ay", "az"]) $(id).onchange = () => { applyAxes(); Graph.d3ReheatSimulation(); };

// ---------- paneles ----------
function renderQueue() {
  const seen = new Set(), rows = [];
  for (const e of exposure) { if (e.status === "parchado" || e.status === "aceptado" || seen.has(e.v.cve_id)) continue; seen.add(e.v.cve_id); rows.push(e); if (rows.length >= 8) break; }
  $("queue").innerHTML = rows.map((e) => `<div class="row" data-id="c:${e.v.cve_id}"><i class="dot" style="background:${colorFor(e.score, e.status)}"></i>
    <div class="grow"><div class="ell"><b>${e.v.cve_id}</b> <span class="mut">${esc(e.inv.asset)}</span></div><div class="ell mut">${esc(e.v.vendor)} ${esc(e.v.product)}${e.status ? " · " + stLabel(e.status) : ""}</div></div>
    <div class="num">${e.score.toFixed(0)}</div></div>`).join("") || `<div class="mut">${tr("Sin exposiciones. Agrega activos con el asistente.", "No exposures yet. Add assets with the assistant.")}</div>`;
}
function monthKey(d) { const x = new Date(d); return x.getUTCFullYear() * 12 + x.getUTCMonth(); }
function renderForecast() {
  const nowK = monthKey(today), vendors = new Map();
  for (const inv of inventory) {
    const vs = vulns.filter((v) => matches({ vendor: inv.vendor, product: "" }, { vendor: v.vendor, product: "" }));
    vendors.set(inv.vendor, vs);
  }
  const rows = [];
  for (const [vendor, vs] of vendors) {
    let num = 0, den = 0;
    for (let age = 1; age <= 24; age++) { const k = nowK - age, w = Math.pow(0.85, age - 1); num += w * vs.filter((v) => monthKey(v.date_added) === k).length; den += w; }
    const lam = num / den, p = 1 - Math.exp(-lam), last = vs[0]?.date_added;
    rows.push({ vendor, lam, p, last, n: vs.length });
  }
  rows.sort((a, b) => b.p - a.p);
  vendorFc = rows;
  $("forecast").innerHTML = rows.map((r) => `<div class="row" data-q="${esc(r.vendor)}"><div class="grow"><div class="ell">${esc(r.vendor)} <span class="mut">· ${r.n} ${tr("en KEV · última", "in KEV · last")} ${r.last ?? "—"}</span></div>
    <div class="bar"><i style="width:${(r.p * 100).toFixed(0)}%"></i></div></div><div class="num">${pct(r.p)}</div></div>`).join("");
}
function renderTicker() {
  const last = vulns.slice(0, 10);
  $("ticker").innerHTML = `<span class="mut">${tr("Explotadas recientemente (CISA KEV):", "Recently exploited (CISA KEV):")}</span>` + last.map((v) => `<span data-id="c:${v.cve_id}"><b style="color:${C.neo}">${v.cve_id}</b> <span class="mut">${esc(v.vendor)} ${esc(v.product)} · ${v.date_added}</span></span>`).join("");
}
document.addEventListener("click", (ev) => {
  const r = ev.target.closest("[data-id]"); if (r && nodeById.has(r.dataset.id)) return select(nodeById.get(r.dataset.id), true);
  if (r && byCve.has(r.dataset.id.slice(2))) return showCveOnly(byCve.get(r.dataset.id.slice(2)));
  const q = ev.target.closest("[data-q]"); if (q) { $("q").value = q.dataset.q; search(); }
});

function fly(n) {
  if (n.x == null) return;
  const d = 90, r = 1 + d / Math.hypot(n.x || 1, n.y || 1, n.z || 1);
  Graph.cameraPosition({ x: n.x * r, y: n.y * r, z: n.z * r }, n, 900);
}
// plurales y nombres que dependen del idioma actual
const nDias = (d) => `${d} ${d === 1 ? tr("día", "day") : tr("días", "days")}`;
const haceDias = (d) => (d <= 0 ? tr("explotada hoy", "exploited today") : tr(`explotada hace ${nDias(d)}`, `exploited ${nDias(d)} ago`));
const actorLabel = (a) => (/^(invitado|guest)$/i.test(a || "") ? tr("Invitado", "Guest") : a || "");
function select(n, move) {
  selected = n; if (move) fly(n);
  $("right").classList.add("has");
  const D = $("detail"); delete D.dataset.en; delete D.dataset.es; // ya no es el texto fijo: que el cambio de idioma no lo borre
  if (n.kind === "asset") {
    const inv = n.ref, ex = exposure.filter((e) => e.inv.id === inv.id);
    const top = ex.slice(0, 5);
    const crit = [["", "", ""], ["Baja", "Low"], ["Importante", "Important"], ["Crítica", "Critical"]][inv.criticality];
    D.innerHTML = `<div style="font-size:16px;font-weight:600">${esc(inv.asset)}</div><div class="mut">${esc(inv.vendor)} ${esc(inv.product)}</div>
      <div class="kv"><div>${T("exposicion", tr("Exposición", "Exposure"))}</div><div>${inv.exposure === "internet" ? tr("Expuesto a internet", "Internet-facing") : tr("Red interna", "Internal network")}</div>
      <div>${T("criticidad", tr("Criticidad", "Criticality"))}</div><div>${tr(crit[0], crit[1])}</div>
      <div>${T("kev", tr("KEV que aplican", "Matching KEV"))}</div><div>${ex.length}</div><div>${tr("Pendientes", "Pending")}</div><div>${ex.filter((e) => !e.status).length}</div></div>
      <h2>${tr("Lo más urgente", "Most urgent")}</h2>${top.map((e) => `<div class="row" data-id="c:${e.v.cve_id}"><i class="dot" style="background:${colorFor(e.score, e.status)}"></i><div class="grow ell">${e.v.cve_id} <span class="mut">${esc(e.v.name || "")}</span></div><div class="num">${e.score.toFixed(0)}</div></div>`).join("")}
      <div class="acts"><button id="expAsset">${inv.exposure === "internet" ? tr("Es de red interna", "It's internal") : tr("Está expuesto a internet", "It's internet-facing")}</button>
      <select id="critAsset" style="width:auto"><option value="3">${tr("Crítica", "Critical")}</option><option value="2">${tr("Importante", "Important")}</option><option value="1">${tr("Baja", "Low")}</option></select>
      <button id="focAsset">${F.focus === n.id ? tr("Ver todo", "Show all") : tr("Ver solo este activo", "Show only this asset")}</button><button id="delAsset">${tr("Quitar", "Remove")}</button></div>`;
    $("critAsset").value = inv.criticality;
    $("critAsset").onchange = async (e) => { await sb.from("inventory").update({ criticality: +e.target.value }).eq("id", inv.id); toast(tr("Criticidad actualizada", "Criticality updated")); };
    $("expAsset").onclick = async () => { await sb.from("inventory").update({ exposure: inv.exposure === "internet" ? "interna" : "internet" }).eq("id", inv.id); toast(tr("Exposición actualizada", "Exposure updated")); };
    $("focAsset").onclick = () => { F.focus = F.focus === n.id ? "" : n.id; renderFilters(); refreshVis(); select(n, false); };
    $("delAsset").onclick = async () => { await sb.from("inventory").delete().eq("id", inv.id); toast(tr("Activo quitado", "Asset removed")); };
  } else if (n.kind === "cve" || n.kind === "recent") {
    const v = n.ref, e = n.best;
    const parts = e ? Object.entries(e.parts).map(([k, x]) => `<div>${PARTS[k] ? PARTS[k][LANG === "en" ? 1 : 0] : k}</div><div class="num">${x.toFixed(1)}<div class="bar"><i style="width:${Math.min(100, x * 2.5)}%"></i></div></div>`).join("") : "";
    const assets = exposure.filter((x) => x.v.cve_id === v.cve_id).map((x) => x.inv.asset);
    const st = e ? statusOf(v.cve_id) : null, act = actionOf(v.cve_id);
    const days = Math.round(daysSince(v.date_added));
    D.innerHTML = `<div style="font-size:16px;font-weight:600">${v.cve_id}</div><div class="mut">${esc(v.vendor)} ${esc(v.product)}</div>
      <p>${esc(v.name || "")}</p><p class="mut" style="font-size:12px">${esc(v.description || "")}</p>
      <div class="kv"><div>${T("epss", tr("EPSS (30 días)", "EPSS (30 days)"))}</div><div><b>${pct(v.epss)}</b> · ${tr("percentil", "percentile")} ${pct(v.percentile)}</div>
      <div>${T("kev", tr("En KEV desde", "In KEV since"))}</div><div>${v.date_added} (${nDias(days)})</div>
      <div>${T("vence", tr("Fecha límite CISA", "CISA due date"))}</div><div>${v.due_date || "—"}${daysTo(v.due_date) < 0 ? ' <span class="pill" style="color:' + C.red + '">' + tr("vencida", "overdue") + "</span>" : ""}</div>
      <div>${T("ransomware", "Ransomware")}</div><div>${v.ransomware === "Known" ? '<span class="pill" style="color:' + C.red + '">' + tr("usada en campañas", "used in campaigns") + "</span>" : tr("No reportado", "Not reported")}</div>
      <div>${T("cwe", tr("Patrón", "Pattern"))}</div><div>${(v.cwes || []).map((w) => `${w} ${cweName(w) ? "· " + cweName(w) : ""}`).join("<br>") || "—"}</div>
      <div>${tr("Activos", "Assets")}</div><div>${assets.map(esc).join(", ") || `<span class="mut">${tr("ninguno de tu stack", "none in your stack")}</span>`}</div>
      ${st ? `<div>${T("estados", tr("Estado", "Status"))}</div><div><span class="pill">${stLabel(st)}</span>${st === "programado" && act?.window_at ? ` 🗓 ${act.window_at}` : ""}<div class="mut" style="font-size:11px">${esc(actorLabel(act?.actor))}${act?.note ? ` · “${esc(act.note)}”` : ""}</div></div>` : ""}</div>
      ${e ? `<h2>${tr("Por qué tiene", "Why its")} ${T("prioridad", tr("prioridad", "priority"))} ${tr("de", "is")} ${e.score.toFixed(0)}</h2><div class="kv">${parts}</div>` : ""}
      <h2>${tr("Acción que pide CISA", "Action required by CISA")}</h2><div class="mut" style="font-size:12px">${esc(v.required_action || "—")}</div>
      ${e ? `<div class="acts"><input type="date" id="win" style="width:auto" value="${new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)}">
      <button class="pri" data-act="programado">${tr("Programar ventana", "Schedule window")}</button><button data-act="parchado">${tr("Marcar parchado", "Mark patched")}</button><button data-act="aceptado">${tr("Aceptar riesgo", "Accept risk")}</button></div>` : ""}`;
    D.querySelectorAll("[data-act]").forEach((b) => (b.onclick = async () => {
      const { error } = await sb.from("patch_actions").insert({ team: TEAM, cve_id: v.cve_id, status: b.dataset.act, window_at: b.dataset.act === "programado" ? $("win").value : null, actor: window.USER_NAME || tr("Invitado", "Guest") });
      toast(error ? tr("No se pudo guardar: ", "Could not save: ") + error.message : `${v.cve_id}: ${stLabel(b.dataset.act)} ${tr("(lo ve todo el equipo)", "(the whole team sees it)")}`);
    }));
  } else if (n.kind === "cwe") {
    const w = n.ref, inStack = exposure.filter((e) => (e.v.cwes || []).includes(w));
    const recent = vulns.filter((v) => daysSince(v.date_added) <= 30 && (v.cwes || []).includes(w));
    D.innerHTML = `<div style="font-size:16px;font-weight:600">${w}</div><div class="mut">${cweName(w) || tr("Patrón de ataque", "Attack pattern")}</div>
      <div class="kv"><div>${tr("En tu stack", "In your stack")}</div><div>${new Set(inStack.map((e) => e.v.cve_id)).size} ${tr("vulnerabilidades", "vulnerabilities")}</div><div>${tr("Explotadas en 30 días", "Exploited in 30 days")}</div><div>${recent.length} ${tr("(todo KEV)", "(all of KEV)")}</div></div>
      <div class="why">${tr("Si este patrón se está explotando hoy fuera de tu stack, es una señal temprana para revisar tus activos con la misma debilidad.", "If this pattern is being exploited today outside your stack, it's an early signal to review your assets with the same weakness.")}</div>`;
  }
}
$("closeDetail").onclick = () => $("right").classList.remove("has");
function showCveOnly(v) { select({ kind: "recent", ref: v, id: "x" }, false); }

function search() {
  const q = norm($("q").value); if (!q) return;
  const hits = [...nodeById.values()].filter((n) => norm(n.label.replace(/<[^>]+>/g, " ")).includes(q) || (q === "ransomware" && n.ref?.ransomware === "Known"));
  for (const n of nodeById.values()) { n._dim = hits.length > 0 && !hits.includes(n); paint(n); }
  if (hits[0]) select(hits.sort((a, b) => (b.ref?._score ?? 0) - (a.ref?._score ?? 0))[0], true);
  toast(`${hits.length} ${hits.length === 1 ? tr("coincidencia", "match") : tr("coincidencias", "matches")}`);
}
$("q").addEventListener("keydown", (e) => { if (e.key === "Enter") search(); });
$("q").addEventListener("input", () => { if (!$("q").value) for (const n of nodeById.values()) { n._dim = false; paint(n); } });

// ---------- barra de filtros ----------
const KIND_LABEL = { asset: [["Activos", "Assets"], C.asset], alta: [["Alta", "High"], C.red], media: [["Media", "Medium"], C.amb], baja: [["Baja", "Low"], C.low], programado: [["Programado", "Scheduled"], C.blu], parchado: [["Parchado", "Patched"], C.grn], recent: [["Explotada fuera de tu stack", "Exploited outside your stack"], C.pur], cwe: [["Patrones CWE", "CWE patterns"], C.cwe] };
function renderFilters() {
  const cnt = {}; for (const n of nodeById.values()) { const k = n.state === "aceptado" ? "parchado" : n.state; cnt[k] = (cnt[k] || 0) + 1; }
  const focusName = F.focus && nodeById.get(F.focus)?.ref.asset;
  $("filters").innerHTML = Object.entries(KIND_LABEL).map(([k, [lab, col]]) => `<span class="chip ${F.kinds[k] ? "" : "off"}" data-kind="${k}"><i class="dot" style="background:${col};color:${col}"></i>${lab[LANG === "en" ? 1 : 0]} <span class="mut num">${cnt[k] || 0}</span></span>`).join("") +
    `<span class="chip ${F.internet ? "on" : ""}" data-flag="internet">${tr("Solo expuesto a internet", "Internet-facing only")}</span><span class="chip ${F.ransom ? "on" : ""}" data-flag="ransom">${tr("Solo ransomware", "Ransomware only")}</span>` +
    `<span class="chip range">EPSS ≥ <input type="range" id="fEpss" min="0" max="0.9" step="0.05" value="${F.epss}"><b class="num" id="fEpssV">${Math.round(F.epss * 100)}%</b></span>` +
    (focusName ? `<span class="chip on" data-flag="focus">${tr("Solo", "Only")} ${esc(focusName)} ✕</span>` : "") +
    `<span class="chip" data-flag="reset">${tr("Limpiar", "Reset")}</span>`;
  $("fEpss").oninput = (e) => { F.epss = +e.target.value; $("fEpssV").textContent = Math.round(F.epss * 100) + "%"; refreshVis(); };
}
$("filters").addEventListener("click", (ev) => {
  const k = ev.target.closest("[data-kind]"); const f = ev.target.closest("[data-flag]");
  if (k) F.kinds[k.dataset.kind] = !F.kinds[k.dataset.kind];
  else if (f) {
    const fl = f.dataset.flag;
    if (fl === "focus") F.focus = "";
    else if (fl === "reset") { for (const x in F.kinds) F.kinds[x] = true; F.internet = F.ransom = false; F.epss = 0; F.focus = ""; }
    else F[fl] = !F[fl];
  } else return;
  renderFilters(); refreshVis();
});

// ---------- pestañas ----------
document.querySelectorAll("#left .tab").forEach((t) => (t.onclick = () => {
  document.querySelectorAll("#left .tab").forEach((x) => x.classList.toggle("act", x === t));
  document.querySelectorAll("#left .pane").forEach((p) => p.classList.toggle("act", p.id === t.dataset.tab));
}));

// ---------- sincronización en vivo ----------
$("sync").onclick = async () => {
  syncing = true; renderLive();
  try {
    const { data, error } = await sb.functions.invoke("sync-kev", { method: "POST" });
    if (error) throw error;
    toast(tr(`KEV ${data.catalogo}: ${data.kev_total} vulnerabilidades, ${data.nuevos} nuevas · EPSS ${data.epss}`, `KEV ${data.catalogo}: ${data.kev_total} vulnerabilities, ${data.nuevos} new · EPSS ${data.epss}`), 4000);
  } catch (e) { toast(tr("Error al sincronizar: ", "Sync error: ") + e.message); }
  syncing = false; await loadSync(); renderLive();
};

sb.channel("radar-" + TEAM)
  .on("postgres_changes", { event: "*", schema: "public", table: "inventory", filter: `team=eq.${TEAM}` }, async () => { await loadInventory(); rebuild(); })
  .on("postgres_changes", { event: "*", schema: "public", table: "patch_actions", filter: `team=eq.${TEAM}` }, async () => { await loadActions(); rebuild(); })
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "sync_runs" }, async () => { await Promise.all([loadVulns(), loadSync()]); rebuild(); runLSTM(); toast(tr("Catálogo KEV + EPSS actualizado en vivo", "KEV + EPSS catalog updated live")); })
  .subscribe();

// ---------- red neuronal LSTM: carga mensual de vulnerabilidades explotadas ----------
let lstmProg = null; // avance del entrenamiento, para volver a escribirlo si cambian de idioma
function renderLSTMProg() {
  if (FC || !lstmProg) return;
  const box = $("lstm"); delete box.dataset.en; delete box.dataset.es;
  box.textContent = tr(`Entrenando LSTM en tu navegador… época ${lstmProg.ep}/90 · pérdida ${lstmProg.loss.toFixed(4)}`, `Training the LSTM in your browser… epoch ${lstmProg.ep}/90 · loss ${lstmProg.loss.toFixed(4)}`);
}
async function runLSTM() {
  const box = $("lstm");
  if (!window.tf) { setTimeout(runLSTM, 400); return; }
  const start = 2023 * 12, end = monthKey(today) - 1; // meses completos desde ene-2023
  const counts = Array.from({ length: end - start + 1 }, () => 0), mine = counts.slice();
  const stackCves = new Set(exposure.map((e) => e.v.cve_id));
  for (const v of vulns) { const k = monthKey(v.date_added) - start; if (k >= 0 && k < counts.length) { counts[k]++; if (stackCves.has(v.cve_id)) mine[k]++; } }
  const W = 6, H = 6;
  // cada ventana se normaliza por su propio nivel: la red aprende la forma, no la escala (aguanta la tendencia al alza)
  const win = (i) => { const w = counts.slice(i - W, i), m = Math.max(1, w.reduce((a, b) => a + b, 0) / W); return { x: w.map((v) => [v / m]), m }; };
  const X = [], Y = [];
  for (let i = W; i < counts.length - H; i++) { const { x, m } = win(i); X.push(x); Y.push([counts[i] / m]); }
  const model = tf.sequential();
  model.add(tf.layers.lstm({ units: 16, inputShape: [W, 1] }));
  model.add(tf.layers.dense({ units: 1 }));
  model.compile({ optimizer: tf.train.adam(0.01), loss: "meanSquaredError" });
  const xs = tf.tensor3d(X), ys = tf.tensor2d(Y);
  await model.fit(xs, ys, { epochs: 90, verbose: 0, callbacks: { onEpochEnd: (ep, l) => { if (ep % 15 === 0) { lstmProg = { ep, loss: l.loss }; renderLSTMProg(); } } } });
  xs.dispose(); ys.dispose();
  const predAt = (i) => { const { x, m } = win(i); return tf.tidy(() => model.predict(tf.tensor3d([x])).dataSync()[0]) * m; };
  const test = [];
  for (let i = counts.length - H; i < counts.length; i++) test.push({ i, real: counts[i], lstm: predAt(i), naive: counts[i - 1], prom3: (counts[i - 1] + counts[i - 2] + counts[i - 3]) / 3 });
  const mae = (k) => test.reduce((a, t) => a + Math.abs(t.real - t[k]), 0) / test.length;
  const errs = { lstm: mae("lstm"), naive: mae("naive"), prom3: mae("prom3") };
  const n = counts.length;
  const fc = { lstm: predAt(n), naive: counts[n - 1], prom3: (counts[n - 1] + counts[n - 2] + counts[n - 3]) / 3 };
  const best = Object.keys(errs).sort((a, b) => errs[a] - errs[b])[0];
  const next = fc[best];
  const share = mine.slice(-12).reduce((a, b) => a + b, 0) / Math.max(1, counts.slice(-12).reduce((a, b) => a + b, 0));
  FC = { next, share, bestKey: best, errs, lstm: fc.lstm, month: end + 1, H, counts, test };
  renderLSTM();
}
const MODEL_NAME = { lstm: ["LSTM", "LSTM"], naive: ["igual que el mes pasado", "same as last month"], prom3: ["promedio de 3 meses", "3-month average"] };
function renderLSTM() {
  if (!FC) return;
  const box = $("lstm"); delete box.dataset.en; delete box.dataset.es;
  const nm = (k) => MODEL_NAME[k][LANG === "en" ? 1 : 0];
  FC.best = nm(FC.bestKey);
  FC.mes = new Date(Math.floor(FC.month / 12), FC.month % 12, 1).toLocaleDateString(LOC(), { month: "long", year: "numeric" });
  drawSpark(FC.counts, FC.test, FC.lstm);
  const e = FC.errs;
  box.innerHTML = tr(
    `Pronóstico para <b>${FC.mes}</b> (modelo con menor error: <b>${FC.best}</b>): <b style="color:${C.neo}">${FC.next.toFixed(0)}</b> nuevas vulnerabilidades explotadas en KEV; con la proporción de tu stack en 12 meses (${pct(FC.share)}), <b style="color:${C.neo}">≈ ${(FC.next * FC.share).toFixed(1)}</b> te tocarían a ti.<br>Error medio en los últimos ${FC.H} meses (vulnerabilidades/mes): LSTM <b>${e.lstm.toFixed(1)}</b> · igual que el mes pasado <b>${e.naive.toFixed(1)}</b> · promedio 3 meses <b>${e.prom3.toFixed(1)}</b>. LSTM sola: ${FC.lstm.toFixed(0)}.`,
    `Forecast for <b>${FC.mes}</b> (lowest-error model: <b>${FC.best}</b>): <b style="color:${C.neo}">${FC.next.toFixed(0)}</b> new exploited vulnerabilities in KEV; with your stack's share over 12 months (${pct(FC.share)}), <b style="color:${C.neo}">≈ ${(FC.next * FC.share).toFixed(1)}</b> would hit you.<br>Mean error over the last ${FC.H} months (vulnerabilities/month): LSTM <b>${e.lstm.toFixed(1)}</b> · same as last month <b>${e.naive.toFixed(1)}</b> · 3-month average <b>${e.prom3.toFixed(1)}</b>. LSTM alone: ${FC.lstm.toFixed(0)}.`);
}
function drawSpark(counts, test, next) {
  const cv = $("spark"), g = cv.getContext("2d"), Wd = cv.width, Ht = cv.height, n = counts.length + 1, mx = Math.max(...counts, next) * 1.1;
  const X = (i) => 10 + (i / (n - 1)) * (Wd - 20), Y = (v) => Ht - 14 - (v / mx) * (Ht - 28);
  g.clearRect(0, 0, Wd, Ht);
  g.strokeStyle = "rgba(255,255,255,.07)"; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, 14 + k * (Ht - 28) / 3); g.lineTo(Wd, 14 + k * (Ht - 28) / 3); g.stroke(); }
  g.lineWidth = 3; g.strokeStyle = "#9aa3a1"; g.beginPath(); counts.forEach((c, i) => (i ? g.lineTo(X(i), Y(c)) : g.moveTo(X(i), Y(c)))); g.stroke();
  g.strokeStyle = C.grn; g.setLineDash([6, 5]); g.beginPath(); test.forEach((t, k) => (k ? g.lineTo(X(t.i), Y(t.lstm)) : g.moveTo(X(t.i), Y(t.lstm)))); g.lineTo(X(n - 1), Y(next)); g.stroke(); g.setLineDash([]);
  g.fillStyle = C.neo; g.shadowColor = C.neo; g.shadowBlur = 12; g.beginPath(); g.arc(X(n - 1), Y(next), 6, 0, 7); g.fill(); g.shadowBlur = 0;
  g.fillStyle = "#8f9795"; g.font = "20px Inter,system-ui"; g.fillText(tr("ene-2023", "Jan 2023"), 8, Ht - 0); const lab = tr("próximo mes", "next month"); g.fillText(lab, Wd - g.measureText(lab).width - 8, Ht - 0);
}

// ---------- arranque ----------
(async () => {
  if (window.AUTH_BLOCK) return;
  try {
    await Promise.all([loadVulns(), loadInventory(), loadActions(), loadSync()]);
    rebuild();
    setTimeout(() => Graph.zoomToFit(800, 60), 2500);
    runLSTM();
  } catch (e) { $("status").textContent = tr("Error al cargar: ", "Loading error: ") + e.message; }
})();

// al cambiar de idioma: volver a pintar textos sin rehacer la red ni perder la selección
langHooks.push(() => {
  renderAxisOptions(); for (const id of ["ax", "ay", "az"]) $(id).dispatchEvent(new Event("change"));
  renderHeaderButtons(); rebuild(); renderLSTM(); renderLSTMProg();
  if (selected && !nodeById.has(selected.id)) select(selected, false); // detalle abierto desde fuera de la red
});
