// Sesión con Supabase Auth: cuenta con correo y contraseña, o entrada como invitado.
// Con cuenta, el radar recuerda el equipo de cada persona y el inventario que describió.
// En la landing pinta el formulario en #authCard; en la app protege la entrada y muestra el usuario.
(() => {
  const URL_ = "https://izvbgppeceoafcgeuywx.supabase.co";
  const KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml6dmJncHBlY2VvYWZjZ2V1eXd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NDc5MTcsImV4cCI6MjExMjUyMzkxN30.qTbqIiOa-O4oWr3K9U0WE7whF2cN-4Xu0I0LNiN3RSM";
  const STORE = "sb-izvbgppeceoafcgeuywx-auth-token";
  const sb = (window.sbClient = supabase.createClient(URL_, KEY, { auth: { persistSession: true, detectSessionInUrl: true, storageKey: STORE } }));
  const isApp = /app\.html$/.test(location.pathname);
  const qs = new URLSearchParams(location.search);
  const guestParam = qs.has("invitado") || qs.has("guest");
  const T = (es, en) => (typeof tr === "function" ? tr(es, en) : es);
  const slug = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
  const escH = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // sesión guardada, leída de inmediato para saber el equipo antes de cargar datos
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) {}
  const applyUser = (u) => {
    window.AUTH_USER = u || null;
    const md = (u && u.user_metadata) || {};
    window.USER_NAME = u && !u.is_anonymous ? md.name || (u.email ? u.email.split("@")[0] : T("Invitado", "Guest")) : u || guestParam ? T("Invitado", "Guest") : "";
    window.USER_TEAM = (u && md.team) || null;
    window.IS_GUEST = !u || !!u.is_anonymous;
  };
  applyUser(stored && stored.user);

  const appUrl = () => location.pathname.replace(/[^/]*$/, "") + "app.html";
  const landingUrl = () => location.pathname.replace(/[^/]*$/, "") + "index.html#entrar";

  if (isApp && !stored && !guestParam) { window.AUTH_BLOCK = true; location.replace(landingUrl()); return; }

  async function enterAsGuest() {
    const { error } = await sb.auth.signInAnonymously({ options: { data: { name: T("Invitado", "Guest"), team: "demo" } } });
    location.href = error ? appUrl() + "?invitado=1" : appUrl();
  }

  // cambiar de equipo: con sesión se guarda en la cuenta; sin sesión, en la dirección
  window.switchTeam = async (team) => {
    const s = slug(team) || "mi-equipo";
    if (window.AUTH_USER) { await sb.auth.updateUser({ data: { team: s } }); location.href = appUrl(); }
    else location.search = "?invitado=1&equipo=" + encodeURIComponent(s);
  };
  window.signOutRadar = async () => { await sb.auth.signOut(); location.href = landingUrl(); };

  // ---------- estilos propios del formulario y del usuario ----------
  const css = document.createElement("style");
  css.textContent = `
  .au{display:flex;flex-direction:column;gap:10px;font-size:13px}
  .au-tabs{display:flex;gap:3px;padding:3px;border-radius:11px;border:1px solid var(--line);background:rgba(255,255,255,.03)}
  .au-tabs span{flex:1;text-align:center;padding:7px 0;border-radius:8px;cursor:pointer;color:var(--mut);transition:all .15s}
  .au-tabs span.act{background:rgba(62,207,142,.16);color:#d9fff0;box-shadow:inset 0 0 0 1px rgba(0,255,156,.4)}
  .au label{font-size:11px;color:var(--mut);display:block;margin-bottom:3px}
  .au input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.35);color:var(--tx);font:inherit;outline:none;transition:all .15s}
  .au input:focus{border-color:rgba(0,255,156,.6);box-shadow:0 0 0 3px rgba(0,255,156,.12)}
  .au-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .au-btn{width:100%;padding:10px 12px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;transition:all .15s}
  .au-btn.pri{border:0;color:#03130b;background:linear-gradient(135deg,var(--sb),var(--neo));box-shadow:0 0 18px rgba(0,255,156,.3)}
  .au-btn.pri:hover{box-shadow:0 0 26px rgba(0,255,156,.5)}
  .au-btn.ghost{background:rgba(34,211,238,.06);border:1px solid rgba(34,211,238,.4);color:#bff6ff}.au-btn.ghost:hover{background:rgba(34,211,238,.14)}
  .au-btn:disabled{opacity:.6;cursor:wait}
  .au-or{display:flex;align-items:center;gap:8px;color:var(--mut);font-size:11px}.au-or::before,.au-or::after{content:"";flex:1;height:1px;background:var(--line)}
  .au-msg{font-size:12px;min-height:16px;color:var(--mut)}.au-msg.err{color:#ffb3c8}.au-msg.ok{color:#c9ffe9}
  .au-note{font-size:11px;color:var(--mut);line-height:1.5}
  .au-who{display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.03)}
  .au-av{width:30px;height:30px;flex:none;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:13px;color:#03130b;background:linear-gradient(135deg,var(--sb),var(--cy));box-shadow:0 0 12px rgba(0,255,156,.35)}
  .userChip{position:relative;flex:none;display:flex;align-items:center;cursor:pointer;outline:none}
  .userChip .au-av{width:28px;height:28px;font-size:12px}
  .userChip .pop{left:auto;right:0;min-width:240px}
  .userChip:hover .pop,.userChip:focus-within .pop{display:block}
  .userChip .pop .au-btn{margin-top:8px;padding:7px 10px;font-size:12px}`;
  document.head.appendChild(css);

  // ---------- landing: formulario ----------
  let mode = "entrar";
  async function renderCard() {
    const el = document.getElementById("authCard"); if (!el) return;
    const { data } = await sb.auth.getSession(); const u = data.session && data.session.user;
    if (u) {
      applyUser(u);
      el.innerHTML = `<div class="au"><div class="au-who"><span class="au-av">${escH((window.USER_NAME || "?")[0].toUpperCase())}</span><div><b>${escH(window.USER_NAME)}</b><div class="au-note">${T("Equipo", "Team")}: ${escH(window.USER_TEAM || "demo")}${u.is_anonymous ? ` · ${T("invitado", "guest")}` : ""}</div></div></div>
        <button class="au-btn pri" data-a="open">${T("Abrir mi radar", "Open my radar")}</button><button class="au-btn ghost" data-a="out">${T("Cerrar sesión", "Sign out")}</button></div>`;
      return;
    }
    const up = mode === "crear";
    el.innerHTML = `<form class="au" novalidate>
      <div class="au-tabs"><span data-m="entrar" class="${up ? "" : "act"}">${T("Entrar", "Sign in")}</span><span data-m="crear" class="${up ? "act" : ""}">${T("Crear cuenta", "Create account")}</span></div>
      ${up ? `<div class="au-row"><div><label>${T("Tu nombre", "Your name")}</label><input name="name" autocomplete="name" maxlength="40" placeholder="${T("Ana", "Ana")}"></div>
        <div><label>${T("Equipo", "Team")}</label><input name="team" maxlength="24" placeholder="${T("ti-sucursal", "it-branch")}"></div></div>` : ""}
      <div><label>${T("Correo", "Email")}</label><input name="email" type="email" autocomplete="email" required placeholder="${T("tu@empresa.com", "you@company.com")}"></div>
      <div><label>${T("Contraseña", "Password")}</label><input name="password" type="password" autocomplete="${up ? "new-password" : "current-password"}" minlength="6" required placeholder="${T("mínimo 6 caracteres", "at least 6 characters")}"></div>
      <button class="au-btn pri" type="submit">${up ? T("Crear cuenta y entrar", "Create account and sign in") : T("Entrar", "Sign in")}</button>
      <div class="au-or">${T("o", "or")}</div>
      <button class="au-btn ghost" type="button" data-a="guest">${T("Explorar como invitado (equipo demo)", "Explore as a guest (demo team)")}</button>
      <div class="au-msg" id="auMsg"></div>
      <div class="au-note">${up ? T("Con tu cuenta, el radar guarda el equipo y la infraestructura que describas, y tu nombre aparece en lo que programes.", "With an account, the radar keeps your team and the infrastructure you describe, and your name shows on what you schedule.")
        : T("Como invitado ves el equipo de ejemplo; para guardar el inventario de tu equipo, crea una cuenta.", "As a guest you see the sample team; to keep your team's inventory, create an account.")}</div></form>`;
  }
  async function onSubmit(form) {
    const f = Object.fromEntries(new FormData(form)), msg = document.getElementById("auMsg"), btn = form.querySelector('button[type="submit"]');
    const say = (t, cls) => { msg.className = "au-msg " + (cls || ""); msg.textContent = t; };
    if (!f.email || !/.+@.+\..+/.test(f.email)) return say(T("Escribe un correo válido.", "Enter a valid email."), "err");
    if (!f.password || f.password.length < 6) return say(T("La contraseña necesita al menos 6 caracteres.", "The password needs at least 6 characters."), "err");
    btn.disabled = true; say(T("Un momento…", "One moment…"));
    try {
      if (mode === "crear") {
        const team = slug(f.team) || slug((f.name || f.email.split("@")[0]) + "-ti");
        const { data, error } = await sb.auth.signUp({ email: f.email, password: f.password, options: { data: { name: (f.name || "").trim() || f.email.split("@")[0], team }, emailRedirectTo: location.origin + appUrl() } });
        if (error) throw error;
        if (data.session) location.href = appUrl();
        else say(T("Listo. Te enviamos un correo para confirmar la cuenta; al confirmarlo entras directo a tu radar.", "Done. We sent you an email to confirm the account; once confirmed you go straight to your radar."), "ok");
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: f.email, password: f.password });
        if (error) throw error;
        location.href = appUrl();
      }
    } catch (e) {
      const m = String(e.message || e);
      say(/invalid login/i.test(m) ? T("Correo o contraseña incorrectos.", "Wrong email or password.") : /not confirmed/i.test(m) ? T("Falta confirmar el correo: revisa tu bandeja.", "Email not confirmed yet: check your inbox.") : /already registered/i.test(m) ? T("Ese correo ya tiene cuenta: usa «Entrar».", "That email already has an account: use “Sign in”.") : m, "err");
    } finally { btn.disabled = false; }
  }
  document.addEventListener("submit", (e) => { const f = e.target.closest("#authCard form"); if (!f) return; e.preventDefault(); onSubmit(f); });
  document.addEventListener("click", async (e) => {
    const m = e.target.closest("#authCard [data-m]"); if (m) { mode = m.dataset.m; return renderCard(); }
    const a = e.target.closest("[data-a]"); if (!a || !a.closest("#authCard,.userChip")) return;
    if (a.dataset.a === "guest") { a.disabled = true; enterAsGuest(); }
    else if (a.dataset.a === "open") location.href = appUrl();
    else if (a.dataset.a === "out") window.signOutRadar();
    else if (a.dataset.a === "account") location.href = landingUrl();
  });
  // en la landing, «ver demo» sin sesión entra como invitado
  document.addEventListener("click", (e) => {
    const l = e.target.closest('a[href$="app.html"],a[href^="app.html"]'); if (!l || isApp || window.AUTH_USER) return;
    e.preventDefault(); enterAsGuest();
  });

  // ---------- app: usuario en el header ----------
  function renderChip() {
    const host = document.getElementById("userChip"); if (!host) return;
    const u = window.AUTH_USER, name = window.USER_NAME || T("Invitado", "Guest");
    const team = (typeof TEAM !== "undefined" && TEAM) || window.USER_TEAM || "demo";
    host.innerHTML = `<span class="au-av" title="${escH(name)}">${escH(name[0].toUpperCase())}</span>
      <div class="pop"><div class="au-who" style="padding:8px"><span class="au-av">${escH(name[0].toUpperCase())}</span><div style="min-width:0"><b>${escH(name)}</b>
        <div class="au-note" style="overflow:hidden;text-overflow:ellipsis">${u && u.email ? escH(u.email) : T("Sesión de invitado", "Guest session")}</div></div></div>
        <div class="au-note" style="margin-top:8px">${T("Equipo", "Team")}: <b style="color:#c9ffe9">${escH(team)}</b>. ${T("Lo que agregues y programes se guarda para este equipo y lo ven todos sus integrantes.", "What you add and schedule is saved for this team and every member sees it.")}</div>
        ${window.IS_GUEST ? `<button class="au-btn pri" data-a="account">${T("Crear cuenta para guardar tu equipo", "Create an account to keep your team")}</button>` : ""}
        <button class="au-btn ghost" data-a="out">${window.AUTH_USER ? T("Cerrar sesión", "Sign out") : T("Salir", "Leave")}</button></div>`;
  }

  window.authReady = sb.auth.getSession().then(({ data }) => {
    const u = data.session && data.session.user;
    applyUser(u);
    if (isApp && !u && !guestParam) { window.AUTH_BLOCK = true; location.replace(landingUrl()); }
    return u;
  });
  sb.auth.onAuthStateChange((ev, session) => { if (ev === "SIGNED_OUT" && isApp && !guestParam) location.replace(landingUrl()); applyUser(session && session.user); });

  const start = () => { renderCard(); renderChip(); if (typeof langHooks !== "undefined") langHooks.push(() => { applyUser(window.AUTH_USER); renderCard(); renderChip(); }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.authReady.then(() => { renderCard(); renderChip(); });
})();
