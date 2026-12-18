import { createRemoteJWKSet, jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";

import {
	authConfig,
	callbackUrl,
	FLOW_COOKIE,
	HCA,
	SESSION_COOKIE,
	SESSION_DAYS,
	safeNext,
} from "~/server/auth/config";
import { seal, unseal } from "~/server/auth/seal";

const jwks = createRemoteJWKSet(new URL(HCA.jwks));

function signedOut(req: NextRequest, reason: string) {
	const url = new URL("/signed-out", req.url);
	url.searchParams.set("reason", reason);
	const res = NextResponse.redirect(url);
	res.cookies.delete({ name: FLOW_COOKIE, path: "/api/auth" });
	return res;
}

export async function GET(req: NextRequest) {
	const cfg = authConfig();
	if (
		!cfg.configured ||
		!cfg.clientId ||
		!cfg.clientSecret ||
		!cfg.sessionSecret
	)
		return new NextResponse("Sign-in isn't configured for skywatch.", {
			status: 503,
		});

	const params = req.nextUrl.searchParams;
	if (params.get("error")) return signedOut(req, "cancelled");

	const flow = await unseal<{
		state: string;
		nonce: string;
		verifier: string;
		next: string;
	}>(req.cookies.get(FLOW_COOKIE)?.value, cfg.sessionSecret);
	const code = params.get("code");
	if (!flow || !code || params.get("state") !== flow.state)
		return signedOut(req, "expired");

	const tokenRes = await fetch(HCA.token, {
		method: "POST",
		headers: {
			"content-type": "application/x-www-form-urlencoded",
			accept: "application/json",
		},
		body: new URLSearchParams({
			grant_type: "authorization_code",
			code,
			redirect_uri: callbackUrl(req.url),
			client_id: cfg.clientId,
			client_secret: cfg.clientSecret,
			code_verifier: flow.verifier,
		}),
	});
	if (!tokenRes.ok) {
		console.error("hack club auth token exchange failed", tokenRes.status);
		return signedOut(req, "failed");
	}
	const { id_token } = (await tokenRes.json()) as { id_token?: string };
	if (!id_token) return signedOut(req, "failed");

	let email: string;
	try {
		const { payload } = await jwtVerify(id_token, jwks, {
			issuer: HCA.issuer,
			audience: cfg.clientId,
			algorithms: ["RS256"],
		});
		if (payload.nonce !== flow.nonce) return signedOut(req, "failed");
		if (typeof payload.email !== "string" || payload.email_verified === false)
			return signedOut(req, "denied");
		email = payload.email.toLowerCase();
	} catch (err) {
		console.error("hack club auth id token rejected", err);
		return signedOut(req, "failed");
	}

	if (!cfg.allowed.includes(email)) return signedOut(req, "denied");

	const res = NextResponse.redirect(new URL(safeNext(flow.next), req.url));
	res.cookies.delete({ name: FLOW_COOKIE, path: "/api/auth" });
	res.cookies.set(
		SESSION_COOKIE,
		await seal({ email }, cfg.sessionSecret, SESSION_DAYS * 86_400),
		{
			httpOnly: true,
			secure: req.nextUrl.protocol === "https:",
			sameSite: "lax",
			path: "/",
			maxAge: SESSION_DAYS * 86_400,
		},
	);
	return res;
}
