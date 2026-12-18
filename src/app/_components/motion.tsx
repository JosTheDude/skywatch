"use client";

import { useEffect, useRef, useState } from "react";

const reduced = () =>
	typeof window !== "undefined" &&
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Counts from the previous value to the new one, easing out, so refreshed or
 * re-totalled figures visibly settle. First paint shows the real value (the
 * server rendered it); less-motion viewers always get the value straight away.
 */
export function useCountUp(value: number, duration = 900) {
	const [shown, setShown] = useState(value);
	const from = useRef(value);

	useEffect(() => {
		const start = from.current;
		from.current = value;
		if (reduced() || start === value) {
			setShown(value);
			return;
		}
		let raf = 0;
		const t0 = performance.now();
		const tick = (t: number) => {
			const k = Math.min(1, (t - t0) / duration);
			const eased = 1 - 2 ** (-10 * k);
			setShown(k >= 1 ? value : start + (value - start) * eased);
			if (k < 1) raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [value, duration]);

	return shown;
}

export function CountUp({
	value,
	format,
}: {
	value: number;
	format: (n: number) => string;
}) {
	const n = useCountUp(value);
	return <>{format(n)}</>;
}

/** Inline style for a staggered entrance: `delay(i)` → animation-delay. */
export const delay = (i: number, step = 45) => ({
	animationDelay: `${i * step}ms`,
});
