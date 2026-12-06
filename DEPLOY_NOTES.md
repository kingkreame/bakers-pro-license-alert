# Deploy notes (no secrets)

Status (Dec 6, 2026): source is in the public repo `kingkreame/bakers-pro-license-alert`. The site is **not live yet**. Render has not been applied from this Blueprint. Netlify is obsolete for this launch (the previous Netlify account was suspended; do not create a new one).

## Hosting plan

- **Web:** Render free Node web service, region Oregon, Blueprint `render.yaml`.
  Build: `npm ci && npm run build`. Start: `npm start` (Next.js).
  Schema is created automatically on first database use (`scripts/migrate.ts` only opens the DB). Do not run the demo seed in production.
- **Database:** Render Postgres free plan (`plan: free`, 0.1 CPU / 256 MB, 1 GB disk, `ipAllowList: []` so only the private network can connect). `DATABASE_URL` comes from `fromDatabase.connectionString`.
- **Daily job:** GitHub Actions workflow `.github/workflows/daily-cron.yml` at 12:00 UTC (~7 AM ET in winter). Header is `Authorization: Bearer <CRON_SECRET>`. The job no-ops if repo secrets `CRON_SECRET` and `APP_URL` are unset.
- **App code:** Drizzle ORM (not Prisma). Neon HTTP is still used for `*.neon.tech` URLs; standard Postgres (postgres.js) is used for Render and other Postgres URLs.
- **Launch flags:** `PAYMENT_MODE=links`, `SMS_ENABLED=false`, `EXCLUSION_SCREENING=false`. `TERM_PLANS_PROPOSED` is a code constant in `src/config.ts` (true), not an env var.
- **Contact:** hardcoded in `src/config.ts` as (863) 323-1471 and sentinelone@mail.grokbot.com.
- Tip/pay buttons hide or fall back when `TIP_LINK` / `EMPLOYER_PAYMENT_LINK` / `PLAN_*_LINK` are unset.

## Env vars

Set by the Blueprint automatically:

- `DATABASE_URL` (from the database)
- `SESSION_SECRET` (generated)
- `CRON_SECRET` (generated)
- `PAYMENT_MODE=links`, `SMS_ENABLED=false`, `EXCLUSION_SCREENING=false`, `EMAIL_DAILY_CAP=100`, `NODE_VERSION=22`

Fill during Blueprint apply or later in the Render Dashboard (`sync: false`):

- `APP_URL` (required for links, email, and the GitHub cron; use the `*.onrender.com` URL at first)
- `TIP_LINK`, `EMPLOYER_PAYMENT_LINK`, `PLAN_STARTER_LINK`, `PLAN_TEAM_LINK`, `PLAN_OFFICE_LINK` (optional until payment links exist)
- `POSTAL_ADDRESS` (required before public reminder email)

Optional, add later in the Render Dashboard (not in the Blueprint):

- `RESEND_API_KEY`, `EMAIL_FROM`, or `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (only when switching `PAYMENT_MODE` to `stripe`)

After deploy, copy `CRON_SECRET` and `APP_URL` into GitHub Actions secrets so the daily workflow can run. Keep any admin login only in a local `ADMIN_LOGIN.txt` (gitignored). Never commit or paste secrets into chat.

See `DEPLOY.md` for the full launch checklist.
