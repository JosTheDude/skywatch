"use client";

import { LogOut, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";

import type { Overview } from "~/server/skywatch/types";
import { ago, count, daysUntil, money, moneyExact, weighted } from "./format";
import { CountUp, delay } from "./motion";
import { attention } from "./status";

function greeting(h: number) {
	if (h < 5) return "Up late?";
	if (h < 12) return "Good morning.";
	if (h < 18) return "Good afternoon.";
	return "Good evening.";
}

/** One line on what needs you first, in plain words. */
function nudge(data: Overview) {
	const top = [...data.programs].sort((a, b) => attention(b) - attention(a))[0];
	if (!top) return null;
	if (top.queue?.error) return `${top.name}'s queue couldn't be read.`;
	const active = top.status === "live" || top.status === "ending";
	if (active && top.overBudget)
		return `${top.name} is ${money(-top.headroom)} over budget.`;
	if (top.queue?.errorCount)
		return `${top.name} has ${top.queue.errorCount} submission${top.queue.errorCount === 1 ? "" : "s"} stuck on an error.`;
	if (top.status === "ending" && top.endDate) {
		const d = daysUntil(top.endDate);
		return `${top.name} ends in ${d} day${d === 1 ? "" : "s"}.`;
	}
	return null;
}

/**
 * Airtable's payout and grant totals, minus programs left out of wp. The payout is
 * scaled by the share of grants that remain, so it stays an estimate.
 */
function payoutFor(owner: Overview["owner"], programs: Overview["programs"]) {
	const leftOut = programs
		.filter((p) => p.wpExempt)
		.reduce((s, p) => s + p.weighted.total, 0);
	const grants = Math.max(0, owner.weightedTotal - leftOut);
	const payout =
		owner.payoutUsd === null || owner.weightedTotal <= 0
			? owner.payoutUsd
			: owner.payoutUsd * (grants / owner.weightedTotal);
	return { grants, payout };
}

export function Hero({
	data,
	onRefresh,
	refreshing,
}: {
	data: Overview;
	onRefresh: () => void;
	refreshing: boolean;
}) {
	// Time-of-day and "x min ago" depend on the viewer's clock, so render them after mount.
	const [now, setNow] = useState<number | null>(null);
	useEffect(() => {
		setNow(Date.now());
		const t = setInterval(() => setNow(Date.now()), 30_000);
		return () => clearInterval(t);
	}, []);

	const { programs } = data;
	// Programs left out of wp stay out of the queue headline and the payout estimate.
	const inWp = programs.filter((p) => !p.wpExempt);
	const queueWeighted = inWp.reduce(
		(s, p) => s + (p.queue?.pendingWeighted ?? 0),
		0,
	);
	const queued = inWp.reduce((s, p) => s + (p.queue?.pendingCount ?? 0), 0);
	const wpLeftOut = programs.length - inWp.length;
	const { grants, payout } = payoutFor(data.owner, programs);
	// Exempt programs stay out of every budget figure.
	const counted = programs.filter((p) => !p.exempt);
	const exemptCount = programs.length - counted.length;
	const budget = counted.reduce((s, p) => s + p.budget, 0);
	const spend = counted.reduce((s, p) => s + p.trueSpend, 0);
	const headroom = budget - spend;
	const live = programs.filter(
		(p) => p.status === "live" || p.status === "ending",
	).length;
	const hasQueues = programs.some((p) => p.queue);
	const line = nudge(data);

	return (
		<header className="bg-header px-5 pb-24 sm:px-10 lg:px-14">
			<div className="flex h-16 items-center gap-6">
				<span className="flex items-center gap-2 text-xl font-extrabold tracking-[-0.02em]">
					<span
						aria-hidden
						className="bg-ink size-[18px] rounded-full shadow-[inset_-5px_-4px_0_var(--color-apricot-deep)]"
					/>
					skywatch
				</span>
				<span className="text-ink-2 hidden text-sm sm:inline">
					{data.owner.name}’s programs
				</span>
				<div className="text-ink-2 ml-auto flex items-center gap-3 text-sm">
					{data.source === "sample" ? (
						<span className="bg-ink text-paper rounded-full px-3 py-1 font-medium">
							Sample data · set AIRTABLE_PAT to go live
						</span>
					) : (
						<span aria-live="polite" className="flex items-center gap-2">
							<span
								aria-hidden
								className={`bg-live size-2 rounded-full ${refreshing ? "motion-safe:animate-pulse" : ""}`}
							/>
							{refreshing ? (
								<span>Reading Airtable…</span>
							) : (
								<>
									<span className="hidden sm:inline">Synced with Airtable</span>
									<span suppressHydrationWarning>
										{now ? ago(data.fetchedAt, now) : ""}
									</span>
								</>
							)}
						</span>
					)}
					<button
						aria-label="Refresh from Airtable"
						className="hover:bg-ink/10 grid size-8 place-items-center rounded-full transition-colors disabled:opacity-60"
						disabled={refreshing}
						onClick={onRefresh}
						type="button"
					>
						<RotateCw
							className={`size-4 ${refreshing ? "animate-spin" : ""}`}
							strokeWidth={2.2}
						/>
					</button>
					<form action="/api/auth/logout" method="post">
						<button
							aria-label="Sign out"
							className="hover:bg-ink/10 grid size-8 place-items-center rounded-full transition-colors"
							title="Sign out"
							type="submit"
						>
							<LogOut className="size-4" strokeWidth={2.2} />
						</button>
					</form>
				</div>
			</div>

			<div className="mt-6 grid items-end gap-x-12 gap-y-8 lg:mt-8 lg:grid-cols-[1fr_auto]">
				<div>
					<h1 className="motion-safe:animate-rise max-w-[760px] text-[clamp(2.25rem,4.6vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
						<span suppressHydrationWarning>
							{now ? greeting(new Date(now).getHours()) : "Hello."}
						</span>{" "}
						{!hasQueues ? (
							<>Your programs at a glance.</>
						) : queueWeighted > 0 ? (
							<>
								<span className="bg-chip text-chip-ink inline-block rounded-lg px-2.5 tabular-nums">
									<CountUp format={weighted} value={queueWeighted} />
								</span>{" "}
								weighted projects are waiting on you.
							</>
						) : (
							<>Every queue is clear.</>
						)}
					</h1>
					<p
						className="text-ink-2 motion-safe:animate-rise mt-3 text-base"
						style={delay(2)}
					>
						{count(live)} live program{live === 1 ? "" : "s"}
						{hasQueues && ` · ${count(queued)} submissions in review`}
						{line && ` · ${line}`}
					</p>
				</div>

				<dl className="flex flex-wrap gap-y-5">
					<Stat
						format={money}
						index={3}
						label="Total budget"
						note={`${money(spend)} true spend${exemptCount ? ` · ${exemptCount} exempt` : ""}`}
						title={moneyExact(budget)}
						value={budget}
					/>
					<Stat
						format={money}
						index={4}
						label="Your payout (est.)"
						note={`${weighted(grants)} weighted grants${wpLeftOut ? ` · ${wpLeftOut} not counted` : ""}`}
						title={payout === null ? undefined : moneyExact(payout)}
						value={payout}
					/>
					<Stat
						format={money}
						index={5}
						label="Headroom"
						negative={headroom < 0}
						note={headroom < 0 ? "spent past budget" : "budget not yet spent"}
						title={moneyExact(headroom)}
						value={headroom}
					/>
				</dl>
			</div>
		</header>
	);
}

function Stat({
	label,
	value,
	format,
	note,
	title,
	negative,
	index,
}: {
	label: string;
	value: number | null;
	format: (n: number) => string;
	note: string;
	title?: string;
	negative?: boolean;
	index: number;
}) {
	return (
		<div
			className="border-ink/25 motion-safe:animate-rise border-l-[1.5px] px-6 first:border-l-0 first:pl-0 lg:first:border-l-[1.5px] lg:first:pl-6"
			style={delay(index, 60)}
		>
			<dt className="text-ink-2 text-xs font-semibold">{label}</dt>
			<dd
				className={`mt-1 text-[2.125rem] leading-[1.1] font-extrabold tracking-[-0.03em] ${negative ? "text-loss" : ""}`}
				title={title}
			>
				{value === null ? "—" : <CountUp format={format} value={value} />}
			</dd>
			<dd className="text-ink-2 text-xs">{note}</dd>
		</div>
	);
}
