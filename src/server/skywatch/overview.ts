import "server-only";

import { env } from "~/env";
import { createAirtable } from "../airtable/client";
import { norm } from "../airtable/fields";
import { logoFor } from "./logos";
import { loadPrograms } from "./programs";
import { loadQueue, parseQueueConfig } from "./queues";
import { sampleOverview } from "./sample";
import { readSettings } from "./settings";
import type { Overview, Program } from "./types";

const TTL_MS = 5 * 60_000;
const MIN_REFRESH_MS = 30_000;

// Per-isolate cache. Workers isolates are short-lived, so this only smooths bursts of
// reloads and keeps us under Airtable's 5 req/s per base.
let cached: { at: number; value: Promise<Overview> } | null = null;

/** Airtable data (cached) with skywatch's own settings applied on top (read every time). */
export async function getOverview({ fresh = false } = {}): Promise<Overview> {
	const [data, settings] = await Promise.all([
		getAirtableOverview({ fresh }),
		readSettings(),
	]);
	const exempt = new Set(settings.exempt);
	return {
		...data,
		programs: data.programs.map((p) =>
			exempt.has(p.id) ? { ...p, exempt: true, overBudget: false } : p,
		),
	};
}

/** Drop the cached Airtable data, so the next read is fresh. */
export function clearOverviewCache() {
	cached = null;
}

function getAirtableOverview({ fresh = false } = {}): Promise<Overview> {
	const now = Date.now();
	if (cached) {
		const age = now - cached.at;
		if (age < TTL_MS && !(fresh && age > MIN_REFRESH_MS)) return cached.value;
	}
	const value = build().catch((err: unknown) => {
		cached = null;
		throw err;
	});
	cached = { at: now, value };
	return value;
}

async function build(): Promise<Overview> {
	if (!env.AIRTABLE_PAT) return sampleOverview();
	if (!env.SKYWATCH_AUTHOR_ID)
		throw new Error(
			"SKYWATCH_AUTHOR_ID is not set. Add your YSWS Authors record ID (rec…).",
		);

	const at = createAirtable(env.AIRTABLE_PAT);
	const warnings: string[] = [];
	const { owner, programs } = await loadPrograms(
		at,
		env.AIRTABLE_UNIFIED_BASE_ID,
		env.SKYWATCH_AUTHOR_ID,
		env.SKYWATCH_BUDGET_PER_HOUR,
	);

	const { sources, error } = parseQueueConfig(env.SKYWATCH_QUEUES);
	if (error) warnings.push(error);

	// Program bases are separate rate-limit buckets, so these can run together.
	const withQueues: Program[] = await Promise.all(
		programs.map(async (p) => {
			const iconUrl = p.iconUrl ?? (await logoFor(p.links.website));
			const src = sources.get(norm(p.name));
			if (!src) return { ...p, iconUrl, queue: null };
			try {
				return { ...p, iconUrl, queue: await loadQueue(at, src) };
			} catch (e) {
				const message = e instanceof Error ? e.message : String(e);
				warnings.push(`${p.name} queue: ${message}`);
				return {
					...p,
					iconUrl,
					queue: {
						pendingCount: 0,
						pendingWeighted: 0,
						errorCount: 0,
						oldestPendingAt: null,
						baseId: src.baseId,
						error: message,
					},
				};
			}
		}),
	);

	return {
		source: "airtable",
		fetchedAt: new Date().toISOString(),
		owner,
		programs: withQueues,
		warnings,
	};
}
