# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

T3 (Next.js App Router, tRPC, Tailwind, TypeScript), bun. Deployed on Cloudflare Workers via OpenNext at `skywatch.barnav.pizza`. No database at first: data is read live from Airtable server-side with a PAT kept as a Worker secret. Single user, so the route is gated at the edge (Cloudflare Access) rather than by an in-app login.

## Users

One Hack Club program manager (the owner) who runs several YSWS ("You Ship, We Ship") programs at once. They open skywatch to get a single read on all their programs instead of clicking through a dozen Airtable bases and HCB pages.

## Product Purpose

A unified dashboard for the owner's YSWS programs: which are live, how many weighted projects are waiting in each program's review queue, how much has been approved, total budget and true spend across programs, and estimated income. Success: the owner can answer "where do my programs stand and what needs me today?" in one glance.

## Positioning

Built around the owner's portfolio, not a single program. It joins the Unified YSWS Projects DB (approved work, budget, spend) with each program's own base (pending queue) into one view.

## Operating Context

- Source of truth: Hack Club Airtable.
  - Unified YSWS Projects DB (`app3A5kJwYqxMLOgh`), table `YSWS Programs`: `Name`, `Current Owners` (link to `YSWS Authors`), `Start Date`, `End Date`, `HCB`, weighted/unweighted project rollups (total, this month, last 7 days, 2026), `Budget Per Hour`, `Average Hours Per Grant`, `Total Spent from HCB Fund`, `Total True Spend`, `Over Budget`, `Enable Payouts`, `Payout Legacy Amount`, NPS.
  - Each program's own YSWS base holds pending submissions; the queue is read per program from a mapping (base ID, table, status field, weight field) the owner configures.
- "My programs" = programs whose `Current Owners` includes the owner's `YSWS Authors` record.
- A weighted project counts one per ~10 hours of work (Hack Club's YSWS weighting); budget per program is roughly hours x budget per hour.

## Capabilities and Constraints

- Read-only against Airtable. Never writes.
- Airtable rate limit is 5 req/s per base; cache responses server-side.
- Estimated income is shown as two separate figures:
  - Owner payout: formula not yet confirmed. Ships as a configurable rate per weighted project (open decision).
  - Program budget headroom: earned budget minus true spend, per program and total.
- Open decision: exact queue status values per program base.

## Evidence on Hand

No real data is committed to the repo. Demo fixtures are synthetic and labelled as such.

## Product Principles

1. One glance answers "what needs me today?"; detail is one click deeper.
2. Numbers are traceable: every figure links back to the Airtable record or HCB page it came from.
3. Money is never rounded into ambiguity; currency shows cents where it matters and units are always labelled.
4. Stale data is visibly stale (last-synced time on every source).
