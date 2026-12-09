# Jikmis Cafe website

A two-page cafe site: the home page (favourites, full drink menu in NPR, about, visit us) and a recipes page.
Staff can sign in on the recipes page and edit each drink's recipe. Visitors only see the ingredient names
as the drink's description; amounts, steps and notes stay private to staff.

## Files

- `index.html`: the whole site (no build step).
- `api/recipes.js`: a Vercel serverless function that reads and saves recipes in Supabase.
- `supabase/schema.sql`: creates the `recipes` table.

## Set up Supabase

1. At supabase.com, create a new project (the free plan is enough; pick the region nearest you).
2. Open **SQL Editor → New query**, paste everything from `supabase/schema.sql`, and click **Run**.
3. Open **Project Settings → API Keys** (or **Data API**). Copy:
   - the **Project URL** (looks like `https://abcd.supabase.co`)
   - the **secret** key (`sb_secret_…`), or on older projects the **service_role** key.
   Keep the secret key private: it only goes into Vercel, never into the website code.

## Deploy on Vercel

1. In Vercel, choose **Add New → Project** and import this GitHub repo. No build settings are needed.
2. In **Settings → Environment Variables**, add:
   - `SUPABASE_URL` = the Project URL
   - `SUPABASE_SECRET_KEY` = the secret (or service_role) key
   - `ADMIN_PASSWORD` = the password staff will use to sign in on the recipes page
3. Redeploy (**Deployments → ⋯ → Redeploy**). Every push to `main` deploys again on its own.

Until these are set, the site still works, but the recipes page can't load or save recipes.

## Still to fill in

Address, opening hours, phone and Instagram in the "Visit us" footer of `index.html`.
