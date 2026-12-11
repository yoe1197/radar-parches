// Landing de Radar de parches: red de nodos de vidrio que se reacomoda con el scroll,
// cifras en vivo del catálogo (Supabase) y detalles de la página (aparición, navegación activa).
// Todo va dentro de una función para no chocar con las variables globales de i18n.js o auth.js.
(() => {
  "use strict";
  const SUPABASE_URL = "https://izvbgppeceoafcgeuywx.supabase.co";
  const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml6dmJncHBlY2VvYWZjZ2V1eXd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NDc5MTcsImV4cCI6MjExMjUyMzkxN30.qTbqIiOa-O4oWr3K9U0WE7whF2cN-4Xu0I0LNiN3RSM"; // llave pública (anon)
  const L = (es, en) => (typeof tr === "function" ? tr(es, en) : es);
  const loc = () => (typeof LOC === "function" ? LOC() : "es-MX");
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const TAU = Math.PI * 2;

  // ---------- movimiento reducido ----------
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  let RM = mqReduce.matches;

  // ---------- paleta (la misma de app.html) ----------
  const HEX = ["#00ff9c", "#3ecf8e", "#22d3ee", "#ff2d6f", "#ffb547", "#7c8a89", "#b388ff", "#e8fff6"];
  const NEO = 0, SB = 1, CY = 2, RED = 3, AMB = 4, LOW = 5, PUR = 6, WHT = 7;
  const RGB = HEX.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const rgba = (c, a) => `rgba(${RGB[c][0]},${RGB[c][1]},${RGB[c][2]},${a})`;

  // números pseudoaleatorios con semilla: la red se ve igual en cada visita
  function rng(seed) {
    return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const R = rng(20261210);
  const gauss = () => { let u = 0; while (!u) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * R()); };
  const inSphere = () => { let x, y, z; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1); return [x, y, z]; };

  // ---------- sprites de vidrio (se pintan una vez por color) ----------
  const SPR = 64;
  const mk = () => { const c = document.createElement("canvas"); c.width = c.height = SPR; return c; };
  const GLOW = HEX.map((_, c) => {
    const s = mk(), g = s.getContext("2d"), h = SPR / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
    gr.addColorStop(0, rgba(c, 0.6)); gr.addColorStop(0.22, rgba(c, 0.22)); gr.addColorStop(0.5, rgba(c, 0.06)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(0, 0, SPR, SPR); return s;
  });
  const BODY = HEX.map((_, c) => {
    const s = mk(), g = s.getContext("2d"), h = SPR / 2, r = h - 2;
    const gr = g.createRadialGradient(h - r * 0.35, h - r * 0.4, r * 0.04, h, h, r);
    gr.addColorStop(0, "rgba(255,255,255,.78)"); gr.addColorStop(0.2, rgba(c, 0.46)); gr.addColorStop(0.62, rgba(c, 0.12)); gr.addColorStop(0.88, rgba(c, 0.3)); gr.addColorStop(1, rgba(c, 0.9));
    g.fillStyle = gr; g.beginPath(); g.arc(h, h, r, 0, TAU); g.fill();
    g.strokeStyle = rgba(c, 0.95); g.lineWidth = 1.6; g.beginPath(); g.arc(h, h, r - 0.8, 0, TAU); g.stroke();
    g.fillStyle = "rgba(255,255,255,.42)"; g.beginPath(); g.ellipse(h - r * 0.33, h - r * 0.46, r * 0.3, r * 0.13, -0.6, 0, TAU); g.fill();
    return s;
  });

  // ---------- nodos: los primeros NA son "activos" (poliedros de vidrio) ----------
  const N = 170, NA = 6;
  const nd = [];
  for (let i = 0; i < N; i++) {
    const asset = i < NA, epss = asset ? 0.5 : Math.pow(R(), 2.3), rec = R(), crit = R();
    const pri = clamp(0.55 * Math.sqrt(epss) + 0.25 * rec + 0.2 * crit + (R() - 0.5) * 0.15, 0, 1);
    const r = R();
    const st = asset ? WHT : r < 0.1 ? NEO : r < 0.2 ? CY : pri > 0.6 ? RED : pri > 0.42 ? AMB : LOW;
    nd.push({ asset, epss, rec, pri, st, cl: asset ? i : i % NA, sz: R(), ph: [R() * TAU, R() * TAU, R() * TAU], fq: [0.5 + R() * 0.6, 0.45 + R() * 0.6, 0.5 + R() * 0.6] });
  }

  function knn(pos, k, maxD, col, a, from = 0) {
    const out = [], seen = new Set();
    for (let i = from; i < N; i++) {
      const best = [];
      for (let j = from; j < N; j++) {
        if (j === i) continue;
        const dx = pos[i * 3] - pos[j * 3], dy = pos[i * 3 + 1] - pos[j * 3 + 1], dz = pos[i * 3 + 2] - pos[j * 3 + 2], d = dx * dx + dy * dy + dz * dz;
        if (d > maxD * maxD) continue;
        best.push([d, j]);
      }
      best.sort((p, q) => p[0] - q[0]);
      for (const [, j] of best.slice(0, k)) { const key = Math.min(i, j) * N + Math.max(i, j); if (!seen.has(key)) { seen.add(key); out.push([i, j, col, a]); } }
    }
    return out;
  }
  // parámetros de cada escena: deriva (amp, freq), giro, inclinación, ola, visibilidad, encuadre en pantalla y tamaño de activos
  function scene(p, fill) {
    const s = Object.assign({ pos: new Float32Array(N * 3), col: new Uint8Array(N), size: new Float32Array(N), links: [], amp: 0.02, freq: 1, spin: 0.04, pitch: 0.15, wave: 0, fix: 0, nodeA: 1, glow: 1, cx: 0.5, cy: 0.5, zoom: 1, asz: 1 }, p);
    fill(s); return s;
  }
  const put = (s, i, x, y, z) => { s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z; };

  // 0 · hero: constelación dispersa, verde y cian
  const S0 = scene({ amp: 0.035, spin: 0.045, pitch: 0.12, cx: 0.68, cy: 0.5, zoom: 0.82, asz: 0.75 }, (s) => {
    for (let i = 0; i < N; i++) {
      const [x, y, z] = inSphere(), a = nd[i].asset;
      put(s, i, x * (a ? 1.1 : 1.6), y * (a ? 0.6 : 1), z * (a ? 0.7 : 1.05));
      const r = R();
      s.col[i] = a ? WHT : r < 0.42 ? SB : r < 0.66 ? NEO : r < 0.88 ? CY : r < 0.96 ? LOW : RED;
      s.size[i] = 0.35 + nd[i].sz * 0.8;
    }
    s.links = knn(s.pos, 2, 0.5, CY, 0.32);
  });
  // 1 · el problema: nube densa y ruidosa, rosa y ámbar
  const S1 = scene({ amp: 0.055, freq: 2.6, spin: 0.08, pitch: 0.05, glow: 1.15, cx: 0.5, cy: 0.5, zoom: 0.9, asz: 0.5 }, (s) => {
    for (let i = 0; i < N; i++) {
      put(s, i, clamp(gauss() * 0.62, -1.5, 1.5), clamp(gauss() * 0.42, -1, 1), clamp(gauss() * 0.5, -1.2, 1.2));
      const r = R();
      s.col[i] = nd[i].asset ? WHT : r < 0.46 ? RED : r < 0.76 ? AMB : r < 0.9 ? LOW : r < 0.96 ? PUR : CY;
      s.size[i] = 0.3 + nd[i].sz * 0.95;
    }
    s.links = knn(s.pos, 3, 9, RED, 0.2);
    for (let k = 0; k < 50; k++) s.links.push([Math.floor(R() * N), Math.floor(R() * N), AMB, 0.12]);
  });
  // 2 · cómo funciona: grupos alrededor de los activos, que se unen en anillo
  const S2 = scene({ amp: 0.02, spin: 0.05, pitch: 0.58, cx: 0.5, cy: 0.55, zoom: 1.05, asz: 1.25 }, (s) => {
    const ap = [];
    for (let k = 0; k < NA; k++) { const a = (k / NA) * TAU + 0.3; ap.push([1.15 * Math.cos(a), 0.22 * Math.sin(2 * a), 0.75 * Math.sin(a)]); put(s, k, ...ap[k]); s.col[k] = WHT; s.size[k] = 1; }
    for (let i = NA; i < N; i++) {
      let dx = gauss(), dy = gauss(), dz = gauss(); const m = Math.hypot(dx, dy, dz) || 1, r = 0.14 + R() * 0.24, c = ap[nd[i].cl];
      dx /= m; dy /= m; dz /= m;
      put(s, i, c[0] + dx * r, c[1] + dy * r * 0.8, c[2] + dz * r);
      s.col[i] = nd[i].st; s.size[i] = 0.3 + nd[i].epss * 1.1;
      s.links.push([i, nd[i].cl, CY, 0.26]);
    }
    for (let k = 0; k < NA; k++) s.links.push([k, (k + 1) % NA, NEO, 0.55]);
  });
  // 3 · qué ves: dispersión sobre ejes (EPSS, prioridad, recencia)
  const AX = { x0: -1.1, x1: 1.3, y0: -0.8, y1: 0.95, z0: -0.9, z1: 1.05 };
  const S3 = scene({ amp: 0.008, spin: 0, pitch: 0.26, fix: 1, cx: 0.72, cy: 0.52, zoom: 0.6, asz: 0.55 }, (s) => {
    for (let i = 0; i < N; i++) {
      const n = nd[i];
      if (n.asset) { put(s, i, AX.x0 + ((i + 0.5) / NA) * 2.3, AX.y0, AX.z0 - 0.2); s.col[i] = WHT; s.size[i] = 1; continue; }
      put(s, i, AX.x0 + n.epss * 2.3, AX.y0 + n.pri * 1.65, AX.z0 + n.rec * 1.85);
      s.col[i] = n.st === NEO || n.st === CY ? n.st : n.pri > 0.6 ? RED : n.pri > 0.42 ? AMB : LOW;
      s.size[i] = 0.35 + n.epss * 1.2;
    }
  });
  // 4 · datos: el catálogo público como esfera; tu inventario, un anillo en el centro
  const S4 = scene({ amp: 0.012, spin: 0.07, pitch: 0.2, cx: 0.5, cy: 0.52, zoom: 0.62, asz: 0.7 }, (s) => {
    const M = N - NA, gold = Math.PI * (3 - Math.sqrt(5));
    for (let k = 0; k < NA; k++) { const a = (k / NA) * TAU; put(s, k, 0.26 * Math.cos(a), 0, 0.26 * Math.sin(a)); s.col[k] = WHT; s.size[k] = 1; }
    for (let i = NA; i < N; i++) {
      const j = ((i - NA) * 61) % M; // paso coprimo: cualquier subconjunto de los primeros nodos queda repartido en la esfera
      const y = 1 - (2 * (j + 0.5)) / M, r = Math.sqrt(1 - y * y), th = j * gold;
      put(s, i, 0.95 * r * Math.cos(th), 0.95 * y, 0.95 * r * Math.sin(th));
      const q = R();
      s.col[i] = q < 0.05 ? RED : q < 0.11 ? AMB : y > 0.2 ? CY : y < -0.2 ? SB : NEO;
      s.size[i] = 0.3 + nd[i].sz * 0.55;
    }
    s.links = knn(s.pos, 2, 0.42, CY, 0.16, NA);
    for (let k = 0; k < NA; k++) { s.links.push([k, (k + 1) % NA, NEO, 0.4]); for (let m = 0; m < 2; m++) s.links.push([k, NA + Math.floor(R() * M), NEO, 0.22]); }
  });
  // 5 · entrar: plano tranquilo con una ola lenta
  const S5 = scene({ amp: 0.006, spin: 0.012, pitch: 0.42, wave: 0.055, nodeA: 0.7, glow: 0.7, cx: 0.5, cy: 0.64, zoom: 1, asz: 0.55 }, (s) => {
    const cols = 17, rows = Math.ceil(N / cols), cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = -1.9 + (c / (cols - 1)) * 3.8, z = -1.1 + (r / (rows - 1)) * 2.2; cells.push({ r, c, x, z, d: Math.abs(x) * 0.6 + Math.abs(z) }); }
    cells.sort((p, q) => p.d - q.d); // los primeros nodos ocupan el centro: en pantallas chicas se dibujan menos
    const at = new Map();
    for (let i = 0; i < N; i++) {
      const cell = cells[i]; at.set(cell.r * cols + cell.c, i);
      put(s, i, cell.x + (R() - 0.5) * 0.05, nd[i].asset ? -0.4 : -0.55, cell.z + (R() - 0.5) * 0.05);
      const q = R(); s.col[i] = nd[i].asset ? WHT : q < 0.55 ? LOW : q < 0.85 ? SB : CY; s.size[i] = 0.3 + nd[i].sz * 0.4;
    }
    for (const [key, i] of at) { const r = Math.floor(key / cols), c = key % cols; const rt = at.get(key + 1), dn = at.get(key + cols); if (c < cols - 1 && rt != null) s.links.push([i, rt, SB, 0.1]); if (r < rows - 1 && dn != null) s.links.push([i, dn, SB, 0.1]); }
  });
  const SC = [S0, S1, S2, S3, S4, S5];
  const FIXYAW = -0.6;

  // ---------- lienzo ----------
  const cv = document.getElementById("bg");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1, nDraw = N;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), pk = new Float32Array(N), pd = new Float32Array(N), pr = new Float32Array(N);
  const wx = new Float32Array(N), wy = new Float32Array(N), wz = new Float32Array(N);
  const order = Array.from({ length: N }, (_, i) => i);
  const buckets = Array.from({ length: HEX.length * 13 }, () => []);

  function resize() {
    W = innerWidth; H = innerHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    nDraw = W < 600 ? 105 : W < 1040 ? 140 : N;
    measure(); request();
  }

  // ---------- scroll -> progreso entre escenas ----------
  const secs = [...document.querySelectorAll("[data-scene]")];
  let anchors = [];
  function measure() {
    const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    anchors = secs.map((s, i) => (i === 0 ? 0 : clamp(s.offsetTop + s.offsetHeight / 2 - innerHeight / 2, 0, max)));
    for (let i = 1; i < anchors.length; i++) if (anchors[i] <= anchors[i - 1]) anchors[i] = anchors[i - 1] + 1;
  }
  function targetP() {
    const y = window.scrollY, n = anchors.length;
    if (!n || y <= anchors[0]) return 0;
    if (y >= anchors[n - 1]) return n - 1;
    let i = 0; while (i < n - 2 && y >= anchors[i + 1]) i++;
    return i + smooth(0.12, 0.88, (y - anchors[i]) / (anchors[i + 1] - anchors[i]));
  }

  // ---------- estado de animación ----------
  let T = 0, last = 0, Ps = 0, theta = 0.35, mx = 0, my = 0, mxs = 0, mys = 0, intro = RM ? 1 : 0, raf = 0, slow = 0, lastNav = -1;
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { mx = (e.clientX / W) * 2 - 1; my = (e.clientY / H) * 2 - 1; } }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { mx = 0; my = 0; });

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
    const P = targetP();
    if (RM) { Ps = P; mxs = mys = 0; intro = 1; }
    else {
      T += dt;
      Ps += (P - Ps) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(P - Ps) < 1e-4) Ps = P;
      const f = 1 - Math.exp(-dt * 3); mxs += (mx - mxs) * f; mys += (my - mys) * f;
      intro = Math.min(1, intro + dt / 1.6);
      // calidad adaptativa: si el equipo no da 60 fps, dibuja menos nodos
      slow = slow * 0.97 + (dt > 0.026 ? 1 : 0) * 0.03;
      if (slow > 0.6 && nDraw > 80) { nDraw = Math.round(nDraw * 0.85); slow = 0; }
    }
    draw(dt);
    navActive();
    if (!RM && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function request() { if (!raf) raf = requestAnimationFrame(frame); }

  function draw(dt) {
    const n = Math.min(nDraw, N);
    const a = Math.min(SC.length - 1, Math.floor(Ps)), b = Math.min(SC.length - 1, a + 1), t = Ps - a, u = 1 - t;
    const A = SC[a], B = SC[b];
    const mix = (k) => A[k] * u + B[k] * t;
    const narrow = W < 860, phone = W < 600;
    const amp = RM ? 0 : mix("amp"), freq = mix("freq"), wave = mix("wave"), asz = mix("asz"), glow = mix("glow");
    const nodeA = mix("nodeA") * (narrow ? 0.72 : 1);
    if (!RM) theta = (theta + dt * mix("spin")) % TAU;
    const yaw = theta + wrap(FIXYAW - theta) * mix("fix") + mxs * 0.28, pitch = mix("pitch") + mys * 0.12;
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const S = Math.min(W * 0.42, H * 0.6) * mix("zoom") * (phone ? 1.3 : narrow ? 1.12 : 1);
    const OX = (narrow ? 0.5 : mix("cx")) * W + mxs * 14, OY = mix("cy") * H + mys * 10;
    const D = 3.4, ie = 1 - Math.pow(1 - intro, 3), si = 0.2 + 0.8 * ie, sSc = clamp(S / 480, 0.6, 1.2);
    const proj = (x, y, z, o) => {
      const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, k = D / (D - z2);
      o[0] = OX + x1 * k * S; o[1] = OY - y2 * k * S; o[2] = z2; o[3] = k; return o;
    };
    const tmp = [0, 0, 0, 0];

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // posiciones: mezcla entre escenas + deriva + ola, y proyección
    for (let i = 0; i < n; i++) {
      const i3 = i * 3, q = nd[i];
      let x = A.pos[i3] * u + B.pos[i3] * t, y = A.pos[i3 + 1] * u + B.pos[i3 + 1] * t, z = A.pos[i3 + 2] * u + B.pos[i3 + 2] * t;
      if (amp) { x += amp * Math.sin(T * q.fq[0] * freq + q.ph[0]); y += amp * Math.sin(T * q.fq[1] * freq + q.ph[1]); z += amp * Math.sin(T * q.fq[2] * freq + q.ph[2]); }
      if (wave) y += wave * Math.sin(x * 2.2 + T * 0.7) * Math.cos(z * 1.9 + T * 0.5);
      x *= si; y *= si; z *= si; wx[i] = x; wy[i] = y; wz[i] = z;
      proj(x, y, z, tmp);
      px[i] = tmp[0]; py[i] = tmp[1]; pz[i] = tmp[2]; pk[i] = tmp[3]; pd[i] = clamp((tmp[2] + 1.3) / 2.6, 0, 1);
      const sz = A.size[i] * u + B.size[i] * t;
      pr[i] = q.asset ? (10 + 4 * sz) * tmp[3] * sSc * asz : (2 + sz * 5.2) * tmp[3] * sSc;
    }

    // ejes de la escena "qué ves"
    const wAx = (a === 3 ? u : 0) + (b === 3 && b !== a ? t : 0);
    if (wAx > 0.01) drawAxes(wAx, n, si, proj, tmp);

    // enlaces: se agrupan por color y opacidad para trazarlos en pocas pasadas
    for (const bk of buckets) bk.length = 0;
    const addLinks = (links, w) => {
      if (w < 0.01) return;
      for (const [i, j, c, al] of links) {
        if (i >= n || j >= n) continue;
        const lv = Math.round(al * w * nodeA * ie * (0.35 + 0.65 * Math.min(pd[i], pd[j])) * 12);
        if (lv < 1) continue;
        buckets[c * 13 + Math.min(12, lv)].push(px[i], py[i], px[j], py[j]);
      }
    };
    if (a === b) addLinks(A.links, 1); else { addLinks(A.links, u); addLinks(B.links, t); }
    ctx.globalCompositeOperation = "lighter";
    ctx.lineWidth = 1;
    for (let c = 0; c < HEX.length; c++) for (let lv = 1; lv <= 12; lv++) {
      const bk = buckets[c * 13 + lv]; if (!bk.length) continue;
      ctx.globalAlpha = lv / 12; ctx.strokeStyle = HEX[c]; ctx.beginPath();
      for (let m = 0; m < bk.length; m += 4) { ctx.moveTo(bk[m], bk[m + 1]); ctx.lineTo(bk[m + 2], bk[m + 3]); }
      ctx.stroke();
    }

    // halo de neón (aditivo)
    const vis = (i, m) => px[i] > -m && px[i] < W + m && py[i] > -m && py[i] < H + m;
    for (let i = 0; i < n; i++) {
      const r = pr[i]; if (!vis(i, r * 4)) continue;
      const al = nodeA * ie * (0.3 + 0.7 * pd[i]) * glow;
      if (nd[i].asset) { const g = r * 3.4; ctx.globalAlpha = al * 0.8; ctx.drawImage(GLOW[CY], px[i] - g, py[i] - g, g * 2, g * 2); continue; }
      const g = r * 4.2, ca = A.col[i], cb = B.col[i];
      if (ca === cb || a === b) { ctx.globalAlpha = al; ctx.drawImage(GLOW[ca], px[i] - g, py[i] - g, g * 2, g * 2); }
      else {
        if (u > 0.01) { ctx.globalAlpha = al * u; ctx.drawImage(GLOW[ca], px[i] - g, py[i] - g, g * 2, g * 2); }
        if (t > 0.01) { ctx.globalAlpha = al * t; ctx.drawImage(GLOW[cb], px[i] - g, py[i] - g, g * 2, g * 2); }
      }
    }

    // cuerpos de vidrio, de atrás hacia adelante
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < N; i++) order[i] = i;
    const ord = order.slice(0, n).sort((p, q) => pz[p] - pz[q]);
    for (const i of ord) {
      const r = pr[i]; if (!vis(i, r * 2)) continue;
      const al = nodeA * ie * (0.35 + 0.65 * pd[i]);
      if (nd[i].asset) { drawPoly(px[i], py[i], r, al, i); continue; }
      const ca = A.col[i], cb = B.col[i];
      if (ca === cb || a === b) { ctx.globalAlpha = al; ctx.drawImage(BODY[ca], px[i] - r, py[i] - r, r * 2, r * 2); }
      else {
        if (u > 0.01) { ctx.globalAlpha = al * u; ctx.drawImage(BODY[ca], px[i] - r, py[i] - r, r * 2, r * 2); }
        if (t > 0.01) { ctx.globalAlpha = al * t; ctx.drawImage(BODY[cb], px[i] - r, py[i] - r, r * 2, r * 2); }
      }
    }
    ctx.globalAlpha = 1;
  }

  // activo: octaedro de vidrio con aristas cian (como en la app)
  const OV = [[0, 1.3, 0], [0, -1.3, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
  const OF = [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]];
  const OE = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]];
  const LGT = [-0.4, 0.6, 0.7];
  const ov = OV.map(() => [0, 0, 0]);
  function drawPoly(x, y, R0, al, i) {
    const ang = (RM ? 0.6 : T * 0.45) + i * 1.1, ca = Math.cos(ang), sa = Math.sin(ang), tl = 0.38, ct = Math.cos(tl), st = Math.sin(tl);
    for (let v = 0; v < 6; v++) {
      const [x0, y0, z0] = OV[v], vx = x0 * ca + z0 * sa, vz = -x0 * sa + z0 * ca;
      ov[v][0] = vx; ov[v][1] = y0 * ct - vz * st; ov[v][2] = y0 * st + vz * ct;
    }
    const sx = (v) => x + ov[v][0] * R0, sy = (v) => y - ov[v][1] * R0;
    // caras: las de atrás casi transparentes, las de frente con brillo según la luz
    for (const pass of [0, 1]) for (const [p, q, r] of OF) {
      const A = ov[p], B = ov[q], C = ov[r];
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const cx = A[0] + B[0] + C[0], cy = A[1] + B[1] + C[1], cz = A[2] + B[2] + C[2];
      if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const front = nz > 0; if (front !== (pass === 1)) continue;
      const m = Math.hypot(nx, ny, nz) || 1, sh = clamp((nx * LGT[0] + ny * LGT[1] + nz * LGT[2]) / m, 0, 1);
      ctx.globalAlpha = al;
      ctx.fillStyle = front ? `rgba(215,255,244,${0.05 + 0.16 * sh})` : "rgba(34,211,238,.05)";
      ctx.beginPath(); ctx.moveTo(sx(p), sy(p)); ctx.lineTo(sx(q), sy(q)); ctx.lineTo(sx(r), sy(r)); ctx.closePath(); ctx.fill();
    }
    for (const pass of [0, 1]) {
      ctx.beginPath();
      for (const [p, q] of OE) { const back = ov[p][2] + ov[q][2] < 0; if (back !== (pass === 0)) continue; ctx.moveTo(sx(p), sy(p)); ctx.lineTo(sx(q), sy(q)); }
      ctx.globalAlpha = al * (pass ? 0.95 : 0.3); ctx.strokeStyle = HEX[CY]; ctx.lineWidth = pass ? 1.3 : 1; ctx.stroke();
    }
    ctx.globalAlpha = al; ctx.fillStyle = HEX[NEO];
    for (let v = 0; v < 6; v++) if (ov[v][2] > -0.2) { ctx.beginPath(); ctx.arc(sx(v), sy(v), 1.3, 0, TAU); ctx.fill(); }
  }

  function drawAxes(w, n, si, proj, o) {
    const P = (x, y, z) => { proj(x * si, y * si, z * si, o); return [o[0], o[1]]; };
    ctx.globalCompositeOperation = "source-over";
    // piso con retícula tenue
    ctx.globalAlpha = 0.07 * w; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.beginPath();
    for (let j = 0; j <= 5; j++) {
      const z = AX.z0 + (j / 5) * (AX.z1 - AX.z0), x = AX.x0 + (j / 5) * (AX.x1 - AX.x0);
      let p = P(AX.x0, AX.y0, z), q = P(AX.x1, AX.y0, z); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      p = P(x, AX.y0, AX.z0); q = P(x, AX.y0, AX.z1); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
    // líneas de caída al piso: ayudan a leer la profundidad
    ctx.globalAlpha = 0.1 * w; ctx.beginPath();
    for (let i = 0; i < n; i++) { if (nd[i].asset) continue; const q = P(wx[i] / si, AX.y0, wz[i] / si); ctx.moveTo(px[i], py[i]); ctx.lineTo(q[0], q[1]); }
    ctx.stroke();
    // ejes
    const o0 = P(AX.x0, AX.y0, AX.z0), ex = P(AX.x1, AX.y0, AX.z0), ey = P(AX.x0, AX.y1, AX.z0), ez = P(AX.x0, AX.y0, AX.z1);
    ctx.globalCompositeOperation = "lighter"; ctx.lineWidth = 1.4; ctx.strokeStyle = HEX[CY]; ctx.globalAlpha = 0.75 * w;
    ctx.beginPath(); for (const e of [ex, ey, ez]) { ctx.moveTo(o0[0], o0[1]); ctx.lineTo(e[0], e[1]); } ctx.stroke();
    ctx.fillStyle = HEX[NEO]; for (const e of [ex, ey, ez]) { ctx.beginPath(); ctx.arc(e[0], e[1], 2.4, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 0.85 * w; ctx.fillStyle = "#d6dbda";
    ctx.font = "500 11px Inter, system-ui, -apple-system, Segoe UI, sans-serif"; ctx.textBaseline = "middle";
    const lab = (p, s, dx, dy, al) => { ctx.textAlign = al; ctx.fillText(s, p[0] + dx, p[1] + dy); };
    lab(ex, L("EPSS · probabilidad", "EPSS · probability"), 8, 12, "left");
    lab(ey, L("Prioridad", "Priority"), 0, -14, "center");
    lab(ez, L("Recencia", "Recency"), -8, 12, "right");
  }

  // pestaña oculta: no se anima; al volver, retoma
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = 0; request(); } });
  addEventListener("scroll", () => { if (RM) request(); }, { passive: true });
  mqReduce.addEventListener?.("change", (e) => { RM = e.matches; last = 0; request(); });
  let rT = 0;
  addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(resize, 80); });
  if ("ResizeObserver" in window) new ResizeObserver(() => { measure(); request(); }).observe(document.querySelector("main"));
  resize();
  Ps = targetP(); // si la página carga a media altura, empieza en esa escena

  // ---------- navegación activa ----------
  const navLinks = [...document.querySelectorAll(".nav a")];
  function navActive() {
    const k = Math.round(Ps); if (k === lastNav) return; lastNav = k;
    const id = secs[k] && secs[k].id;
    for (const a of navLinks) a.classList.toggle("act", a.getAttribute("href") === "#" + id);
  }

  // ---------- aparición al hacer scroll ----------
  const rv = [...document.querySelectorAll(".rv")], funnel = document.getElementById("funnel");
  if ("IntersectionObserver" in window && !RM) {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); if (e.target === funnel) funnel.classList.add("seen"); io.unobserve(e.target); } }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    rv.forEach((el) => io.observe(el));
  } else { rv.forEach((el) => el.classList.add("in")); funnel.classList.add("seen"); }

  // ---------- cifras en vivo ----------
  const live = { total: null, recent: null, ransom: null, epss: null, synced: null, ok: false };
  const fmt = (v) => (v == null ? "—" : Number(v).toLocaleString(loc()));
  let lsb = null;
  function client() {
    if (window.sbClient) return window.sbClient; // lo crea auth.js cuando existe
    if (!window.supabase || !window.supabase.createClient) return null;
    // cliente propio solo para leer cifras: no guarda sesión ni lee tokens de la URL (eso es de auth.js)
    return (lsb = lsb || window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "radar-landing-stats" } }));
  }
  function countUp(el, v) {
    if (v == null) { el.textContent = "—"; return; }
    if (RM) { el.textContent = fmt(v); return; }
    const t0 = performance.now(), dur = 1100;
    const step = (now) => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(v * e)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function renderLive(animate) {
    const set = (id, v) => { const el = document.getElementById(id); if (!el) return; el.closest(".stat")?.classList.remove("loading"); animate ? countUp(el, v) : (el.textContent = fmt(v)); };
    set("stTotal", live.total); set("stNew", live.recent); set("stRansom", live.ransom); set("stEpss", live.epss);
    if (live.total != null) document.querySelectorAll(".kevN").forEach((el) => (el.textContent = fmt(live.total)));
    document.querySelectorAll(".epssN").forEach((el) => (el.textContent = live.epss == null ? "~900" : fmt(live.epss)));
    const hl = document.getElementById("heroLiveTxt");
    if (hl && live.total != null) hl.innerHTML = L(`<b>${fmt(live.total)}</b> vulnerabilidades con explotación confirmada hoy · en vivo`, `<b>${fmt(live.total)}</b> vulnerabilities with confirmed exploitation today · live`);
    const sy = document.getElementById("synced");
    if (sy && live.synced) {
      const d = new Date(live.synced);
      document.getElementById("syncedTxt").textContent = L("Última sincronización con CISA y FIRST: ", "Last sync with CISA and FIRST: ") + d.toLocaleString(loc(), { dateStyle: "medium", timeStyle: "short" });
      sy.hidden = false;
    }
  }
  async function loadLive() {
    const c = client();
    if (!c) { renderLive(false); return; }
    const d30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const head = () => c.from("vulns").select("cve_id", { count: "exact", head: true });
    const rs = await Promise.allSettled([
      head(), head().gte("date_added", d30), head().eq("ransomware", "Known"), head().gte("epss", 0.5),
      c.from("sync_runs").select("ran_at").order("ran_at", { ascending: false }).limit(1),
    ]);
    const cnt = (r) => (r.status === "fulfilled" && !r.value.error && r.value.count != null ? r.value.count : null);
    live.total = cnt(rs[0]); live.recent = cnt(rs[1]); live.ransom = cnt(rs[2]); live.epss = cnt(rs[3]);
    live.synced = rs[4].status === "fulfilled" && !rs[4].value.error ? rs[4].value.data?.[0]?.ran_at || null : null;
    live.ok = live.total != null;
    renderLive(true);
  }
  // DOMContentLoaded llega después de todos los scripts diferidos: si auth.js crea window.sbClient, ya existe
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadLive); else loadLive();

  // al cambiar de idioma: i18n.js repone el texto fijo; aquí se vuelven a poner las cifras y se remide la página
  if (typeof langHooks !== "undefined") langHooks.push(() => { renderLive(false); measure(); request(); });
})();
