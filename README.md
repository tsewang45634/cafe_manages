# Jikmis Cafe website

A two-page cafe site: the home page (favourites, full drink menu in NPR, about, visit us) and a recipes page.
Staff can sign in on the recipes page and edit each drink's recipe. Visitors only see the ingredient names
as the drink's description; amounts, steps and notes stay private to staff.

## Files

- `index.html`: the whole site (no build step).
- `api/recipes.js`: a Vercel serverless function that reads and saves recipes.

## Deploy on Vercel

1. In Vercel, choose **Add New → Project** and import this GitHub repo. No build settings are needed.
2. Open the project's **Storage** tab and add **Upstash Redis** from the Marketplace (the free plan is enough).
   Connect it to this project. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you.
3. In **Settings → Environment Variables**, add `ADMIN_PASSWORD` with the password staff will use to sign in.
4. Redeploy. Every push to `main` deploys again on its own.

Until steps 2 and 3 are done the site still works, but the recipes page can't load or save recipes.

## Still to fill in

Address, opening hours, phone and Instagram in the "Visit us" footer of `index.html`.
