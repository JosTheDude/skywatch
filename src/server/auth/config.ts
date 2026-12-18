/**
 * Sign-in through Hack Club Auth (OpenID Connect). Read straight from
 * process.env so middleware can use it too.
 */
export const HCA = {
	issuer: "https://auth.hackclub.com",
	authorize: "https://auth.hackclub.com/oauth/authorize",
	token: "https://auth.hackclub.com/oauth/token",
	jwks: "https://auth.hackclub.com/oauth/discovery/keys",
} as const;

export const SESSION_COOKIE = "skywatch_session";
export const FLOW_COOKIE = "skywatch_oauth";
export const SESSION_DAYS = 7;

export function authConfig() {
	const clientId = process.env.HCA_CLIENT_ID?.trim() || undefined;
	const clientSecret = process.env.HCA_CLIENT_SECRET?.trim() || undefined;
	const sessionSecret = process.env.SESSION_SECRET?.trim() || undefined;
	const allowed = (process.env.SKYWATCH_ALLOWED_EMAILS ?? "")
		.split(",")
		.map((e) => e.trim().toLowerCase())
		.filter(Boolean);
	const configured = Boolean(
		clientId && clientSecret && sessionSecret && allowed.length,
	);
	return {
		clientId,
		clientSecret,
		sessionSecret,
		allowed,
		/** Public origin skywatch is served from, when it differs from the request's (local dev). */
		appUrl: process.env.SKYWATCH_URL?.trim() || undefined,
		configured,
		/** Only local development may run without sign-in. */
		bypass: !configured && process.env.NODE_ENV !== "production",
	};
}

export function callbackUrl(requestUrl: string) {
	const base = authConfig().appUrl ?? new URL(requestUrl).origin;
	return new URL("/api/auth/callback", base).toString();
}

/** Only same-site paths are allowed as a post-login destination. */
export function safeNext(next: string | null | undefined) {
	if (
		!next ||
		!next.startsWith("/") ||
		next.startsWith("//") ||
		next.startsWith("/\\")
	)
		return "/";
	return next;
}
