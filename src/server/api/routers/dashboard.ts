import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { getOverview } from "~/server/skywatch/overview";
import { setExempt } from "~/server/skywatch/settings";

// Every route here sits behind the sign-in middleware (src/middleware.ts).
export const dashboardRouter = createTRPCRouter({
	/** Everything the overview page shows. `fresh` skips the five-minute cache. */
	overview: publicProcedure
		.input(z.object({ fresh: z.boolean().optional() }).optional())
		.query(({ input }) => getOverview({ fresh: input?.fresh })),

	/** Leave a program out of budget totals and over-budget flags, or count it again. */
	setExempt: publicProcedure
		.input(
			z.object({
				programId: z.string().regex(/^rec[A-Za-z0-9]{14}$|^sample\d+$/),
				exempt: z.boolean(),
			}),
		)
		.mutation(({ input }) => setExempt(input.programId, input.exempt)),
});
