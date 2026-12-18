"use client";

import { ChevronDown, ExternalLink, Search, TriangleAlert } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

import type { Overview, Program } from "~/server/skywatch/types";
import { api } from "~/trpc/react";
import {
	count,
	day,
	daysSince,
	money,
	moneyExact,
	monthLabel,
	percent,
	weighted,
} from "./format";
import { CountUp, delay } from "./motion";
import { attention, inSegment, SEGMENTS, type Segment, STATUS } from "./status";

type Sort = "attention" | "queue" | "budget" | "ending" | "name";
const SORTS: { id: Sort; label: string }[] = [
	{ id: "attention", label: "Needs attention" },
	{ id: "queue", label: "Biggest queue" },
	{ id: "budget", label: "Budget used" },
	{ id: "ending", label: "Ending soonest" },
	{ id: "name", label: "Name" },
];

const used = (p: Program) =>
	p.budget > 0
		? p.trueSpend / p.budget
		: p.trueSpend > 0
			? Number.POSITIVE_INFINITY
			: 0;

function sorter(sort: Sort) {
	return (a: Program, b: Program) => {
		switch (sort) {
			case "queue":
				return (
					(b.queue?.pendingWeighted ?? -1) - (a.queue?.pendingWeighted ?? -1)
				);
			case "budget":
				return used(b) - used(a);
			case "ending":
				return (a.endDate ?? "9999").localeCompare(b.endDate ?? "9999");
			case "name":
				return a.name.localeCompare(b.name);
			default:
				return attention(b) - attention(a);
		}
	};
}

const DAY = 86_400_000;

/** Shared time axis for every row: earliest start to latest end, always including today. */
function useAxis(rows: Program[]) {
	return useMemo(() => {
		const now = Date.now();
		const dated = rows.filter((p) => p.startDate);
		let lo = Math.min(now, ...dated.map((p) => Date.parse(p.startDate ?? "")));
		let hi = Math.max(
			now,
			...dated.map((p) => Date.parse(p.endDate ?? p.startDate ?? "") + DAY),
		);
		if (!Number.isFinite(lo) || hi - lo < 60 * DAY) {
			lo = now - 45 * DAY;
			hi = now + 45 * DAY;
		}
		const pad = (hi - lo) * 0.04;
		lo -= pad;
		hi += pad;
		const pos = (ms: number) => ((ms - lo) / (hi - lo)) * 100;

		// Month ticks, thinned to at most six.
		const ticks: number[] = [];
		const d = new Date(lo);
		let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
		while (t < hi) {
			ticks.push(t);
			const n = new Date(t);
			t = Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1);
		}
		const step = Math.ceil(ticks.length / 6);
		return {
			pos,
			today: pos(now),
			ticks: ticks.filter((_, i) => i % step === 0),
		};
	}, [rows]);
}

