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
	overBudget: boolean;
	startDate: string | null;
	endDate: string | null;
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
