import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
	server: {
		NODE_ENV: z.enum(["development", "test", "production"]),
		/** Airtable personal access token. Scopes: data.records:read, schema.bases:read. Without it skywatch shows sample data. */
		AIRTABLE_PAT: z.string().optional(),
		/** Unified YSWS Projects DB. */
		AIRTABLE_UNIFIED_BASE_ID: z.string().default("app3A5kJwYqxMLOgh"),
		/** Your record ID in the "YSWS Authors" table (rec…). */
		SKYWATCH_AUTHOR_ID: z.string().optional(),
		/**
		 * JSON map of program name to its own YSWS base, for review queues.
		 * `{"Embassy":"appXXXX"}` or `{"Embassy":{"baseId":"appXXXX","table":"…","statusField":"…","hoursField":"…"}}`.
		 */
		SKYWATCH_QUEUES: z.string().optional(),
		/** Dollars of budget per hour of work, unless a program sets "Override Budget Per Hour". */
		SKYWATCH_BUDGET_PER_HOUR: z.coerce.number().positive().default(8.5),
	},
	client: {},
	runtimeEnv: {
		NODE_ENV: process.env.NODE_ENV,
		AIRTABLE_PAT: process.env.AIRTABLE_PAT,
		AIRTABLE_UNIFIED_BASE_ID: process.env.AIRTABLE_UNIFIED_BASE_ID,
		SKYWATCH_AUTHOR_ID: process.env.SKYWATCH_AUTHOR_ID,
		SKYWATCH_QUEUES: process.env.SKYWATCH_QUEUES,
		SKYWATCH_BUDGET_PER_HOUR: process.env.SKYWATCH_BUDGET_PER_HOUR,
	},
	skipValidation: !!process.env.SKIP_ENV_VALIDATION,
	emptyStringAsUndefined: true,
});
