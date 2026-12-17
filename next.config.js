/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {};

export default config;

// Lets `next dev` use Cloudflare bindings and secrets from wrangler.
if (process.env.NODE_ENV === "development") {
	const { initOpenNextCloudflareForDev } = await import(
		"@opennextjs/cloudflare"
	);
	initOpenNextCloudflareForDev();
}
