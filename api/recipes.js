// Recipes API for Jikmis Cafe.
// GET  /api/recipes            -> public view: serving, prep and ingredient names only
// GET  /api/recipes?full=1     -> staff view: everything (needs x-admin-password)
// PUT  /api/recipes?id=<slug>  -> save one recipe (needs x-admin-password)
// Storage: a Supabase table "recipes" (see supabase/schema.sql), reached with the server-only secret key.
import { timingSafeEqual } from "node:crypto";

const fixUrl = (u) => {
  u = (u || "").trim().replace(/\/+$/, "");
  const m = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/); // dashboard link pasted by mistake
  if (m) return `https://${m[1]}.supabase.co`;
  if (/^[a-z0-9]{15,}$/.test(u)) return `https://${u}.supabase.co`; // bare project id
  return u;
};
const SB_URL = fixUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
const SB_KEY = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const PASSWORD = (process.env.ADMIN_PASSWORD || "").trim();

async function sb(path, opt = {}) {
  const headers = { apikey: SB_KEY, "Content-Type": "application/json", ...(opt.headers || {}) };
  if (SB_KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${SB_KEY}`; // older JWT-style keys
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { ...opt, headers });
  if (!r.ok) throw new Error(`Supabase HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 || r.status === 201 ? null : r.json();
}

function isStaff(req) {
  const given = String(req.headers["x-admin-password"] || "").trim();
  if (!PASSWORD || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(PASSWORD);
  return a.length === b.length && timingSafeEqual(a, b);
}

const str = (v, max = 200) => String(v ?? "").trim().slice(0, max);
const CATS_ID = "_categories"; // one row holding the category list and its order
const cleanCats = (b) => ({
  cats: [...new Set((Array.isArray(b.cats) ? b.cats : []).map((c) => str(c, 40)).filter(Boolean))].slice(0, 60),
  updated: new Date().toISOString(),
});

function cleanDish(d) {
  if (!d || typeof d !== "object") return undefined;
  const out = {};
  if (d.name !== undefined) out.name = str(d.name, 60);
  if (d.cat !== undefined) out.cat = str(d.cat, 40);
  if (d.price !== undefined) out.price = Math.max(0, Math.min(100000, Math.round(Number(d.price) || 0)));
  if (d.custom) out.custom = true;
  if (d.hidden) out.hidden = true;
  if (d.created) out.created = str(d.created, 40);
  if (d.look && typeof d.look === "object") {
    const l = d.look;
    out.look = {
      g: ["tall", "jar", "mug", "cup"].includes(l.g) ? l.g : "tall",
      color: /^#[0-9a-f]{6}$/i.test(l.color || "") ? l.color : "#c49a6c",
      top: ["foam", "whip", "cloud"].includes(l.top) ? l.top : "",
      ice: !!l.ice,
      straw: !!l.straw,
    };
  }
  return out;
}

function clean(body) {
  const ingredients = (Array.isArray(body.ingredients) ? body.ingredients : [])
    .slice(0, 40)
    .map((x) => ({ name: str(x?.name, 80), amount: str(x?.amount, 20), unit: str(x?.unit, 20) }))
    .filter((x) => x.name);
  const steps = (Array.isArray(body.steps) ? body.steps : []).slice(0, 40).map((x) => str(x, 400)).filter(Boolean);
  const dish = cleanDish(body.dish);
  return {
    ...(dish ? { dish } : {}),
    description: str(body.description, 300),
    temp: ["hot", "cold"].includes(body.temp) ? body.temp : "",
    serving: str(body.serving, 60),
    prep: str(body.prep, 60),
    ingredients,
    steps,
    notes: str(body.notes, 1000),
    by: str(body.by, 60),
    updated: new Date().toISOString(),
  };
}

// Visitors get the dish card (name, category, price, look) and its description, never the recipe itself.
const publicView = (r) => ({ description: r.description || "", temp: r.temp || "", ...(r.dish ? { dish: r.dish } : {}) });

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const wantsStaff = req.method !== "GET" || req.query.full === "1";
  if (wantsStaff && !PASSWORD)
    return res.status(503).json({ error: "ADMIN_PASSWORD is not set in Vercel. Add it, then redeploy." });
  if (!SB_URL || !SB_KEY)
    return res.status(503).json({ error: "SUPABASE_URL or SUPABASE_SECRET_KEY is not set in Vercel. Add them, then redeploy." });

  try {
    if (req.method === "GET") {
      const full = req.query.full === "1";
      if (full && !isStaff(req)) return res.status(401).json({ error: "Wrong password" });
      const rows = (await sb("recipes?select=id,data")) || [];
      const recipes = {};
      for (const row of rows) {
        if (!row || !row.data) continue;
        if (row.id === CATS_ID) recipes[row.id] = { cats: row.data.cats || [] };
        else recipes[row.id] = full ? row.data : publicView(row.data);
      }
      return res.status(200).json({ recipes });
    }

    if (req.method === "PUT") {
      if (!isStaff(req)) return res.status(401).json({ error: "Wrong password" });
      const id = str(req.query.id, 80);
      if (id !== CATS_ID && !/^[a-z0-9-]+$/.test(id)) return res.status(400).json({ error: "Bad recipe id" });
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const recipe = id === CATS_ID ? cleanCats(body) : clean(body);
      await sb("recipes?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ id, data: recipe, updated_at: recipe.updated }),
      });
      return res.status(200).json({ ok: true, recipe });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Could not reach the recipe database. Open /api/status to see why." });
  }
}
