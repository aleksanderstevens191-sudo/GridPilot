# Deployment

GridPilot has two deployable services. The repo includes config for the cheapest reasonable path:

- **API** → Render (Docker, starter plan).
- **Web** → Vercel (Next.js).

You can swap either one for the equivalent (Fly.io / Railway / Cloud Run for the API; Netlify / Cloudflare Pages for the web).

## 1. Deploy the API to Render

1. Push this repo to GitHub.
2. Go to https://dashboard.render.com → **New +** → **Blueprint**.
3. Pick the repo. Render reads `render.yaml` from the root and provisions a `gridpilot-api` web service.
4. Wait for the build to finish (~3–5 min on first deploy). The container auto-generates sample data on first boot.
5. Copy the public URL Render gives you (e.g. `https://gridpilot-api.onrender.com`). Verify with:

   ```bash
   curl https://gridpilot-api.onrender.com/health
   # {"status":"ok","service":"gridpilot-api"}
   ```

> **Note on Render's free/starter plan:** the service may sleep after 15 min of inactivity. First request after sleep takes ~30s to wake. Upgrade to the paid plan or use a `cron-job.org` ping to keep it warm if you're demoing.

## 2. Deploy the web app to Vercel

1. Go to https://vercel.com/new → import this GitHub repo.
2. Set the **Root Directory** to `apps/web`.
3. Under **Environment Variables**, add:

   ```
   NEXT_PUBLIC_API_URL = https://gridpilot-api.onrender.com
   API_URL             = https://gridpilot-api.onrender.com
   ```

   Use whatever URL Render gave you in step 1.

4. Click **Deploy**.

That's it. Vercel will autodetect Next.js, run `npm install && next build`, and give you a public URL.

## 3. Custom domain (optional)

Both Render and Vercel support custom domains via DNS. If you have a `gridpilot.yourdomain.com` you want to use, add it under **Settings → Domains** in the respective dashboard.

## Updating

`autoDeploy: true` is set on Render and is the default on Vercel. Push to `main` and both services redeploy automatically.

## Rolling back

- **Vercel**: Deployments → click any prior deployment → "Promote to Production".
- **Render**: Deploys → click any prior deploy → "Rollback to this version".

## Local-only sanity check before deploying

```bash
docker compose up --build
```

If that boots and http://localhost:3000 shows the dashboard with optimized vs. baseline KPIs, you're safe to deploy.
