// Shows which settings the site can see. Never shows their values.
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const has = (k) => Boolean((process.env[k] || "").trim());
  const pw = (process.env.ADMIN_PASSWORD || "").trim();
  res.status(200).json({
    ADMIN_PASSWORD: pw ? `set (${pw.length} characters)` : "MISSING",
    SUPABASE_URL: has("SUPABASE_URL") ? "set" : "MISSING",
    SUPABASE_SECRET_KEY: has("SUPABASE_SECRET_KEY") || has("SUPABASE_SERVICE_ROLE_KEY") ? "set" : "MISSING",
    environment: process.env.VERCEL_ENV || "unknown",
    deployed_commit: (process.env.VERCEL_GIT_COMMIT_SHA || "unknown").slice(0, 7),
  });
}
