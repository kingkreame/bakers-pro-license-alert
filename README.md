# Baker's Pro License Alert

Free alerts that keep your license valid.

Workers add licenses and card files, get email reminders, and open official lookup links themselves. Employers see a roster only after each worker agrees. This build does not pull driving records, and automatic exclusion screening is off.

## Run it

```bash
npm install && npm run dev
```

Open http://localhost:3000

That one command creates the local database, loads demo data, and starts the site. Demo data is not loaded in production.

Copy `.env.example` to `.env.local` only if you want to change settings. Local defaults are enough.

### Demo logins

Shown on the login page only when `NODE_ENV` is not production.

| Who | Email | Password |
| --- | --- | --- |
| Admin (Rodric) | rodric@example.com | Rodric-admin-2026 |
| Employer | employer@example.com | Employer-demo-2026 |
| Worker | worker.a@example.com | Worker-demo-2026 |
| Setup in progress | newbie@example.com | Worker-demo-2026 |

## Checks

```bash
npm test
npm run backtest
npm run test:e2e
```

## What is included

- Landing page in English and Spanish, apply form, setup wizard, dashboards, questions, and draft terms and privacy pages
- Email reminders and a daily health color: Green, Yellow, Red (expired), Gray (needs a person)
- Weekly texts behind `SMS_ENABLED=false`, with STOP and HELP
- Payment links for tips and employer plans, plus an invoice request the admin can mark paid
- Stripe Checkout and webhooks only when `PAYMENT_MODE=stripe`
- Queued email in the admin page when Resend and SMTP are not set

See `DEPLOY.md` for the free Render launch.

## Client care

- The audit log records views, changes, and each Verify now date.
- Workers and employers see a health score as percent green.
- Employers can download a monthly PDF: percent green, licenses due in 90 days, and lapses avoided.
- Admin Today lists red, 7-day, and gray cases, with an owner, notes, a handoff, and a contact button.
- Red cases show how long it took to log the first contact.
- Employers are copied on 60-day and 30-day reminder emails unless they turn that off.
- 1-year, 5-year, and 10-year prices are in the config (10%, 15%, and 20% off the monthly list price, billed yearly, cancelable at the end of a billing year). Teams over 100 workers get a custom quote. `TERM_PLANS_PROPOSED` hides the yearly prices from the public pricing page until you set it to false. Invoice requests can still name them.
