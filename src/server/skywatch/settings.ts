import "server-only";

import { kv } from "./store";

/**
 * Choices made in skywatch itself, kept in Workers KV (binding SETTINGS).
 * exempt: left out of budget totals. wpExempt: left out of weighted-project totals.
 */
export type Settings = { exempt: string[]; wpExempt: string[] };
export type ExemptFrom = "budget" | "wp";

const KEY = "settings:v1";

export async function readSettings(): Promise<Settings> {
	const store = await kv();
	const raw = (await store?.get(KEY, "json")) as Partial<Settings> | null;
	return { exempt: ids(raw?.exempt), wpExempt: ids(raw?.wpExempt) };
}

const ids = (v: unknown): string[] =>
	Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

export async function setExempt(
	programId: string,
	from: ExemptFrom,
	exempt: boolean,
) {
	const store = await kv();
	if (!store)
		throw new Error("Settings storage isn't set up (KV binding SETTINGS).");
	const current = await readSettings();
	const key = from === "budget" ? "exempt" : "wpExempt";
	const next = new Set(current[key]);
	if (exempt) next.add(programId);
	else next.delete(programId);
	const settings: Settings = { ...current, [key]: [...next].sort() };
	await store.put(KEY, JSON.stringify(settings));
	return settings;
}
