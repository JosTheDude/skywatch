import type { ProgramStatus } from "./types";

/** One weighted project is ten hours of work. */
export const HOURS_PER_WEIGHTED = 10;
const ENDING_SOON_DAYS = 14;
const DAY = 86_400_000;

export function statusFor(
	start: string | null,
	end: string | null,
	now = Date.now(),
): ProgramStatus {
	if (!start) return "unscheduled";
	const s = Date.parse(start);
	if (s > now) return "upcoming";
	if (end) {
		const e = Date.parse(end) + DAY; // end date is inclusive
		if (e < now) return "ended";
		if (e - now <= ENDING_SOON_DAYS * DAY) return "ending";
	}
	return "live";
}
