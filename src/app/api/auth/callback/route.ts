import { createRemoteJWKSet, jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";

import {
	authConfig,
	callbackUrl,
	FLOW_COOKIE,
	NAVAUTH,
	resourceFor,
	SESSION_COOKIE,
	SESSION_DAYS,
	safeNext,
} from "~/server/auth/config";
import { seal, unseal } from "~/server/auth/seal";

const jwks = createRemoteJWKSet(new URL(NAVAUTH.jwks));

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

	if (params.get("iss") && params.get("iss") !== NAVAUTH.issuer)
		return signedOut(req, "failed");

	const resource = resourceFor(req.url);
	const tokenRes = await fetch(NAVAUTH.token, {
		method: "POST",
		headers: {
			"content-type": "application/x-www-form-urlencoded",
			accept: "application/json",
			authorization: `Basic ${btoa(`${encodeURIComponent(cfg.clientId)}:${encodeURIComponent(cfg.clientSecret)}`)}`,
		},
		body: new URLSearchParams({
			grant_type: "authorization_code",
			code,
			redirect_uri: callbackUrl(req.url),
			code_verifier: flow.verifier,
			resource,
		}),
	});
	if (!tokenRes.ok) {
		console.error("navauth token exchange failed", tokenRes.status);
		return signedOut(req, "failed");
	}
	const { id_token, access_token } = (await tokenRes.json()) as {
		id_token?: string;
		access_token?: string;
	};
	if (!id_token || !access_token) return signedOut(req, "failed");

	let email: string;
	try {
		// Who: the ID token (audience = our client ID, nonce from our flow cookie).
		const id = await jwtVerify(id_token, jwks, {
			issuer: NAVAUTH.issuer,
			audience: cfg.clientId,
			algorithms: ["EdDSA"],
		});
		if (id.payload.nonce !== flow.nonce) return signedOut(req, "failed");
		if (
			typeof id.payload.email !== "string" ||
			id.payload.email_verified !== true
		)
			return signedOut(req, "denied");
		// Allowed in: the access token for our own origin, carrying the Navauth role.
		const at = await jwtVerify(access_token, jwks, {
			issuer: NAVAUTH.issuer,
			audience: resource,
			algorithms: ["EdDSA"],
			typ: "at+jwt",
		});
		if (at.payload.sub !== id.payload.sub) return signedOut(req, "failed");
		email = id.payload.email.toLowerCase();
		if (at.payload[NAVAUTH.roleClaim] !== "admin")
			return signedOut(req, "denied");
	} catch (err) {
		console.error("navauth token rejected", err);
		return signedOut(req, "failed");
	}

	if (cfg.allowed.length && !cfg.allowed.includes(email))
		return signedOut(req, "denied");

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
