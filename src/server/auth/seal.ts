/**
 * Small signed-and-expiring cookie values, using Web Crypto HMAC-SHA256 so it
 * runs in middleware, route handlers and the Workers runtime alike.
 */
const enc = new TextEncoder();
const dec = new TextDecoder();

function b64url(bytes: Uint8Array) {
	let s = "";
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string) {
	const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
	return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function key(secret: string) {
	return crypto.subtle.importKey(
		"raw",
		enc.encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign", "verify"],
	);
}

export async function seal(
	payload: Record<string, unknown>,
	secret: string,
	ttlSeconds: number,
) {
	const body = b64url(
		enc.encode(
			JSON.stringify({
				...payload,
				exp: Math.floor(Date.now() / 1000) + ttlSeconds,
			}),
		),
	);
	const sig = new Uint8Array(
		await crypto.subtle.sign("HMAC", await key(secret), enc.encode(body)),
	);
	return `${body}.${b64url(sig)}`;
}

export async function unseal<T extends Record<string, unknown>>(
	value: string | undefined,
	secret: string,
): Promise<T | null> {
	if (!value) return null;
	const [body, sig] = value.split(".");
	if (!body || !sig) return null;
	try {
		const ok = await crypto.subtle.verify(
			"HMAC",
			await key(secret),
			fromB64url(sig),
			enc.encode(body),
		);
		if (!ok) return null;
		const data = JSON.parse(dec.decode(fromB64url(body))) as T & {
			exp?: number;
		};
		if (typeof data.exp !== "number" || data.exp < Date.now() / 1000)
			return null;
		return data;
	} catch {
		return null;
	}
}

export function randomToken(bytes = 32) {
	return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function pkceChallenge(verifier: string) {
	const digest = await crypto.subtle.digest("SHA-256", enc.encode(verifier));
	return b64url(new Uint8Array(digest));
}
