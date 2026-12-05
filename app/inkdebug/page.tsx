"use client";
/**
 * /inkdebug: switches the pen diagnostics panel (components/workspace/InkDebug)
 * on or off in this browser. Public, harmless: it only sets a localStorage flag.
 */
import { useEffect, useState } from "react";
import { INK_DEBUG_KEY } from "@/components/workspace/InkDebug";

export default function InkDebugToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    try { setOn(localStorage.getItem(INK_DEBUG_KEY) === "1"); } catch { setOn(false); }
  }, []);
  const flip = () => {
    const next = !on;
    try { if (next) localStorage.setItem(INK_DEBUG_KEY, "1"); else localStorage.removeItem(INK_DEBUG_KEY); } catch { /* private mode */ }
    setOn(next);
  };
  return (
    <main style={{ maxWidth: 520, margin: "80px auto", padding: "0 20px", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", color: "var(--ink)" }}>
      <h1 style={{ fontSize: 34, letterSpacing: "-0.03em", margin: 0 }}>Pen diagnostics.</h1>
      <p style={{ fontSize: 17, color: "var(--ink-3)", lineHeight: 1.5 }}>
        {on === null ? " " : on
          ? "On in this browser. Open your page, write until the pen stops, then take a screenshot of the panel in the bottom-left corner."
          : "Off. Switching it on shows a small panel listing what the page receives from the pen."}
      </p>
      <button onClick={flip} style={{ marginTop: 12, minHeight: 44, padding: "0 22px", borderRadius: 12, border: 0, background: "var(--accent)", color: "#fff", fontSize: 16, fontWeight: 600 }}>
        {on ? "Turn off" : "Turn on"}
      </button>
    </main>
  );
}
