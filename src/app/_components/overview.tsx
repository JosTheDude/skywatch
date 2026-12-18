"use client";

import { api } from "~/trpc/react";
import { Hero } from "./hero";
import { ProgramTable } from "./program-table";

export function OverviewScreen() {
	// The snapshot is rebuilt every 5 minutes; checking it each minute is one KV read,
	// and changed figures count up to their new values.
	const [data] = api.dashboard.overview.useSuspenseQuery(
		{},
		{ refetchInterval: 60_000, refetchOnWindowFocus: true },
	);
	const utils = api.useUtils();
	const refresher = api.dashboard.refresh.useMutation({
		onSuccess: (next) => utils.dashboard.overview.setData({}, next),
	});
	const refresh = () => refresher.mutate();
	const refreshing = refresher.isPending;

	return (
		<main>
			<Hero data={data} onRefresh={refresh} refreshing={refreshing} />
			<ProgramTable programs={data.programs} warnings={data.warnings} />
		</main>
	);
}

export function OverviewSkeleton() {
	return (
		<main aria-busy="true" aria-label="Loading your programs">
			<header className="bg-header px-5 pb-24 sm:px-10 lg:px-14">
				<div className="flex h-16 items-center text-xl font-extrabold tracking-[-0.02em]">
					skywatch
				</div>
				<div className="bg-ink/10 mt-8 h-12 max-w-[640px] animate-pulse rounded-lg" />
				<div className="bg-ink/10 mt-3 h-12 max-w-[460px] animate-pulse rounded-lg" />
				<div className="bg-ink/10 mt-4 h-5 max-w-[320px] animate-pulse rounded" />
			</header>
			<section className="shadow-card bg-surface mx-3 -mt-16 overflow-hidden rounded-2xl sm:mx-6 lg:mx-10">
				<div className="border-line h-[62px] border-b" />
				{[0, 1, 2, 3, 4].map((i) => (
					<div
						className="border-line flex items-center gap-4 border-b px-5 py-4"
						key={i}
					>
						<div className="bg-stone-bg size-8 animate-pulse rounded-[9px]" />
						<div className="bg-stone-bg h-4 w-40 animate-pulse rounded" />
						<div className="bg-stone-bg ml-auto h-4 w-2/3 animate-pulse rounded" />
					</div>
				))}
			</section>
		</main>
	);
}
