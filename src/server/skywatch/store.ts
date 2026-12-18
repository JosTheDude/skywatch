import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

/** The parts of Workers KV skywatch uses (binding SETTINGS). */
export type KV = {
	get(key: string, type: "json"): Promise<unknown>;
	get(key: string, type: "text"): Promise<string | null>;
	put(
		key: string,
		value: string,
		options?: { expirationTtl?: number },
	): Promise<void>;
	delete(key: string): Promise<void>;
};

type Context = {
	env: Record<string, unknown>;
	ctx?: { waitUntil(p: Promise<unknown>): void };
};

async function context(): Promise<Context | null> {
	try {
		return (await getCloudflareContext({ async: true })) as unknown as Context;
	} catch {
		return null;
	}
}

/** The SETTINGS KV namespace, or null when it isn't bound (plain `next dev` without it). */
export async function kv(): Promise<KV | null> {
	return ((await context())?.env.SETTINGS as KV | undefined) ?? null;
}

/** Keep the Worker alive for work that finishes after the response is sent. */
export async function background(work: Promise<unknown>) {
	const quiet = work.catch(() => {});
	(await context())?.ctx?.waitUntil(quiet);
}
