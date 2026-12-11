// sync-kev: baja el catálogo KEV de CISA y la probabilidad EPSS de FIRST, y los guarda en public.vulns.
// Fuentes públicas sin llave. No escanea ni toca ningún sistema.
import { createClient } from "npm:@supabase/supabase-js@2";

const KEV_URLS = [
  "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json",
  "https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json",
];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function fetchKev() {
  for (const url of KEV_URLS) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "radar-parches/1.0" } });
      if (r.ok) return await r.json();
    } catch (_) { /* siguiente espejo */ }
  }
  throw new Error("No se pudo bajar KEV");
}

async function fetchEpss(cves: string[]) {
  const out = new Map<string, { epss: number; percentile: number }>();
  const chunks: string[][] = [];
  for (let i = 0; i < cves.length; i += 90) chunks.push(cves.slice(i, i + 90));
  let idx = 0;
  async function worker() {
    while (idx < chunks.length) {
      const c = chunks[idx++];
      try {
        const r = await fetch(`https://api.first.org/data/v1/epss?cve=${c.join(",")}&limit=100`);
        if (!r.ok) continue;
        const j = await r.json();
        for (const d of j.data ?? []) out.set(d.cve, { epss: +d.epss, percentile: +d.percentile });
      } catch (_) { /* se reintenta en la siguiente corrida */ }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const kev = await fetchKev();
    const items = kev.vulnerabilities ?? [];

    const { data: known } = await sb.from("vulns").select("cve_id").limit(5000);
    const knownSet = new Set((known ?? []).map((k: { cve_id: string }) => k.cve_id));

    const epss = await fetchEpss(items.map((v: { cveID: string }) => v.cveID));
    const rows = items.map((v: Record<string, unknown>) => {
      const e = epss.get(v.cveID as string);
      return {
        cve_id: v.cveID,
        vendor: v.vendorProject,
        product: v.product,
        name: v.vulnerabilityName,
        description: v.shortDescription,
        required_action: v.requiredAction,
        date_added: v.dateAdded,
        due_date: v.dueDate,
        ransomware: v.knownRansomwareCampaignUse,
        cwes: v.cwes ?? [],
        epss: e?.epss ?? null,
        percentile: e?.percentile ?? null,
        updated_at: new Date().toISOString(),
      };
    });

    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from("vulns").upsert(rows.slice(i, i + 500));
      if (error) throw error;
    }
    const nuevos = rows.filter((r: { cve_id: string }) => !knownSet.has(r.cve_id)).map((r: { cve_id: string }) => r.cve_id);
    const newest = [...rows].sort((a, b) => String(b.date_added).localeCompare(String(a.date_added))).slice(0, 5).map((r) => r.cve_id);
    await sb.from("sync_runs").insert({ kev_total: rows.length, new_cves: knownSet.size ? nuevos.length : 0, epss_rows: epss.size, newest });

    return new Response(JSON.stringify({ kev_total: rows.length, nuevos: nuevos.length, epss: epss.size, catalogo: kev.catalogVersion }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
