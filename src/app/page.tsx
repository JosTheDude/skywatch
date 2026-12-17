import { Suspense } from "react";

import { api, HydrateClient } from "~/trpc/server";
import { OverviewScreen, OverviewSkeleton } from "./_components/overview";

export const dynamic = "force-dynamic";

export default function Home() {
	void api.dashboard.overview.prefetch({});

	return (
		<HydrateClient>
			<Suspense fallback={<OverviewSkeleton />}>
				<OverviewScreen />
			</Suspense>
		</HydrateClient>
	);
}
