import "~/styles/globals.css";

import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";

import { TRPCReactProvider } from "~/trpc/react";

export const metadata: Metadata = {
	title: "skywatch",
	description: "Every YSWS program you run, in one table.",
	icons: [{ rel: "icon", url: "/favicon.svg", type: "image/svg+xml" }],
	robots: { index: false, follow: false },
};

export const viewport: Viewport = {
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: "#f2a65a" },
		{ media: "(prefers-color-scheme: dark)", color: "#2a1c12" },
	],
	colorScheme: "light dark",
};

const schibsted = Schibsted_Grotesk({
	subsets: ["latin"],
	variable: "--font-schibsted",
});

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html className={schibsted.variable} lang="en">
			<body className="bg-ground text-ink min-h-screen font-sans">
				<TRPCReactProvider>{children}</TRPCReactProvider>
			</body>
		</html>
	);
}
