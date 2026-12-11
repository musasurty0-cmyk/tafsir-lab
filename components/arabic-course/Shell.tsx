"use client";
/**
 * The Arabic module's frame: its own visual system (.ar-app), the reader's
 * text size, and the floating dock on the four main places.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Rows2, GalleryVerticalEnd, ChartNoAxesColumn, Search } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

const TABS = [
  { href: "/arabic", label: "Home", Icon: House, match: (p: string) => p === "/arabic" },
  { href: "/arabic/chapters", label: "Chapters", Icon: Rows2, match: (p: string) => p.startsWith("/arabic/chapters") },
  { href: "/arabic/bank", label: "Word and grammar bank", Icon: GalleryVerticalEnd, match: (p: string) => p.startsWith("/arabic/bank") },
  { href: "/arabic/progress", label: "Progress", Icon: ChartNoAxesColumn, match: (p: string) => p.startsWith("/arabic/progress") },
];

const DOCKED = (p: string) => p === "/arabic" || p.startsWith("/arabic/chapters") || p === "/arabic/bank" || p === "/arabic/progress";

export default function Shell({ children, fontScale, lineHeight }: { children: ReactNode; fontScale: number; lineHeight: number }) {
  const path = usePathname() ?? "/arabic";
  return (
    <div className="ar-app" style={{ "--ar-scale": fontScale, "--ar-lh": lineHeight } as CSSProperties}>
      {children}
      {DOCKED(path) && (
        <nav className="ar-dock" aria-label="Arabic">
          <div className="ar-dock__bar">
            {TABS.map(({ href, label, Icon, match }) => (
              <Link key={href} href={href} className="ar-dock__item" aria-label={label} title={label} aria-current={match(path) ? "page" : undefined}><Icon /></Link>
            ))}
          </div>
          <Link href="/arabic/dictionary" className="ar-dock__search" aria-label="Dictionary search" title="Dictionary"><Search /></Link>
        </nav>
      )}
    </div>
  );
}
