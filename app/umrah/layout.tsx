import type { Metadata } from "next";
import "./umrah.css";

/* Public: a planner anyone may use. Nothing is booked and nothing leaves the browser. */
export const metadata: Metadata = {
  title: "Plan your ʿumrah · Tafsir Lab",
  description: "London to Madinah, the train to Makkah, and home: find the cheapest days on Skyscanner, write in the prices you see, and see the whole trip add up.",
};

export default function UmrahLayout({ children }: { children: React.ReactNode }) {
  return children;
}
