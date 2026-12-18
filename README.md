# skywatch

A dashboard for Hack Club YSWS program managers: every program you run in one table, with live status, weighted projects waiting for review, budget, true spend and estimated income.

It reads the Hack Club Airtable (read-only), signs you in with [Hack Club Auth](https://auth.hackclub.com), and runs on Cloudflare Workers.

Built with the [T3 stack](https://create.t3.gg) (Next.js, tRPC, Tailwind) and [OpenNext](https://opennext.js.org/cloudflare).

## What it shows

- **Programs** you own, from your record in the Unified YSWS Projects DB, with status (live, ending soon, upcoming, ended) on a shared timeline.
- **In queue**: submissions waiting in each program's own base, weighted at one per 10 hours.
- **Budget**: approved weighted projects × 10 hours × the budget rate ($8.50/hour by default), next to true spend and headroom.
- **Your payout**: the estimate on your YSWS author record.

## Run it

```sh
bun install
cp .env.example .env   # fill in your Airtable token and IDs
bun run dev            # move .env out of the project before deploying (see Deploy)
```

With no `AIRTABLE_PAT` set, skywatch shows sample data so you can try the UI right away. Without the Hack Club Auth settings, local dev runs without sign-in. `.env.example` explains each variable.

## Sign-in

skywatch only lets in the emails in `SKYWATCH_ALLOWED_EMAILS`, checked against a verified email from Hack Club Auth. In Hack Club Auth's developer settings, make an app with scopes `openid` and `email`, and add `https://<your domain>/api/auth/callback` as a redirect URI (plus `http://localhost:3200/api/auth/callback` for local dev, with `SKYWATCH_URL=http://localhost:3200`).

## Deploy

```sh
bunx wrangler secret put AIRTABLE_PAT
bunx wrangler secret put SKYWATCH_AUTHOR_ID
bunx wrangler secret put SKYWATCH_QUEUES
bunx wrangler secret put HCA_CLIENT_ID
bunx wrangler secret put HCA_CLIENT_SECRET
bunx wrangler secret put SESSION_SECRET
bunx wrangler secret put SKYWATCH_ALLOWED_EMAILS
bun run deploy
```

Change the route in `wrangler.toml` to your own domain. Production refuses to serve until the sign-in secrets are set.

OpenNext bundles any `.env` file into the Worker, so `bun run deploy` stops if one exists. Keep local settings outside the project and run `bun --env-file=<path> run dev`.

## License

MIT
