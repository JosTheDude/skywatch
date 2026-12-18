import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { getFreshOverview, getOverview } from "~/server/skywatch/overview";
import { setExempt } from "~/server/skywatch/settings";

// Every route here sits behind the sign-in middleware (src/middleware.ts).
export const dashboardRouter = createTRPCRouter({
	/** Everything the overview page shows, from the latest snapshot (fast). */
	overview: publicProcedure
		.input(z.object({}).optional())
		.query(() => getOverview()),

	/** Read Airtable now (~30 s at one request a second) and return the new data. */
	refresh: publicProcedure.mutation(() => getFreshOverview()),

	/**
	 * Leave a program out of budget totals and over-budget flags (from "budget"),
	 * or out of weighted-project totals (from "wp"); exempt false counts it again.
	 */
	setExempt: publicProcedure
		.input(
			z.object({
				programId: z.string().regex(/^rec[A-Za-z0-9]{14}$|^sample\d+$/),
				from: z.enum(["budget", "wp"]).default("budget"),
				exempt: z.boolean(),
			}),
		)
		.mutation(({ input }) =>
			setExempt(input.programId, input.from, input.exempt),
		),
});
