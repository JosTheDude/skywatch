import { refreshOverview } from "~/server/skywatch/overview";

/**
 * Rebuilds the Airtable snapshot. Called by the Worker's cron (worker.ts) with
 * CRON_SECRET; outside the sign-in middleware, so the secret is the only way in.
 */
export async function POST(req: Request) {
	const secret = process.env.CRON_SECRET;
	const given = req.headers.get("authorization") ?? "";
	if (!secret || !(await same(given, `Bearer ${secret}`)))
		return Response.json({ error: "Not allowed." }, { status: 403 });
	const data = await refreshOverview();
	return Response.json({ fetchedAt: data.fetchedAt });
}

/** Compare without leaking where the strings differ (hash both, then compare digests). */
async function same(a: string, b: string) {
	const enc = new TextEncoder();
	const [x, y] = await Promise.all(
		[a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))),
	);
	const u = new Uint8Array(x as ArrayBuffer);
	const v = new Uint8Array(y as ArrayBuffer);
	let diff = 0;
	for (let i = 0; i < u.length; i++) diff |= (u[i] ?? 0) ^ (v[i] ?? 0);
	return diff === 0;
}
