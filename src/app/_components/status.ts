import type { Program, ProgramStatus } from "~/server/skywatch/types";

export const STATUS: Record<
	ProgramStatus,
	{ label: string; pill: string; bar: string; avatar: string }
> = {
	live: {
		label: "Live",
		pill: "bg-sage-bg text-sage",
		bar: "bg-sage-bar",
		avatar: "bg-sage-bar",
	},
	ending: {
		label: "Ending soon",
		pill: "bg-honey-bg text-honey",
		bar: "bg-honey-bar",
		avatar: "bg-honey-bar",
	},
	upcoming: {
		label: "Upcoming",
		pill: "bg-sky-bg text-sky",
		bar: "bg-sky",
		avatar: "bg-sky",
	},
	ended: {
		label: "Ended",
		pill: "bg-stone-bg text-stone",
		bar: "bg-[#b9b0a6]",
		avatar: "bg-stone",
	},
	unscheduled: {
		label: "No dates",
		pill: "bg-stone-bg text-stone",
		bar: "bg-[#b9b0a6]",
		avatar: "bg-stone",
	},
};

export type Segment = "live" | "upcoming" | "ended" | "all";

export const SEGMENTS: { id: Segment; label: string }[] = [
	{ id: "live", label: "Live" },
	{ id: "upcoming", label: "Upcoming" },
	{ id: "ended", label: "Ended" },
	{ id: "all", label: "All" },
];

export function inSegment(p: Program, s: Segment) {
	if (s === "all") return true;
	if (s === "live") return p.status === "live" || p.status === "ending";
	if (s === "upcoming")
		return p.status === "upcoming" || p.status === "unscheduled";
	return p.status === "ended";
}

/** Higher means it needs you sooner. */
export function attention(p: Program) {
	const active = p.status === "live" || p.status === "ending";
	let score = 0;
	if (p.queue?.error) score += 900;
	if (active && p.overBudget) score += 800;
	if (p.queue?.errorCount) score += 300;
	if (p.status === "ending") score += 200;
	if (active) score += 100;
	if (p.status === "ended" && p.overBudget) score += 50;
	return score + (p.queue?.pendingWeighted ?? 0);
}
