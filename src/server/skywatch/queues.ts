import "server-only";

import { z } from "zod";

import type { Airtable } from "../airtable/client";
import { fieldsOf, findName, norm } from "../airtable/fields";
import { HOURS_PER_WEIGHTED } from "./status";
import type { Queue } from "./types";

/**
 * Program bases follow Hack Club's YSWS template: a "YSWS Project Submission" table whose
 * "Automation - Status" formula reads "1–Pending Submission" while a project waits for
 * review and "0–Error – See Notes" when the unified submission failed.
 */
const queueSource = z.union([
	z.string().regex(/^app[A-Za-z0-9]+$/),
	z.object({
		baseId: z.string().regex(/^app[A-Za-z0-9]+$/),
		table: z.string().optional(),
		statusField: z.string().optional(),
		hoursField: z.string().optional(),
		/** First character of the status that means "waiting for review". Default "1". */
		pendingPrefix: z.string().optional(),
	}),
]);
export type QueueSource = Exclude<z.infer<typeof queueSource>, string>;

export function parseQueueConfig(raw: string | undefined): {
	sources: Map<string, QueueSource>;
	error: string | null;
} {
	const sources = new Map<string, QueueSource>();
	if (!raw) return { sources, error: null };
	try {
		const parsed = z.record(z.string(), queueSource).parse(JSON.parse(raw));
		for (const [name, v] of Object.entries(parsed))
			sources.set(norm(name), typeof v === "string" ? { baseId: v } : v);
		return { sources, error: null };
	} catch {
		return {
			sources,
			error:
				'SKYWATCH_QUEUES is not valid JSON of {"Program name": "appXXXX"}; queues are hidden.',
		};
	}
}

export async function loadQueue(
	at: Airtable,
	src: QueueSource,
): Promise<Queue> {
	const tables = await at.listTables(src.baseId).catch(() => null);
	const table = tables?.find((t) =>
		src.table
			? t.id === src.table || t.name === src.table
			: norm(t.name) === "yswsprojectsubmission",
	);
	const names = table?.fields.map((f) => f.name) ?? [];
	const statusName = src.statusField ?? findName(names, "Automation - Status");
	const hoursName =
		src.hoursField ?? findName(names, "Optional - Override Hours Spent");
	const pending = src.pendingPrefix ?? "1";

	const records = await at.listRecords(
		src.baseId,
		table?.id ?? src.table ?? "YSWS Project Submission",
		statusName
			? {
					filterByFormula: `OR(LEFT({${statusName}},1)='${pending}',LEFT({${statusName}},1)='0')`,
					fields: [statusName, ...(hoursName ? [hoursName] : [])],
				}
			: {},
	);

	let pendingCount = 0;
	let hours = 0;
	let errorCount = 0;
	let oldest: string | null = null;
	for (const r of records) {
		const f = fieldsOf(r.fields);
		const status =
			f.str(statusName ?? "Automation - Status") ?? f.str("Automation Status");
		if (!status) continue;
		if (status.startsWith(pending)) {
			pendingCount++;
			hours +=
				f.num(hoursName ?? "Optional - Override Hours Spent") ??
				f.num("Self Reported Hours Spent") ??
				0;
			if (!oldest || r.createdTime < oldest) oldest = r.createdTime;
		} else if (status.startsWith("0")) {
			errorCount++;
		}
	}

	return {
		pendingCount,
		pendingWeighted: hours / HOURS_PER_WEIGHTED,
		errorCount,
		oldestPendingAt: oldest,
		baseId: src.baseId,
		error: null,
	};
}
