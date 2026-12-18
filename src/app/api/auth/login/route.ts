import { type NextRequest, NextResponse } from "next/server";

import {
	authConfig,
	callbackUrl,
	FLOW_COOKIE,
	NAVAUTH,
	resourceFor,
	safeNext,
} from "~/server/auth/config";
import { pkceChallenge, randomToken, seal } from "~/server/auth/seal";

export async function GET(req: NextRequest) {
	const cfg = authConfig();
	if (!cfg.configured || !cfg.clientId || !cfg.sessionSecret)
		return new NextResponse("Sign-in isn't configured for skywatch.", {
			status: 503,
		});

	const state = randomToken();
	const nonce = randomToken();
	const verifier = randomToken(48);
	const next = safeNext(req.nextUrl.searchParams.get("next"));

	const url = new URL(NAVAUTH.authorize);
	url.search = new URLSearchParams({
		response_type: "code",
		client_id: cfg.clientId,
		redirect_uri: callbackUrl(req.url),
		scope: "openid email",
		state,
		nonce,
		code_challenge: await pkceChallenge(verifier),
		code_challenge_method: "S256",
		resource: resourceFor(req.url),
	}).toString();

	const res = NextResponse.redirect(url);
	res.cookies.set(
		FLOW_COOKIE,
		await seal({ state, nonce, verifier, next }, cfg.sessionSecret, 600),
		{
			httpOnly: true,
			secure: req.nextUrl.protocol === "https:",
			sameSite: "lax",
			path: "/api/auth",
			maxAge: 600,
		},
	);
	return res;
}
