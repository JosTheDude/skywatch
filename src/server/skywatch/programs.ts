import "server-only";

import type { Airtable, AirtableTable } from "../airtable/client";
import { fieldsOf, findName, norm } from "../airtable/fields";
import { HOURS_PER_WEIGHTED, statusFor } from "./status";
import type { Overview, Program } from "./types";

/** Fields skywatch reads from "YSWS Programs", by normalised name. */
const PROGRAM_FIELDS = [
	"Name",
	"Start Date",
	"End Date",
	"Weighted Total",
	"Weighted Projects This Month",
	"Weighted Projects This Past 7 Days Rolling",
	"Unique Shippers",
	"NPS Score",
	"Override Budget Per Hour",
	"Total True Spend",
	"HCB",
	"YSWS True Spend URL",
	"Website URL",
	"Icon CDN Link",
];

const tableByName = (tables: AirtableTable[] | null, name: string) =>
	tables?.find((t) => norm(t.name) === norm(name));

export async function loadPrograms(
	at: Airtable,
	baseId: string,
	authorId: string,
	defaultBudgetPerHour: number,
): Promise<{ owner: Overview["owner"]; programs: Omit<Program, "queue">[] }> {
	// The metadata API (schema.bases:read) lets us request only the fields we need.
	// Without it we fall back to table names and full records.
	const tables = await at.listTables(baseId).catch(() => null);
	const authors = tableByName(tables, "YSWS Authors");
	const programsTable = tableByName(tables, "YSWS Programs");

	const author = await at.getRecord(
		baseId,
		authors?.id ?? "YSWS Authors",
		authorId,
	);
	const a = fieldsOf(author.fields);
	const owner: Overview["owner"] = {
		name: a.str("Name") ?? "you",
		payoutUsd: a.num("USD for Weighted Grants"),
		weightedTotal: a.num("Weighted Grants Total") ?? 0,
		weightedThisMonth: a.num("Weighted Grants This Month") ?? 0,
		hcbBudgetFund: a.str("HCB Budget Fund"),
	};

	const ids = a.ids("Current YSWS Programs");
	if (ids.length === 0) return { owner, programs: [] };

	const names = programsTable?.fields.map((f) => f.name) ?? [];
	const fields = programsTable
		? PROGRAM_FIELDS.map((k) => findName(names, k)).filter(
				(n): n is string => !!n,
			)
		: undefined;

	const records = [];
	for (let i = 0; i < ids.length; i += 50) {
		const chunk = ids.slice(i, i + 50);
		records.push(
			...(await at.listRecords(baseId, programsTable?.id ?? "YSWS Programs", {
				filterByFormula: `OR(${chunk.map((id) => `RECORD_ID()='${id}'`).join(",")})`,
				fields,
			})),
		);
	}

	const now = Date.now();
	const tableId = programsTable?.id ?? "tblrGi9RARJy1A0c5";
	const programs = records.map((r) => {
		const f = fieldsOf(r.fields);
		const startDate = f.str("Start Date");
		const endDate = f.str("End Date");
		const weightedTotal = f.num("Weighted Total") ?? 0;
		const budgetPerHour =
			f.num("Override Budget Per Hour") ?? defaultBudgetPerHour;
		const budget = weightedTotal * HOURS_PER_WEIGHTED * budgetPerHour;
		const trueSpend = f.num("Total True Spend") ?? 0;
		return {
			id: r.id,
			name: f.str("Name") ?? "Untitled program",
			status: statusFor(startDate, endDate, now),
			overBudget: trueSpend > budget + 0.005,
			exempt: false,
			wpExempt: false,
			startDate,
			endDate,
			iconUrl: f.str("Icon CDN Link"),
			weighted: {
				total: weightedTotal,
				thisMonth: f.num("Weighted Projects This Month") ?? 0,
				last7Days: f.num("Weighted Projects This Past 7 Days Rolling") ?? 0,
			},
			uniqueShippers: f.num("Unique Shippers") ?? 0,
			nps: f.num("NPS Score"),
			budgetPerHour,
			budget,
			trueSpend,
			headroom: budget - trueSpend,
			links: {
				airtable: `https://airtable.com/${baseId}/${tableId}/${r.id}`,
				hcb: f.str("HCB"),
				trueSpend: f.str("YSWS True Spend URL"),
				website: f.str("Website URL"),
			},
		} satisfies Omit<Program, "queue">;
	});

	return { owner, programs };
}