export function ProgramTable({
	programs,
	warnings,
}: {
	programs: Program[];
	warnings: string[];
}) {
	const [segment, setSegment] = useState<Segment>(() =>
		programs.some((p) => inSegment(p, "live")) ? "live" : "all",
	);
	const [query, setQuery] = useState("");
	const [sort, setSort] = useState<Sort>("attention");
	const [open, setOpen] = useState<Set<string>>(() => new Set());

	const counts = useMemo(
		() =>
			Object.fromEntries(
				SEGMENTS.map((s) => [
					s.id,
					programs.filter((p) => inSegment(p, s.id)).length,
				]),
			) as Record<Segment, number>,
		[programs],
	);

	const rows = useMemo(() => {
		const q = query.trim().toLowerCase();
		return programs
			.filter((p) => inSegment(p, segment))
			.filter((p) => !q || p.name.toLowerCase().includes(q))
			.sort(sorter(sort));
	}, [programs, segment, query, sort]);

	const axis = useAxis(rows);
	const maxQueue = Math.max(
		1,
		...rows.map((p) => p.queue?.pendingWeighted ?? 0),
	);
	const toggle = (id: string) =>
		setOpen((s) => {
			const n = new Set(s);
			if (n.has(id)) n.delete(id);
			else n.add(id);
			return n;
		});

	const total = rows.reduce(
		(t, p) => ({
			// Programs left out of wp stay out of the wp totals.
			queue: t.queue + (p.wpExempt ? 0 : (p.queue?.pendingWeighted ?? 0)),
			approved: t.approved + (p.wpExempt ? 0 : p.weighted.total),
			// Exempt programs stay out of the money totals.
			spend: t.spend + (p.exempt ? 0 : p.trueSpend),
			budget: t.budget + (p.exempt ? 0 : p.budget),
			exempt: t.exempt + (p.exempt ? 1 : 0),
			wpExempt: t.wpExempt + (p.wpExempt ? 1 : 0),
		}),
		{ queue: 0, approved: 0, spend: 0, budget: 0, exempt: 0, wpExempt: 0 },
	);

	// Exempting updates the page straight away, then saves; a failed save puts it back.
	const utils = api.useUtils();
	const exemptMutation = api.dashboard.setExempt.useMutation({
		onMutate: async ({ programId, from = "budget", exempt }) => {
			await utils.dashboard.overview.cancel();
			const before = utils.dashboard.overview.getData({});
			utils.dashboard.overview.setData({}, (d) =>
				withExempt(d, programId, from, exempt),
			);
			return { before };
		},
		onError: (_e, _v, ctx) => {
			if (ctx?.before) utils.dashboard.overview.setData({}, ctx.before);
		},
	});
	const setExempt: OnExempt = (programId, from, exempt) =>
		exemptMutation.mutate({ programId, from, exempt });

	return (
		<section
			className="shadow-card bg-surface motion-safe:animate-rise mx-3 -mt-16 mb-12 overflow-hidden rounded-2xl sm:mx-6 lg:mx-10"
			style={delay(3, 60)}
		>
			<div className="border-line flex flex-wrap items-center gap-2 border-b px-4 py-3.5 sm:px-5">
				<fieldset className="bg-stone-bg flex rounded-[10px] border-0 p-[3px]">
					<legend className="sr-only">Show programs</legend>
					{SEGMENTS.map((s) => (
						<button
							aria-pressed={segment === s.id}
							className="text-ink-2 hover:text-ink aria-pressed:text-ink aria-pressed:bg-surface rounded-lg px-3 py-1.5 font-medium transition-colors aria-pressed:shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
							key={s.id}
							onClick={() => setSegment(s.id)}
							type="button"
						>
							{s.label}
							<span className="text-mute ml-1.5">{counts[s.id]}</span>
						</button>
					))}
				</fieldset>
				<label className="relative ml-auto w-full sm:w-60">
					<span className="sr-only">Search programs</span>
					<Search className="text-mute pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
					<input
						className="border-line placeholder:text-mute focus:border-apricot-deep bg-surface w-full rounded-[10px] border py-2 pr-3 pl-9 focus:outline-none"
						onChange={(e) => setQuery(e.target.value)}
						placeholder="Search programs"
						type="search"
						value={query}
					/>
				</label>
				<label className="border-line flex items-center gap-2 rounded-[10px] border px-3 py-2 font-medium">
					<span className="text-mute">Sort</span>
					<select
						className="bg-transparent font-medium focus:outline-none"
						onChange={(e) => setSort(e.target.value as Sort)}
						value={sort}
					>
						{SORTS.map((s) => (
							<option key={s.id} value={s.id}>
								{s.label}
							</option>
						))}
					</select>
				</label>
			</div>

			{exemptMutation.error && (
				<p className="border-line bg-tomato-bg text-tomato border-b px-5 py-2.5 text-sm">
					Couldn’t save that change: {exemptMutation.error.message}
				</p>
			)}
			{warnings.length > 0 && (
				<ul className="border-line bg-honey-bg/60 text-honey border-b px-5 py-2.5 text-sm">
					{warnings.map((w) => (
						<li className="flex items-start gap-2" key={w}>
							<TriangleAlert className="mt-0.5 size-4 shrink-0" />
							{w}
						</li>
					))}
				</ul>
			)}

			{rows.length === 0 ? (
				<div className="px-6 py-16 text-center">
					<p className="text-lg font-semibold">
						{query
							? `No programs match “${query}”.`
							: `No ${segment === "all" ? "" : `${segment} `}programs.`}
					</p>
					<p className="text-mute mt-1">
						{query ? (
							<button
								className="underline"
								onClick={() => setQuery("")}
								type="button"
							>
								Clear the search
							</button>
						) : programs.length === 0 ? (
							"Your author record has no current programs."
						) : (
							<button
								className="underline"
								onClick={() => setSegment("all")}
								type="button"
							>
								Show all programs
							</button>
						)}
					</p>
				</div>
			) : (
				<div className="overflow-x-auto">
					<table className="w-full min-w-[1120px] border-collapse text-sm">
						<thead>
							<tr className="border-line text-mute border-b text-left text-xs">
								<th className="py-2.5 pr-4 pl-5 font-semibold">Program</th>
								<th className="px-4 font-semibold">Status</th>
								<th className="w-[260px] px-4 font-semibold">
									<span className="sr-only">Run dates</span>
									<div
										aria-hidden
										className="relative h-4 w-[240px] font-medium"
									>
										{axis.ticks.map((t) => (
											<span
												className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
												key={t}
												style={{ left: `${axis.pos(t)}%` }}
											>
												{monthLabel(t)}
											</span>
										))}
									</div>
								</th>
								<th className="px-4 text-right font-semibold">In queue</th>
								<th className="px-4 text-right font-semibold">
									<abbr className="no-underline" title="weighted projects">
										Approved, wp
									</abbr>
								</th>
								<th className="px-4 font-semibold">Budget used</th>
								<th className="px-4 text-right font-semibold">Headroom</th>
								<th className="w-12 pr-4">
									<span className="sr-only">Details</span>
								</th>
							</tr>
						</thead>
						{/* Keyed by segment so switching tabs replays the entrance. */}
						<tbody key={segment}>
							{rows.map((p, i) => (
								<Row
									axis={axis}
									index={i}
									key={p.id}
									maxQueue={maxQueue}
									onExempt={setExempt}
									onToggle={() => toggle(p.id)}
									open={open.has(p.id)}
									p={p}
								/>
							))}
						</tbody>
						<tfoot>
							<tr className="bg-surface-2 font-bold">
								<td className="py-3.5 pr-4 pl-5">
									{count(rows.length)} program{rows.length === 1 ? "" : "s"}
									{total.exempt > 0 && (
										<span className="text-mute font-medium">
											{" "}
											· {count(total.exempt)} exempt
										</span>
									)}
									{total.wpExempt > 0 && (
										<span className="text-mute font-medium">
											{" "}
											· {count(total.wpExempt)} not in wp
										</span>
									)}
								</td>
								<td />
								<td />
								<td className="px-4 text-right">
									<CountUp format={weighted} value={total.queue} /> wp
								</td>
								<td className="px-4 text-right">
									<CountUp format={weighted} value={total.approved} /> wp
								</td>
								<td
									className="px-4"
									title={`${moneyExact(total.spend)} of ${moneyExact(total.budget)}${total.exempt ? ", exempt programs not counted" : ""}`}
								>
									<CountUp format={money} value={total.spend} /> of{" "}
									<CountUp format={money} value={total.budget} />
								</td>
								<td
									className={`px-4 text-right transition-colors ${total.budget - total.spend < 0 ? "text-tomato" : ""}`}
								>
									<CountUp format={money} value={total.budget - total.spend} />
								</td>
								<td />
							</tr>
						</tfoot>
					</table>
				</div>
			)}
		</section>
	);
}

