"use client";
/**
 * The Arabic module's frame: its own visual system (.ac-app), the reader's
 * text size, and the floating glass dock (screens 14, 25–28, 39–40).
 *
 * The dock switches like a native tab bar: the pill moves the moment a tab is
 * tapped (before the next page has arrived), the four tabs are prefetched in
 * full so the switch itself is instant, and on the dictionary the bar folds
 * into a home circle while the search circle opens into the field (screen 29).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

type Ic = (p: { on: boolean }) => ReactNode;
const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

/** House with a chimney; filled, the door stays open to the ground. */
const HomeIc: Ic = ({ on }) => on
  ? svg(<path stroke="none" fill="currentColor" d="M12 2.9 2.5 11.4a1 1 0 0 0 1.33 1.49L5 11.85V20a1.6 1.6 0 0 0 1.6 1.6H10v-5.8h4v5.8h3.4A1.6 1.6 0 0 0 19 20v-8.15l1.17 1.04a1 1 0 0 0 1.33-1.49L18.6 8.8V4.4a.6.6 0 0 0-.6-.6h-1.4a.6.6 0 0 0-.6.6v2.08z" />)
  : svg(<><path d="M3.2 11.9 12 4l8.8 7.9" /><path d="M17 6.6V4.6h1.7v3.6" /><path d="M5.6 10.2V20.4h12.8V10.2" /><path d="M10.2 20.4v-5.2h3.6v5.2" /></>);
const ChaptersIc: Ic = ({ on }) => svg(<g fill={on ? "currentColor" : "none"}><rect x="3.5" y="4" width="17" height="7" rx="2.2" /><rect x="3.5" y="13" width="17" height="7" rx="2.2" /></g>);
const BankIc: Ic = ({ on }) => svg(<><path d="M7.5 3.6h9" /><path d="M5.8 6.6h12.4" /><rect x="4" y="9.6" width="16" height="11" rx="2.6" fill={on ? "currentColor" : "none"} /></>);
const ProgressIc: Ic = ({ on }) => svg(<g fill={on ? "currentColor" : "none"}><rect x="3.4" y="12.6" width="4.4" height="7.8" rx="1.4" /><rect x="9.8" y="8.6" width="4.4" height="11.8" rx="1.4" /><rect x="16.2" y="4.2" width="4.4" height="16.2" rx="1.4" /></g>);
const SearchIc = () => svg(<><circle cx="10.6" cy="10.6" r="6.4" strokeWidth="2.1" /><path d="m15.4 15.4 5 5" strokeWidth="2.1" /></>);

const TABS: { href: string; label: string; Icon: Ic; match: (p: string) => boolean }[] = [
  { href: "/arabic", label: "Home", Icon: HomeIc, match: (p) => p === "/arabic" },
  { href: "/arabic/chapters", label: "Chapters", Icon: ChaptersIc, match: (p) => p.startsWith("/arabic/chapters") },
  { href: "/arabic/bank", label: "Word and grammar bank", Icon: BankIc, match: (p) => p.startsWith("/arabic/bank") },
  { href: "/arabic/progress", label: "Progress", Icon: ProgressIc, match: (p) => p.startsWith("/arabic/progress") },
];

const DICT = "/arabic/dictionary";
const DOCKED = (p: string) => p === "/arabic" || p.startsWith("/arabic/chapters") || p === "/arabic/bank" || p === "/arabic/progress" || p === DICT;

export default function Shell({ children, fontScale, lineHeight }: { children: ReactNode; fontScale: number; lineHeight: number }) {
  const path = usePathname() ?? "/arabic";
  // What was just tapped, shown at once; cleared when the page arrives.
  const [pending, setPending] = useState<number | "search" | null>(null);
  useEffect(() => { setPending(null); }, [path]);

  const current = TABS.findIndex((t) => t.match(path));
  const search = pending === "search" || (pending === null && path === DICT);
  const active = search ? -1 : typeof pending === "number" ? pending : current;

  return (
    <div className="ac-app" style={{ "--ar-scale": fontScale, "--ar-lh": lineHeight } as CSSProperties}>
      {children}
      {DOCKED(path) && (
        <nav className={`ac-dock${search ? " is-search" : ""}`} aria-label="Arabic">
          <div className="ac-dock__bar ac-glass">
            <span className="ac-dock__pill" style={{ "--i": Math.max(0, active), opacity: active < 0 ? 0 : 1 } as CSSProperties} aria-hidden="true">
              <i key={active} />
            </span>
            {TABS.map(({ href, label, Icon }, i) => (
              <Link key={href} href={href} prefetch className="ac-dock__item" aria-label={label} title={label}
                aria-current={active === i ? "page" : undefined} tabIndex={search && i > 0 ? -1 : undefined}
                onClick={() => { if (i !== active) setPending(i); }}>
                <Icon on={active === i} />
              </Link>
            ))}
          </div>
          <div className="ac-dock__search ac-glass">
            <span className="ac-dock__glyph"><SearchIc /></span>
            {!search && <Link href={DICT} prefetch className="ac-dock__hit" aria-label="Dictionary search" title="Dictionary" onClick={() => setPending("search")} />}
            <div id="ac-dock-field" className="ac-dock__field" />
          </div>
        </nav>
      )}
    </div>
  );
}
