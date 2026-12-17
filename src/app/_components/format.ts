const usd0 = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
	maximumFractionDigits: 0,
});
const usd2 = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
	minimumFractionDigits: 2,
});
const one = new Intl.NumberFormat("en-US", {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1,
});
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Whole dollars, with a real minus sign for negatives. */
export const money = (n: number) =>
	n < -0.5 ? `−${usd0.format(-n)}` : usd0.format(Math.max(n, 0));
/** Exact amount, for titles and tooltips. */
export const moneyExact = (n: number) =>
	n < 0 ? `−${usd2.format(-n)}` : usd2.format(n);
export const weighted = (n: number) => one.format(n);
export const count = (n: number) => whole.format(n);
export const percent = (n: number) => `${whole.format(n * 100)}%`;

const MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

/** "Oct 11", or "Jan 7, 2027" outside the current year. Dates are calendar dates (UTC). */
export function day(iso: string, nowYear = new Date().getUTCFullYear()) {
	const d = new Date(iso);
	const base = `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
	return d.getUTCFullYear() === nowYear
		? base
		: `${base}, ${d.getUTCFullYear()}`;
}

export function monthLabel(ms: number) {
	const d = new Date(ms);
	return d.getUTCMonth() === 0
		? `${MONTHS[0]} ’${String(d.getUTCFullYear()).slice(2)}`
		: MONTHS[d.getUTCMonth()];
}

export function ago(iso: string, now = Date.now()) {
	const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
	if (s < 45) return "just now";
	const m = Math.round(s / 60);
	if (m < 60) return `${m} min ago`;
	const h = Math.round(m / 60);
	if (h < 24) return `${h} h ago`;
	return `${Math.round(h / 24)} d ago`;
}

export function daysSince(iso: string, now = Date.now()) {
	return Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));
}

export function daysUntil(iso: string, now = Date.now()) {
	return Math.ceil((Date.parse(iso) + 86_400_000 - now) / 86_400_000);
}
