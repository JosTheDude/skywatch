import "server-only";

const API = "https://api.airtable.com/v0";

export class AirtableError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
		this.name = "AirtableError";
	}
}

export type AirtableRecord = {
	id: string;
	createdTime: string;
	fields: Record<string, unknown>;
};

export type AirtableTable = {
	id: string;
	name: string;
	fields: { id: string; name: string; type: string }[];
};

type ListOptions = {
	filterByFormula?: string;
	fields?: string[];
	pageSize?: number;
	/** Stop paging after this many records. */
	maxRecords?: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createAirtable(pat: string) {
	async function request<T>(
		path: string,
		params?: URLSearchParams,
	): Promise<T> {
		const qs = params?.toString();
		const url = `${API}/${path}${qs ? `?${qs}` : ""}`;
		for (let attempt = 0; ; attempt++) {
			const res = await fetch(url, {
				headers: { Authorization: `Bearer ${pat}` },
			});
			// Airtable allows 5 requests per second per base; back off and retry.
			if (res.status === 429 && attempt < 3) {
				await sleep(1100 * (attempt + 1));
				continue;
			}
			if (!res.ok) {
				let detail = "";
				try {
					const body = (await res.json()) as {
						error?: { type?: string; message?: string } | string;
					};
					detail =
						typeof body.error === "string"
							? body.error
							: (body.error?.message ?? body.error?.type ?? "");
				} catch {
					// ignore unreadable bodies
				}
				const where = path.split("/").slice(0, 2).join("/");
				throw new AirtableError(
					res.status,
					`Airtable answered ${res.status} for ${where}${detail ? `: ${detail}` : ""}`,
				);
			}
			return (await res.json()) as T;
		}
	}

	async function listRecords(
		baseId: string,
		table: string,
		opts: ListOptions = {},
	): Promise<AirtableRecord[]> {
		const out: AirtableRecord[] = [];
		let offset: string | undefined;
		do {
			const params = new URLSearchParams();
			params.set("pageSize", String(opts.pageSize ?? 100));
			if (opts.filterByFormula)
				params.set("filterByFormula", opts.filterByFormula);
			for (const f of opts.fields ?? []) params.append("fields[]", f);
			if (offset) params.set("offset", offset);
			const page = await request<{
				records: AirtableRecord[];
				offset?: string;
			}>(`${baseId}/${encodeURIComponent(table)}`, params);
			out.push(...page.records);
			offset = page.offset;
		} while (offset && (!opts.maxRecords || out.length < opts.maxRecords));
		return opts.maxRecords ? out.slice(0, opts.maxRecords) : out;
	}

	function getRecord(baseId: string, table: string, recordId: string) {
		return request<AirtableRecord>(
			`${baseId}/${encodeURIComponent(table)}/${recordId}`,
		);
	}

	async function listTables(baseId: string): Promise<AirtableTable[]> {
		const res = await request<{ tables: AirtableTable[] }>(
			`meta/bases/${baseId}/tables`,
		);
		return res.tables;
	}

	return { listRecords, getRecord, listTables };
}

export type Airtable = ReturnType<typeof createAirtable>;
