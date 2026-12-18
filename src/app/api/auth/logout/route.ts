import { type NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE } from "~/server/auth/config";

export function POST(req: NextRequest) {
	const res = NextResponse.redirect(new URL("/signed-out", req.url), 303);
	res.cookies.delete(SESSION_COOKIE);
	return res;
}
