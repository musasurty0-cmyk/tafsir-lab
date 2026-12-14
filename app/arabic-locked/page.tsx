/**
 * The Arabic course's password screen. The proxy rewrites /arabic/* here (the
 * address bar keeps the course URL) until the gate cookie is set; see
 * lib/arabic-course/gate.ts.
 */
import type { Metadata } from "next";
import ArabicGate from "@/components/arabic-course/ArabicGate";
import "./gate.css";

export const metadata: Metadata = {
  title: "Arabic · TafsirLab",
  robots: { index: false, follow: false },
};

export default function ArabicLocked() {
  return <ArabicGate />;
}
