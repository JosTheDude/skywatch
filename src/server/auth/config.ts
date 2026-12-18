/**
 * Sign-in through Navauth (OpenID Connect). Only Navauth admins get in: the
 * role comes from the access token, which is issued for skywatch's own origin
 * (the `resource`) so it is a JWT skywatch can verify. Read straight from
 * process.env so middleware can use it too.
 */
const ISSUER = (
	process.env.NAVAUTH_ISSUER?.trim() || "https://auth.barnav.pizza"
).replace(/\/+$/, "");
export const NAVAUTH = {
	issuer: ISSUER,
	authorize: `${ISSUER}/api/auth/oauth2/authorize`,
	token: `${ISSUER}/api/auth/oauth2/token`,
	jwks: `${ISSUER}/api/auth/jwks`,
	/** Access-token claim carrying the Navauth role ("user" or "admin"). */
	roleClaim: `${ISSUER}/role`,
} as const;

export const SESSION_COOKIE = "skywatch_session";
export const FLOW_COOKIE = "skywatch_oauth";
export const SESSION_DAYS = 7;

export function authConfig() {
	const clientId = process.env.NAVAUTH_CLIENT_ID?.trim() || undefined;
	const clientSecret = process.env.NAVAUTH_CLIENT_SECRET?.trim() || undefined;
	const sessionSecret = process.env.SESSION_SECRET?.trim() || undefined;
	const allowed = (process.env.SKYWATCH_ALLOWED_EMAILS ?? "")
		.split(",")
		.map((e) => e.trim().toLowerCase())
		.filter(Boolean);
	const configured = Boolean(clientId && clientSecret && sessionSecret);
	return {
		clientId,
		clientSecret,
		sessionSecret,
		/** Optional: when set, only these admins get in. Empty means every Navauth admin. */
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

/** The `resource` skywatch asks Navauth for: its own origin. The access token's audience. */
export function resourceFor(requestUrl: string) {
	return authConfig().appUrl ?? new URL(requestUrl).origin;
}
