// Desplegables con la identidad del radar: reemplaza la lista nativa (que el sistema pinta en blanco)
// por una lista de vidrio con hover neón. El <select> original se conserva oculto, así el resto del código no cambia.
function closeDropdowns() { document.querySelectorAll(".dd-list.open").forEach((l) => l.classList.remove("open")); }
function enhanceSelect(sel) {
  if (sel._enh) return; sel._enh = true;
  const wrap = document.createElement("span"); wrap.className = "dd";
  sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel); sel.classList.add("dd-native"); sel.tabIndex = -1;
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "dd-btn"; btn.setAttribute("aria-haspopup", "listbox");
  wrap.appendChild(btn);
  const list = document.createElement("div"); list.className = "dd-list glass"; list.setAttribute("role", "listbox"); list._sel = sel;
  document.body.appendChild(list); // fuera de los paneles para que no lo recorte su scroll
  let active = -1;
  const sync = () => (btn.textContent = sel.options[sel.selectedIndex]?.text ?? "");
  const paint = () => list.querySelectorAll(".dd-opt").forEach((o, i) => o.classList.toggle("act", i === active));
  const build = () => {
    list.innerHTML = [...sel.options].map((o, i) => `<div class="dd-opt ${i === sel.selectedIndex ? "sel" : ""}" role="option" data-i="${i}">${o.text}</div>`).join("");
    active = sel.selectedIndex; paint();
  };
  const open = () => {
    document.querySelectorAll(".dd-list").forEach((l) => { if (!document.body.contains(l._sel)) l.remove(); });
    closeDropdowns(); build();
    const r = btn.getBoundingClientRect(); list.style.minWidth = r.width + "px"; list.classList.add("open");
    const h = list.offsetHeight, below = innerHeight - r.bottom > h + 8;
    list.style.left = Math.min(r.left, innerWidth - list.offsetWidth - 8) + "px";
    list.style.top = (below ? r.bottom + 6 : r.top - h - 6) + "px";
  };
  const choose = (i) => { if (i < 0) return; sel.selectedIndex = i; sync(); closeDropdowns(); sel.dispatchEvent(new Event("change", { bubbles: true })); btn.focus(); };
  btn.addEventListener("click", (e) => { e.stopPropagation(); list.classList.contains("open") ? closeDropdowns() : open(); });
  btn.addEventListener("keydown", (e) => {
    const isOpen = list.classList.contains("open");
    if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); if (!isOpen) return open(); active = (active + (e.key === "ArrowDown" ? 1 : -1) + sel.options.length) % sel.options.length; paint(); }
    else if (e.key === "Enter" && isOpen) { e.preventDefault(); choose(active); }
    else if (e.key === "Escape") closeDropdowns();
  });
  list.addEventListener("mousemove", (e) => { const o = e.target.closest(".dd-opt"); if (o) { active = +o.dataset.i; paint(); } });
  list.addEventListener("click", (e) => { e.stopPropagation(); const o = e.target.closest(".dd-opt"); if (o) choose(+o.dataset.i); });
  sel.addEventListener("change", sync);
  sel._sync = sync;
  sync();
}
document.addEventListener("click", closeDropdowns);
addEventListener("resize", closeDropdowns);
document.addEventListener("scroll", (e) => { if (!e.target.closest?.(".dd-list")) closeDropdowns(); }, true);
document.querySelectorAll("select").forEach(enhanceSelect);
// los paneles se vuelven a pintar (detalle, filtros): mejorar cualquier <select> nuevo
new MutationObserver(() => document.querySelectorAll("select:not(.dd-native)").forEach(enhanceSelect)).observe(document.body, { childList: true, subtree: true });
// al cambiar de idioma: cerrar listas abiertas y volver a leer el texto de cada opción elegida
langHooks.push(() => { closeDropdowns(); document.querySelectorAll("select.dd-native").forEach((s) => s._sync && s._sync()); });
