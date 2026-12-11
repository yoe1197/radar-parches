// Idioma de la interfaz: español o inglés. Por defecto, el idioma del navegador de quien entra;
// el switch ES/EN del header lo cambia y la elección se recuerda en este equipo.
let LANG = (() => {
  const saved = localStorage.getItem("radar-lang");
  if (saved === "es" || saved === "en") return saved;
  const l = (navigator.languages && navigator.languages[0]) || navigator.language || "en";
  return l.toLowerCase().startsWith("es") ? "es" : "en";
})();
const tr = (es, en) => (LANG === "en" ? en : es);
const LOC = () => (LANG === "en" ? "en-US" : "es-MX");
const langHooks = []; // cada módulo registra cómo volver a pintar sus textos

// Texto fijo del HTML: el español va en el elemento y el inglés en data-en / data-en-ph / data-en-title.
function applyStatic() {
  document.documentElement.lang = LANG;
  document.title = tr("Radar de parches · KEV + EPSS en 3D", "Patch Radar · KEV + EPSS in 3D");
  document.querySelectorAll("[data-en]").forEach((el) => { if (el.dataset.es == null) el.dataset.es = el.innerHTML; el.innerHTML = LANG === "en" ? el.dataset.en : el.dataset.es; });
  document.querySelectorAll("[data-en-ph]").forEach((el) => { if (el.dataset.esPh == null) el.dataset.esPh = el.placeholder; el.placeholder = LANG === "en" ? el.dataset.enPh : el.dataset.esPh; });
  document.querySelectorAll("[data-en-title]").forEach((el) => { if (el.dataset.esTitle == null) el.dataset.esTitle = el.title; el.title = LANG === "en" ? el.dataset.enTitle : el.dataset.esTitle; });
  const sw = document.getElementById("lang");
  if (sw) { sw.dataset.lang = LANG; sw.setAttribute("aria-checked", String(LANG === "en")); sw.title = tr("Cambiar a inglés", "Switch to Spanish"); }
}
function setLang(l) {
  if (l === LANG) return;
  LANG = l; localStorage.setItem("radar-lang", l);
  applyStatic();
  for (const h of langHooks) { try { h(); } catch (e) { console.error(e); } }
}
document.getElementById("lang").addEventListener("click", (e) => {
  const pick = e.target.closest("[data-l]");
  setLang(pick ? pick.dataset.l : LANG === "es" ? "en" : "es");
});
document.getElementById("lang").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLang(LANG === "es" ? "en" : "es"); } });
applyStatic();
