"use client";

export default function ErrorPage({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	return (
		<main className="bg-apricot min-h-screen px-5 py-16 sm:px-14">
			<p className="text-xl font-extrabold tracking-[-0.02em]">skywatch</p>
			<h1 className="mt-10 max-w-[680px] text-[clamp(2rem,4vw,3rem)] leading-[1.05] font-bold tracking-[-0.03em]">
				Couldn’t load your programs from Airtable.
			</h1>
			<p className="text-ink-2 mt-4 max-w-[62ch]">
				{error.message || "Something went wrong while reading Airtable."} Check
				that AIRTABLE_PAT has the data.records:read and schema.bases:read scopes
				and access to the Unified YSWS Projects DB, and that SKYWATCH_AUTHOR_ID
				is your YSWS Authors record.
			</p>
			<button
				className="bg-ink mt-8 rounded-full px-5 py-2.5 font-semibold text-[#fff3e6] transition-opacity hover:opacity-90"
				onClick={reset}
				type="button"
			>
				Try again
			</button>
		</main>
	);
}
