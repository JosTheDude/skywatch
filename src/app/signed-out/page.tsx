const MESSAGES: Record<string, { title: string; body: string }> = {
	denied: {
		title: "That account can’t open skywatch.",
		body: "You signed in with Hack Club Auth, but this email isn’t on skywatch’s allowlist.",
	},
	cancelled: {
		title: "Sign-in was cancelled.",
		body: "Nothing was shared with skywatch.",
	},
	expired: {
		title: "That sign-in link expired.",
		body: "Start again and finish within ten minutes.",
	},
	failed: {
		title: "Sign-in didn’t go through.",
		body: "Hack Club Auth didn’t confirm who you are. Try again in a moment.",
	},
};

export default async function SignedOut({
	searchParams,
}: {
	searchParams: Promise<{ reason?: string }>;
}) {
	const { reason } = await searchParams;
	const msg = (reason && MESSAGES[reason]) || {
		title: "You’re signed out.",
		body: "Sign in with Hack Club Auth to see your programs.",
	};
	return (
		<main className="bg-header min-h-screen px-5 py-16 sm:px-14">
			<p className="text-xl font-extrabold tracking-[-0.02em]">skywatch</p>
			<h1 className="mt-10 max-w-[680px] text-[clamp(2rem,4vw,3rem)] leading-[1.05] font-bold tracking-[-0.03em]">
				{msg.title}
			</h1>
			<p className="text-ink-2 mt-4 max-w-[62ch]">{msg.body}</p>
			<a
				className="bg-ink text-paper mt-8 inline-block rounded-full px-5 py-2.5 font-semibold transition-opacity hover:opacity-90"
				href="/api/auth/login"
			>
				Sign in with Hack Club Auth
			</a>
		</main>
	);
}
