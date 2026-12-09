// Shows which settings the site can see and whether Supabase answers. Never shows secret values.
const fixUrl = (u) => {
  u = (u || "").trim().replace(/\/+$/, "");
  const m = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/); // dashboard link pasted by mistake
  if (m) return `https://${m[1]}.supabase.co`;
  if (/^[a-z0-9]{15,}$/.test(u)) return `https://${u}.supabase.co`; // bare project id
  return u;
};
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const has = (k) => Boolean((process.env[k] || "").trim());
  const pw = (process.env.ADMIN_PASSWORD || "").trim();
  const url = fixUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const keyKind = !key ? "MISSING" : key.startsWith("sb_secret_") ? "secret key" : key.startsWith("sb_publishable_") ? "WRONG: publishable key (use the secret key)" : key.startsWith("eyJ") ? "JWT key (service_role or anon)" : "unknown format";
  let supabase = "not checked";
  if (url && key) {
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) supabase = `URL looks wrong: should be like https://abcd.supabase.co (got ${url.slice(0, 60)})`;
    else {
      try {
        const headers = { apikey: key };
        if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
        const r = await fetch(`${url}/rest/v1/recipes?select=id&limit=1`, { headers });
        const body = (await r.text()).slice(0, 160);
        supabase = r.ok ? "ok: recipes table reachable" : `HTTP ${r.status}: ${body}`;
      } catch (e) {
        supabase = `could not connect: ${String(e.message || e).slice(0, 120)}`;
      }
    }
  }
  res.status(200).json({
    ADMIN_PASSWORD: pw ? `set (${pw.length} characters)` : "MISSING",
    SUPABASE_URL: url ? "set" : "MISSING",
    SUPABASE_SECRET_KEY: keyKind,
    supabase,
    environment: process.env.VERCEL_ENV || "unknown",
    deployed_commit: (process.env.VERCEL_GIT_COMMIT_SHA || "unknown").slice(0, 7),
  });
}
