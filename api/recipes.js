// Recipes API for Jikmis Cafe.
// GET  /api/recipes            -> public view: serving, prep and ingredient names only
// GET  /api/recipes?full=1     -> staff view: everything (needs x-admin-password)
// PUT  /api/recipes?id=<slug>  -> save one recipe (needs x-admin-password)
// Storage: Upstash Redis over its REST API (add it from the Vercel Marketplace).
import { timingSafeEqual } from "node:crypto";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PASSWORD = process.env.ADMIN_PASSWORD || "";
const KEY = "jikmis:recipes";

async function redis(...cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || `Redis HTTP ${r.status}`);
  return j.result;
}

function isStaff(req) {
  const given = String(req.headers["x-admin-password"] || "");
  if (!PASSWORD || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(PASSWORD);
  return a.length === b.length && timingSafeEqual(a, b);
}

const str = (v, max = 200) => String(v ?? "").trim().slice(0, max);

function clean(body) {
  const ingredients = (Array.isArray(body.ingredients) ? body.ingredients : [])
    .slice(0, 40)
    .map((x) => ({ name: str(x?.name, 80), amount: str(x?.amount, 20), unit: str(x?.unit, 20) }))
    .filter((x) => x.name);
  const steps = (Array.isArray(body.steps) ? body.steps : []).slice(0, 40).map((x) => str(x, 400)).filter(Boolean);
  return {
    serving: str(body.serving, 60),
    prep: str(body.prep, 60),
    ingredients,
    steps,
    notes: str(body.notes, 1000),
    by: str(body.by, 60),
    updated: new Date().toISOString(),
  };
}

const publicView = (r) => ({
  serving: r.serving || "",
  prep: r.prep || "",
  ingredients: (r.ingredients || []).map((x) => ({ name: x.name })),
});

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOKEN) return res.status(503).json({ error: "Recipe storage is not set up yet" });

  try {
    if (req.method === "GET") {
      const full = req.query.full === "1";
      if (full && !isStaff(req)) return res.status(401).json({ error: "Wrong password" });
      const flat = (await redis("HGETALL", KEY)) || [];
      const recipes = {};
      for (let i = 0; i < flat.length; i += 2) {
        try {
          const r = JSON.parse(flat[i + 1]);
          recipes[flat[i]] = full ? r : publicView(r);
        } catch {}
      }
      return res.status(200).json({ recipes });
    }

    if (req.method === "PUT") {
      if (!isStaff(req)) return res.status(401).json({ error: "Wrong password" });
      const id = str(req.query.id, 80);
      if (!/^[a-z0-9-]+$/.test(id)) return res.status(400).json({ error: "Bad recipe id" });
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const recipe = clean(body);
      await redis("HSET", KEY, id, JSON.stringify(recipe));
      return res.status(200).json({ ok: true, recipe });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: "Server error" });
  }
}
