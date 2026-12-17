import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { getOverview } from "~/server/skywatch/overview";

export const dashboardRouter = createTRPCRouter({
	/** Everything the overview page shows. `fresh` skips the five-minute cache. */
	overview: publicProcedure
		.input(z.object({ fresh: z.boolean().optional() }).optional())
		.query(({ input }) => getOverview({ fresh: input?.fresh })),
});
