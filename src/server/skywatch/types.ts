export type ProgramStatus =
	"live" | "ending" | "upcoming" | "ended" | "unscheduled";

export type Queue = {
	/** Submissions waiting for review ("1–Pending Submission"). */
	pendingCount: number;
	/** Pending hours ÷ 10. */
	pendingWeighted: number;
	/** Submissions the automation flagged ("0–Error"). */
	errorCount: number;
	/** ISO time of the oldest pending submission. */
	oldestPendingAt: string | null;
	baseId: string;
	error: string | null;
};

export type Program = {
	id: string;
	name: string;
	status: ProgramStatus;
	/** Spent past budget. Always false for exempt programs. */
	overBudget: boolean;
	/** Left out of budget totals and never flagged over budget (set in skywatch). */
	exempt: boolean;
	/** Left out of weighted-project totals: queue, approved and payout (set in skywatch). */
	wpExempt: boolean;
	startDate: string | null;
	endDate: string | null;
	/** Airtable's icon, else the best icon found on the program's website. */
	iconUrl: string | null;
	weighted: { total: number; thisMonth: number; last7Days: number };
	uniqueShippers: number;
	nps: number | null;
	budgetPerHour: number;
	/** weighted total × 10 h × budget per hour */
	budget: number;
	trueSpend: number;
	headroom: number;
	links: {
		airtable: string;
		hcb: string | null;
		trueSpend: string | null;
		website: string | null;
	};
	/** null when no queue base is configured for this program. */
	queue: Queue | null;
};

export type Overview = {
	source: "airtable" | "sample";
	fetchedAt: string;
	owner: {
		name: string;
		payoutUsd: number | null;
		weightedTotal: number;
		weightedThisMonth: number;
		hcbBudgetFund: string | null;
	};
	programs: Program[];
	warnings: string[];
};
