import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Choices made in skywatch itself, kept in Workers KV (binding SETTINGS). */
export type Settings = { exempt: string[] };

type KV = {
	get(key: string, type: "json"): Promise<unknown>;
	put(key: string, value: string): Promise<void>;
};

const KEY = "settings:v1";

async function kv(): Promise<KV | null> {
	try {
		const { env } = await getCloudflareContext({ async: true });
		return (
			((env as Record<string, unknown>).SETTINGS as KV | undefined) ?? null
		);
	} catch {
		return null;
	}
}

export async function readSettings(): Promise<Settings> {
	const store = await kv();
	const raw = (await store?.get(KEY, "json")) as Partial<Settings> | null;
	return {
		exempt: Array.isArray(raw?.exempt)
			? raw.exempt.filter((x): x is string => typeof x === "string")
			: [],
	};
}

export async function setExempt(programId: string, exempt: boolean) {
	const store = await kv();
	if (!store)
		throw new Error("Settings storage isn't set up (KV binding SETTINGS).");
	const current = await readSettings();
	const next = new Set(current.exempt);
	if (exempt) next.add(programId);
	else next.delete(programId);
	const settings: Settings = { exempt: [...next].sort() };
	await store.put(KEY, JSON.stringify(settings));
	return settings;
}
