import { HOURS_PER_WEIGHTED, statusFor } from "./status";
import type { Overview, Program } from "./types";

/**
 * Synthetic data shown when no AIRTABLE_PAT is set. The program names are made up.
 * Dates are relative to today so every status stays visible.
 */
const DAY = 86_400_000;
const RATE = 8.5;
const iso = (offsetDays: number) =>
	new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);

type Seed = {
	name: string;
	start: number | null;
	end: number | null;
	weighted: number;
	month: number;
	week: number;
	spend: number;
	queue:
		| [count: number, hours: number, errors: number, oldestDays: number]
		| null;
	shippers: number;
	nps: number | null;
};

const seeds: Seed[] = [
	{
		name: "Larder",
		start: -93,
		end: 29,
		weighted: 440,
		month: 12.4,
		week: 3.1,
		spend: 24_140,
		queue: [22, 185, 1, 1],
		shippers: 61,
		nps: 38,
	},
	{
		name: "Skillet",
		start: -77,
		end: 9,
		weighted: 1200,
		month: 54.2,
		week: 18.5,
		spend: 54_800,
		queue: [126, 970, 0, 9],
		shippers: 188,
		nps: 52,
	},
	{
		name: "Hearth",
		start: -44,
		end: 45,
		weighted: 960,
		month: 40.1,
		week: 9.8,
		spend: 31_220,
		queue: [84, 615, 2, 5],
		shippers: 140,
		nps: 61,
	},
	{
		name: "Kettle",
		start: -16,
		end: 74,
		weighted: 600,
		month: 22.0,
		week: 7.2,
		spend: 6_310,
		queue: [58, 410, 0, 2],
		shippers: 49,
		nps: null,
	},
	{
		name: "Spoon",
		start: 24,
		end: 114,
		weighted: 0,
		month: 0,
		week: 0,
		spend: 0,
		queue: null,
		shippers: 0,
		nps: null,
	},
	{
		name: "Proof",
		start: -199,
		end: -78,
		weighted: 484,
		month: 0,
		week: 0,
		spend: 23_610,
		queue: [0, 0, 0, 0],
		shippers: 132,
		nps: 47,
	},
	{
		name: "Ladle",
		start: null,
		end: null,
		weighted: 0,
		month: 0,
		week: 0,
		spend: 0,
		queue: null,
		shippers: 0,
		nps: null,
	},
];

export function sampleOverview(): Overview {
	const now = Date.now();
	const programs: Program[] = seeds.map((s, i) => {
		const startDate = s.start === null ? null : iso(s.start);
		const endDate = s.end === null ? null : iso(s.end);
		const budget = s.weighted * HOURS_PER_WEIGHTED * RATE;
		return {
			id: `sample${i}`,
			name: s.name,
			status: statusFor(startDate, endDate, now),
			overBudget: s.spend > budget,
			exempt: false,
			wpExempt: false,
			startDate,
			endDate,
			iconUrl: null,
			weighted: { total: s.weighted, thisMonth: s.month, last7Days: s.week },
			uniqueShippers: s.shippers,
			nps: s.nps,
			budgetPerHour: RATE,
			budget,
			trueSpend: s.spend,
			headroom: budget - s.spend,
			links: {
				airtable: "https://airtable.com",
				hcb: "https://hcb.hackclub.com",
				trueSpend: null,
				website: null,
			},
			queue: s.queue && {
				pendingCount: s.queue[0],
				pendingWeighted: s.queue[1] / HOURS_PER_WEIGHTED,
				errorCount: s.queue[2],
				oldestPendingAt: s.queue[0]
					? new Date(now - s.queue[3] * DAY).toISOString()
					: null,
				baseId: "appSAMPLE",
				error: null,
			},
		};
	});
	return {
		source: "sample",
		fetchedAt: new Date(now).toISOString(),
		owner: {
			name: "Sample PM",
			payoutUsd: 21_480,
			weightedTotal: 3684,
			weightedThisMonth: 128.7,
			hcbBudgetFund: null,
		},
		programs,
		warnings: [],
	};
}
