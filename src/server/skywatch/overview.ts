import "server-only";

import { env } from "~/env";
import { type Airtable, createAirtable } from "../airtable/client";
import { norm } from "../airtable/fields";
import { logoFor } from "./logos";
import { loadPrograms } from "./programs";
import { loadQueue, parseQueueConfig } from "./queues";
import { sampleOverview } from "./sample";
import { readSettings } from "./settings";
import { type KV, kv } from "./store";
import type { Overview, Program } from "./types";

/**
 * Airtable allows one request a second and a full read is ~26 requests, so pages are
 * served from the last snapshot in KV. A cron (worker.ts) rebuilds it every 5 minutes;
 * the refresh button rebuilds it on demand.
 */
const SNAPSHOT = "overview:v1";
const SCHEMA_TTL_S = 24 * 60 * 60;
/** A snapshot this old means the cron has stopped; the next page view rebuilds it. */
const STALE_MS = 20 * 60_000;

// One rebuild at a time per isolate.
let building: Promise<Overview> | null = null;
// Newest snapshot this isolate has seen (KV reads can lag a minute behind writes).
let memo: Overview | null = null;

/** Airtable data (cached) with skywatch's own settings applied on top (read every time). */
export async function getOverview(): Promise<Overview> {
	const [data, settings] = await Promise.all([
		getAirtableOverview(),
		readSettings(),
	]);
	return withSettings(data, settings);
}

/** Rebuild from Airtable, then apply skywatch's settings. */
export async function getFreshOverview(): Promise<Overview> {
	const [data, settings] = await Promise.all([
		refreshOverview(),
		readSettings(),
	]);
	return withSettings(data, settings);
}

function withSettings(
	data: Overview,
	settings: Awaited<ReturnType<typeof readSettings>>,
): Overview {
	const exempt = new Set(settings.exempt);
	const wpExempt = new Set(settings.wpExempt);
	return {
		...data,
		programs: data.programs.map((p) => ({
			...p,
			...(exempt.has(p.id) && { exempt: true, overBudget: false }),
			wpExempt: wpExempt.has(p.id),
		})),
	};
}

async function getAirtableOverview(): Promise<Overview> {
	const store = await kv();
	const stored = (await store?.get(SNAPSHOT, "json")) as Overview | null;
	const snap = newest(stored, memo);
	if (!snap) return rebuild(store);
	if (Date.now() - Date.parse(snap.fetchedAt) > STALE_MS) {
		console.warn("skywatch: snapshot is stale; is the cron running?");
		return rebuild(store);
	}
	memo = snap;
	return snap;
}

/** Read Airtable now and save the snapshot. Used by the cron and the refresh button. */
export async function refreshOverview(): Promise<Overview> {
	return rebuild(await kv());
}

const newest = (a: Overview | null, b: Overview | null) =>
	!a || !b ? (a ?? b) : a.fetchedAt >= b.fetchedAt ? a : b;

function rebuild(store: KV | null): Promise<Overview> {
	building ??= (async () => {
		try {
			const value = await build(store);
			memo = value;
			if (store && value.source === "airtable")
				await store.put(SNAPSHOT, JSON.stringify(value));
			return value;
		} finally {
			building = null;
		}
	})();
	return building;
}

/** Table layouts barely change, so keep them a day instead of spending a request each. */
function withSchemaCache(at: Airtable, store: KV | null): Airtable {
	if (!store) return at;
	return {
		...at,
		async listTables(baseId) {
			const key = `schema:${baseId}`;
			const hit = (await store.get(key, "json")) as Awaited<
				ReturnType<Airtable["listTables"]>
			> | null;
			if (hit) return hit;
			const tables = (await at.listTables(baseId)).map((t) => ({
				id: t.id,
				name: t.name,
				fields: t.fields.map((f) => ({ id: f.id, name: f.name, type: f.type })),
			}));
			await store.put(key, JSON.stringify(tables), {
				expirationTtl: SCHEMA_TTL_S,
			});
			return tables;
		},
	};
}

async function build(store: KV | null): Promise<Overview> {
	if (!env.AIRTABLE_PAT) return sampleOverview();
	if (!env.SKYWATCH_AUTHOR_ID)
		throw new Error(
			"SKYWATCH_AUTHOR_ID is not set. Add your YSWS Authors record ID (rec…).",
		);

	const client = createAirtable(env.AIRTABLE_PAT);
	const at = withSchemaCache(client, store);
	const started = Date.now();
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

	console.info(
		`skywatch: read Airtable in ${client.requests()} requests, ${((Date.now() - started) / 1000).toFixed(1)} s`,
	);
	return {
		source: "airtable",
		fetchedAt: new Date().toISOString(),
		owner,
		programs: withQueues,
		warnings,
	};
}
