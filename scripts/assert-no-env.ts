/**
 * OpenNext copies every .env file it finds into the Worker bundle, secrets
 * included. Refuse to build for deploy while any of them exist; production
 * values belong in `wrangler secret`, local ones outside the project
 * (`bun --env-file=<path> run dev`).
 */
import { readdirSync } from "node:fs";

const found = readdirSync(".").filter(
	(f) => f.startsWith(".env") && f !== ".env.example",
);
if (found.length) {
	console.error(
		`Refusing to deploy: ${found.join(", ")} would be bundled into the Worker.\n` +
			"Move local settings outside the project and run dev with `bun --env-file=<path> run dev`.",
	);
	process.exit(1);
}
