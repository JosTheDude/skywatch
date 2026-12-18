import "server-only";

/**
 * Finds a program's logo from its website: the page's declared icons, best
 * first (apple-touch-icon, SVG, large PNG, anything else). Results are kept
 * per isolate for a day; a site that can't be read gets no logo.
 */
const DAY_MS = 86_400_000;
const cache = new Map<string, { at: number; value: Promise<string | null> }>();

export function logoFor(website: string | null): Promise<string | null> {
	if (!website) return Promise.resolve(null);
	const hit = cache.get(website);
	if (hit && Date.now() - hit.at < DAY_MS) return hit.value;
	const value = find(website).catch(() => null);
	cache.set(website, { at: Date.now(), value });
	return value;
}

const attr = (tag: string, name: string) =>
	tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1] ??
	tag.match(new RegExp(`\\b${name}\\s*=\\s*([^\\s>]+)`, "i"))?.[1];

function score(rel: string, href: string, sizes: string | undefined) {
	if (rel.includes("apple-touch-icon")) return 400;
	if (/\.svg(\?|$)/i.test(href)) return 300;
	const size = Number(sizes?.match(/(\d+)x\d+/)?.[1] ?? 0);
	if (/\.ico(\?|$)/i.test(href)) return 50 + size;
	return 100 + Math.min(size, 190);
}

async function find(website: string) {
	const res = await fetch(website, {
		redirect: "follow",
		signal: AbortSignal.timeout(4000),
		headers: { accept: "text/html", "user-agent": "skywatch (+logo lookup)" },
	});
	if (!res.ok) return null;
	const html = (await res.text()).slice(0, 300_000);
	const base = res.url || website;

	let best: { href: string; score: number } | null = null;
	for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
		const rel = attr(tag, "rel")?.toLowerCase() ?? "";
		const href = attr(tag, "href");
		if (!href || !/\bicon\b|apple-touch-icon/.test(rel)) continue;
		const s = score(rel, href, attr(tag, "sizes"));
		if (!best || s > best.score) best = { href, score: s };
	}
	if (!best) return null;
	const url = new URL(best.href.replace(/&amp;/g, "&"), base);
	return url.protocol === "https:" ? url.toString() : null;
}
