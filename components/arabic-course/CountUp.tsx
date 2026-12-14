"use client";
/**
 * A number that counts up once when it first appears, as the reference's results
 * tiles do (56% → 99% → 100% over about a second). Ease-out, no overshoot.
 */
import { useEffect, useState } from "react";

export default function CountUp({ to, decimals = 0, suffix = "", ms = 900 }: { to: number; decimals?: number; suffix?: string; ms?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const instant = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = instant ? 1 : Math.min(1, (t - t0) / ms);
      setV(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <>{v.toFixed(decimals)}{suffix}</>;
}
