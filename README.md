# Recruiting Performance Dashboard

Internal recruiter performance dashboard. Rankings use Arrivals, then Hired, then Paid. The roster and sample stats live in the app — there is no database.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS + shadcn/ui
- In-memory local data (no Supabase, no SQL)

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`npm run dev` allows local access without an IP allowlist. Production does not. Set `ALLOWED_IPS` in the host's environment (Vercel project settings, or the production env file) to a comma-separated list of IPv4/IPv6 addresses. On Vercel, leave `IP_HEADER_TRUST` unset so the app uses Vercel's client IP headers. If that variable is missing or empty in production, every request is denied. See `.env.example`. Do not commit `.env` or real addresses.

Slack setup, including the webhook path that must stay reachable when the dashboard is IP-restricted, is in [DEPLOYMENT.md](DEPLOYMENT.md). The Slack app and Cloudflare are not configured by this repository.

## Scripts

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```
