import { type NextRequest, NextResponse } from "next/server";

import { authConfig, SESSION_COOKIE } from "~/server/auth/config";
import { unseal } from "~/server/auth/seal";

export async function middleware(req: NextRequest) {
	const cfg = authConfig();
	if (cfg.bypass) return NextResponse.next();

	const isApi = req.nextUrl.pathname.startsWith("/api/");
	if (!cfg.configured || !cfg.sessionSecret) {
		return new NextResponse("Sign-in isn't configured for skywatch.", {
			status: 503,
		});
	}

	const session = await unseal<{ email: string }>(
		req.cookies.get(SESSION_COOKIE)?.value,
		cfg.sessionSecret,
	);
	if (session && (!cfg.allowed.length || cfg.allowed.includes(session.email)))
		return NextResponse.next();

	if (isApi)
		return NextResponse.json({ error: "Sign in first." }, { status: 401 });
	const login = new URL("/api/auth/login", req.url);
	login.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
	return NextResponse.redirect(login);
}

export const config = {
	// Everything except sign-in itself, the cron route (checks its own secret), the
	// signed-out page and static files.
	matcher: [
		"/((?!api/auth/|api/cron/|signed-out|_next/static|_next/image|favicon\\.svg).*)",
	],
};
