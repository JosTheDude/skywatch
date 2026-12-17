# skywatch

A dashboard for Hack Club YSWS program managers: every program you run in one table, with live status, weighted projects waiting for review, budget, true spend and estimated income.

It reads the Hack Club Airtable (read-only) and runs on Cloudflare Workers.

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
bun run dev
```

With no `AIRTABLE_PAT` set, skywatch shows sample data so you can try the UI right away. `.env.example` explains each variable.

## Deploy

```sh
bunx wrangler secret put AIRTABLE_PAT
bunx wrangler secret put SKYWATCH_AUTHOR_ID
bunx wrangler secret put SKYWATCH_QUEUES
bun run deploy
```

Change the route in `wrangler.toml` to your own domain. skywatch has no login of its own, so put it behind [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/applications/).

## License

MIT
