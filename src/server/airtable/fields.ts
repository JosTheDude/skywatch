/**
 * Airtable field names have inconsistent punctuation ("Weighted–Total", "Budget Per Hour").
 * We match on a normalised key (lowercase letters and digits only), so code can say
 * `weighted_total` or `Weighted Total` and find the field either way.
 */
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function findName(names: string[], key: string): string | undefined {
	const k = norm(key);
	return names.find((n) => norm(n) === k);
}

function toNumber(v: unknown): number | null {
	if (Array.isArray(v)) return toNumber(v[0]);
	if (typeof v === "number") return Number.isFinite(v) ? v : null;
	if (typeof v === "string" && v.trim() !== "") {
		const n = Number(v);
		return Number.isFinite(n) ? n : null;
	}
	// formula errors come back as { specialValue: "NaN" } or { error: "#ERROR!" }
	return null;
}

export function fieldsOf(fields: Record<string, unknown>) {
	const map = new Map<string, unknown>();
	for (const [k, v] of Object.entries(fields)) map.set(norm(k), v);
	const raw = (key: string) => map.get(norm(key));
	return {
		raw,
		num: (key: string) => toNumber(raw(key)),
		str: (key: string) => {
			const v = raw(key);
			if (Array.isArray(v)) return typeof v[0] === "string" ? v[0] : null;
			return typeof v === "string" && v !== "" ? v : null;
		},
		bool: (key: string) => raw(key) === true,
		ids: (key: string) => {
			const v = raw(key);
			return Array.isArray(v)
				? v.filter((x): x is string => typeof x === "string")
				: [];
		},
	};
}
