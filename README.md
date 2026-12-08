# Shree Krishna Medical – Stock Assistant

A mobile-friendly web app for a neighbourhood pharmacy in Mumbai. Counter staff and the owner use it on their phones to receive stock, see what is running low, approve the nightly draft orders, act on expiring batches, remind regular patients about refills and do a short daily stock count.

It is the front end of the project's TO-BE system. All business rules (reorder level, expiry action, refill due date) live in the Supabase database as views, so the app and the n8n workflows read the same numbers.

## Screens

| Tab | Who | What it does |
| --- | --- | --- |
| Dashboard | Owner | Stock value, items below reorder level, value expiring within 90 days, patients to remind, draft orders; daily sales chart and top 10 items |
| Stock | Both | Searchable stock list with reorder levels and a "below reorder only" filter |
| Receive | Staff | Records a delivery (item, batch, expiry, quantity); warns about short-dated batches |
| Orders | Owner | Draft orders grouped by distributor; edit quantities, approve, send on WhatsApp |
| Expiry | Both | Batches expiring within 90 days, colour-coded Push / Return / Pull now |
| Refills | Staff | Regular patients due within 3 days; one tap opens a pre-written WhatsApp reminder |
| Count | Staff | 10 items to count today; builds the stock-accuracy measure |

## Setup

1. Create the Supabase project and run the SQL files (`01_schema.sql`, `02a…`, `02b…`, `02c…`).
2. Copy `.env.example` to `.env` and fill in the project URL and the **publishable** key (never the secret key).
3. `npm install` then `npm run dev`.

## Deploy on Vercel (free)

Import this repository at vercel.com, add the two `VITE_SUPABASE_…` environment variables, and deploy. Vercel detects Vite automatically.

## How it was built

The app was specified in a single build prompt and a first version was generated with Lovable. After the free credits ran out, the app was completed in code with AI-assisted development in this repository and hosted on Vercel.

## Prototype limits

- No login and no row-level security: anyone with the link can read and edit the sample data. A live shop would add staff login and access rules in Supabase.
- "Today" is fixed by `settings.today` (1 Dec 2026) so the demo always shows the same day.
- Stock counts record differences but do not adjust batch quantities.