function Row({
	p,
	open,
	onToggle,
	onExempt,
	axis,
	maxQueue,
	index,
}: {
	p: Program;
	open: boolean;
	onToggle: () => void;
	onExempt: OnExempt;
	axis: ReturnType<typeof useAxis>;
	maxQueue: number;
	index: number;
}) {
	const st = STATUS[p.status];
	const share = used(p);
	const over = p.overBudget;
	const detailId = `detail-${p.id}`;
	const start = p.startDate ? Date.parse(p.startDate) : null;
	const end = p.endDate ? Date.parse(p.endDate) + DAY : null;

	return (
		<Fragment>
			<tr
				className={`border-line hover:bg-wash motion-safe:animate-rise cursor-pointer transition-colors ${open ? "bg-wash" : "border-b"}`}
				onClick={onToggle}
				style={delay(index, 35)}
			>
				<td className="py-3 pr-4 pl-5">
					<div className="flex items-center gap-3">
						<Logo
							fallbackClass={
								over && p.status !== "ended" ? "bg-tomato" : st.avatar
							}
							name={p.name}
							src={p.iconUrl}
						/>
						<div>
							<button
								aria-controls={detailId}
								aria-expanded={open}
								className="text-left text-[15px] font-semibold hover:underline"
								onClick={(e) => {
									e.stopPropagation();
									onToggle();
								}}
								type="button"
							>
								{p.name}
							</button>
							<div className="text-mute text-xs">
								{p.startDate
									? `${day(p.startDate)} – ${p.endDate ? day(p.endDate) : "open"}`
									: "No dates set"}
							</div>
						</div>
					</div>
				</td>
				<td className="px-4">
					<div className="flex flex-wrap gap-1.5">
						<Pill className={st.pill}>{st.label}</Pill>
						{over && (
							<Pill className="bg-tomato-bg text-tomato">Over budget</Pill>
						)}
						{p.exempt && <Pill className="bg-stone-bg text-stone">Exempt</Pill>}
						{p.wpExempt && (
							<Pill className="bg-stone-bg text-stone">Not in wp</Pill>
						)}
					</div>
				</td>
				<td className="px-4">
					<div
						aria-label={
							p.startDate
								? `Runs ${day(p.startDate)} to ${p.endDate ? day(p.endDate) : "no end date"}`
								: "No dates set"
						}
						className="relative h-6 w-[240px]"
						role="img"
					>
						{start !== null && (
							<span
								className={`ease-out-expo motion-safe:animate-grow absolute top-[8px] h-2 origin-left rounded transition-colors duration-500 ${p.status === "upcoming" ? "bg-sky-bg outline-sky outline-[1.5px] outline-dashed" : over && p.status !== "ended" ? "bg-tomato" : st.bar}`}
								style={{
									...delay(index + 2, 35),
									left: `${axis.pos(start)}%`,
									width: `${Math.max(1.5, axis.pos(end ?? start + DAY) - axis.pos(start))}%`,
								}}
							/>
						)}
						<span
							aria-hidden
							className="border-ink absolute -top-3.5 -bottom-3.5 border-l-[1.5px] border-dashed"
							style={{ left: `${axis.today}%` }}
						/>
					</div>
				</td>
				<td
					className={`px-4 text-right transition-opacity duration-300 ${p.wpExempt ? "opacity-55" : ""}`}
					title={p.wpExempt ? "Not counted in your wp totals" : undefined}
				>
					{p.queue ? (
						p.queue.error ? (
							<span
								className="text-tomato inline-flex items-center gap-1"
								title={p.queue.error}
							>
								<TriangleAlert className="size-4" /> Unreadable
							</span>
						) : (
							<div
								title={`${count(p.queue.pendingCount)} submissions waiting for review`}
							>
								<span className="text-base font-bold">
									{weighted(p.queue.pendingWeighted)}
								</span>
								<span className="text-mute ml-1 text-xs">wp</span>
								<div className="bg-stone-bg mt-1 ml-auto h-1 w-[90px] rounded-sm">
									<div
										className="bg-ink ease-out-expo motion-safe:animate-grow h-full origin-left rounded-sm transition-[width] duration-700"
										style={{
											...delay(index + 2, 35),
											width: `${(p.queue.pendingWeighted / maxQueue) * 100}%`,
										}}
									/>
								</div>
							</div>
						)
					) : (
						<span
							className="text-mute"
							title="No queue base configured in SKYWATCH_QUEUES"
						>
							—
						</span>
					)}
				</td>
				<td
					className={`px-4 text-right transition-opacity duration-300 ${p.wpExempt ? "opacity-55" : ""}`}
					title={p.wpExempt ? "Not counted in your wp totals" : undefined}
				>
					<div className="font-semibold">{weighted(p.weighted.total)}</div>
					<div className="text-mute text-xs">
						{p.weighted.thisMonth > 0
							? `+${weighted(p.weighted.thisMonth)} this month`
							: "none this month"}
					</div>
				</td>
				<td className="px-4">
					<div
						className={`w-[190px] transition-opacity duration-300 ${p.exempt ? "opacity-55" : ""}`}
						title={`${moneyExact(p.trueSpend)} of ${moneyExact(p.budget)}${p.exempt ? ", exempt: not in your totals" : ""}`}
					>
						<div className="bg-stone-bg h-2 rounded">
							<div
								className={`ease-out-expo motion-safe:animate-grow h-full origin-left rounded transition-[width,background-color] duration-700 ${p.exempt ? "bg-stone-bar" : over ? "bg-tomato" : p.status === "ended" ? STATUS.ended.bar : share > 0.85 ? "bg-honey-bar" : "bg-sage-bar"}`}
								style={{
									...delay(index + 3, 35),
									width: `${Math.min(1, share) * 100}%`,
								}}
							/>
						</div>
						<div className="text-mute mt-1.5 flex justify-between text-xs">
							<span>
								{money(p.trueSpend)} of {money(p.budget)}
							</span>
							<span className={over ? "text-tomato font-bold" : ""}>
								{p.exempt
									? "not counted"
									: Number.isFinite(share)
										? percent(share)
										: "—"}
							</span>
						</div>
					</div>
				</td>
				<td
					className={`px-4 text-right font-medium transition-colors ${p.exempt ? "text-mute" : p.headroom < 0 ? "text-tomato font-bold" : ""}`}
				>
					{money(p.headroom)}
				</td>
				<td className="pr-4 text-right">
					<ChevronDown
						aria-hidden
						className={`text-mute ease-out-expo ml-auto size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
					/>
				</td>
			</tr>
			<tr className={open ? "border-line bg-wash border-b" : ""} id={detailId}>
				<td className="p-0" colSpan={8}>
					<div
						className="ease-out-expo grid transition-[grid-template-rows] duration-300"
						style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
					>
						<div
							className={`overflow-hidden transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
						>
							<Detail hidden={!open} onExempt={onExempt} p={p} />
						</div>
					</div>
				</td>
			</tr>
		</Fragment>
	);
}

function Detail({
	p,
	hidden,
	onExempt,
}: {
	p: Program;
	hidden: boolean;
	onExempt: OnExempt;
}) {
	const q = p.queue;
	const facts: [string, string][] = [];
	if (q && !q.error) {
		facts.push(["Waiting for review", `${count(q.pendingCount)} submissions`]);
		facts.push([
			"Oldest waiting",
			q.oldestPendingAt ? plural(daysSince(q.oldestPendingAt), "day") : "—",
		]);
		if (q.errorCount) facts.push(["Stuck on an error", count(q.errorCount)]);
	}
	facts.push(["Approved this month", `${weighted(p.weighted.thisMonth)} wp`]);
	facts.push(["Last 7 days", `${weighted(p.weighted.last7Days)} wp`]);
	facts.push(["Unique shippers", count(p.uniqueShippers)]);
	facts.push([
		"NPS",
		p.nps === null ? "—" : `${p.nps > 0 ? "+" : ""}${count(p.nps)}`,
	]);
	facts.push(["Budget rate", `${moneyExact(p.budgetPerHour)} / hour`]);

	const links: [string, string | null][] = [
		["Program in Airtable", p.links.airtable],
		["Queue base", q ? `https://airtable.com/${q.baseId}` : null],
		["HCB", p.links.hcb],
		["True spend", p.links.trueSpend],
		["Website", p.links.website],
	];

	return (
		<div
			className="flex flex-wrap items-center gap-x-8 gap-y-4 py-4 pr-5 pl-[64px]"
			// keep collapsed content out of the tab order
			inert={hidden}
		>
			{q?.error && (
				<p className="text-tomato w-full">
					Couldn’t read this program’s queue: {q.error}
				</p>
			)}
			{!q && (
				<p className="text-mute w-full">
					No queue base configured. Add “{p.name}” to SKYWATCH_QUEUES to see its
					review queue.
				</p>
			)}
			<dl className="text-ink-2 flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
				{facts.map(([k, v]) => (
					<div key={k}>
						<dt>{k}</dt>
						<dd className="text-ink text-[15px] font-semibold">{v}</dd>
					</div>
				))}
			</dl>
			<div className="ml-auto flex flex-wrap items-center gap-2">
				<ExemptSwitch
					exempt={p.exempt}
					label="Count in my budget"
					offTitle="Exempt: left out of your budget totals and never flagged over budget"
					onChange={(v) => onExempt(p.id, "budget", v)}
					onTitle="Counted in your budget totals"
				/>
				<ExemptSwitch
					exempt={p.wpExempt}
					label="Count in my wp"
					offTitle="Left out of your queue, approved and payout wp totals"
					onChange={(v) => onExempt(p.id, "wp", v)}
					onTitle="Counted in your wp totals"
				/>
				{links
					.filter((l): l is [string, string] => !!l[1])
					.map(([label, href]) => (
						<a
							className="border-line hover:border-ink/30 bg-surface inline-flex items-center gap-1.5 rounded-[9px] border px-3 py-1.5 text-[13px] font-semibold transition-colors"
							href={href}
							key={label}
							onClick={(e) => e.stopPropagation()}
							rel="noreferrer"
							target="_blank"
						>
							{label}
							<ExternalLink className="size-3.5" />
						</a>
					))}
			</div>
		</div>
	);
}

/** Program logo on a light tile (logos assume a light page); the initial if it won't load. */
function Logo({
	src,
	name,
	fallbackClass,
}: {
	src: string | null;
	name: string;
	fallbackClass: string;
}) {
	const [failed, setFailed] = useState(false);
	if (src && !failed)
		return (
			// biome-ignore lint/performance/noImgElement: remote icons from program sites; next/image needs a loader on Workers
			<img
				alt=""
				className="ring-line motion-safe:animate-fade size-8 shrink-0 rounded-[9px] bg-white object-contain p-[3px] ring-1"
				decoding="async"
				loading="lazy"
				onError={() => setFailed(true)}
				referrerPolicy="no-referrer"
				src={src}
			/>
		);
	return (
		<span
			aria-hidden
			className={`grid size-8 shrink-0 place-items-center rounded-[9px] font-bold text-white transition-colors duration-500 ${fallbackClass}`}
		>
			{name.slice(0, 1).toUpperCase()}
		</span>
	);
}

type OnExempt = (
	programId: string,
	from: "budget" | "wp",
	exempt: boolean,
) => void;

/** "Count in my …" switch. Off means exempt. */
function ExemptSwitch({
	exempt,
	label,
	onTitle,
	offTitle,
	onChange,
}: {
	exempt: boolean;
	label: string;
	onTitle: string;
	offTitle: string;
	onChange: (exempt: boolean) => void;
}) {
	return (
		<button
			aria-checked={!exempt}
			className="hover:bg-ink/5 mr-2 inline-flex items-center gap-2.5 rounded-[9px] px-2 py-1.5 text-[13px] font-semibold transition-colors"
			onClick={(e) => {
				e.stopPropagation();
				onChange(!exempt);
			}}
			role="switch"
			title={exempt ? offTitle : onTitle}
			type="button"
		>
			<span
				aria-hidden
				className={`relative h-5 w-9 rounded-full transition-colors duration-300 ${exempt ? "bg-stone-bar" : "bg-sage-bar"}`}
			>
				<span
					className={`ease-out-expo bg-surface absolute top-0.5 left-0.5 size-4 rounded-full shadow-sm transition-transform duration-300 ${exempt ? "" : "translate-x-4"}`}
				/>
			</span>
			{label}
		</button>
	);
}

function withExempt(
	data: Overview | undefined,
	programId: string,
	from: "budget" | "wp",
	exempt: boolean,
): Overview | undefined {
	if (!data) return data;
	return {
		...data,
		programs: data.programs.map((p) =>
			p.id !== programId
				? p
				: from === "wp"
					? { ...p, wpExempt: exempt }
					: {
							...p,
							exempt,
							overBudget: !exempt && p.trueSpend > p.budget + 0.005,
						},
		),
	};
}

function Pill({
	className,
	children,
}: {
	className: string;
	children: React.ReactNode;
}) {
	return (
		<span
			className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap before:size-1.5 before:rounded-full before:bg-current ${className}`}
		>
			{children}
		</span>
	);
}

function plural(n: number, word: string) {
	return `${count(n)} ${word}${n === 1 ? "" : "s"}`;
}
