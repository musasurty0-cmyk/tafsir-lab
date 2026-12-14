"use client";
/**
 * The Arabic module's frame: its own visual system (.ac-app), the reader's
 * text size, and the floating glass dock (screens 14, 25–28, 39–40).
 *
 * The dock switches like a native tab bar: the pill moves the moment a tab is
 * tapped (before the next page has arrived), the four tabs are prefetched in
 * full so the switch itself is instant, and on the dictionary the bar folds
 * into a home circle while the search circle opens into the field (screen 29).
 *
 * Touching the bar lifts the pill into a clear glass lens (measured from the
 * reference recording: about 92×71 over a 75×52 pill, so it spills past the
 * bar's edges, which swell a few px while held). The lens magnifies the icon
 * under it, fringes colour at its edges like real glass, stretches with the
 * speed of the finger, and springs into the nearest slot on release. A tap
 * shows the same lens flying to the tapped tab before it settles. A tab switch is instant, as in a native tab bar (the old page goes
 * on tap, the new one fades in); anything opened from a page slides in from the
 * right and back out the same way. Transforms and opacity only, so it holds the
 * frame rate on a phone. The dock itself never moves.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, ViewTransition, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react";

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

/**
 * Every press in the course is elastic: whatever you touch sinks a little
 * (more for small controls, less for wide cards) and springs back with an
 * overshoot when you let go. Driven by the Web Animations API on the `scale`
 * property, so it composes with any transform a component already uses and
 * never fights its CSS transitions. A tap too quick to see still gets the
 * full squeeze-and-rebound.
 */
const PRESSABLE = 'button:not([disabled]), a[href], summary, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], label.ac-select, label.ac-switch';
function useElasticPress() {
  useEffect(() => {
    const root = document.querySelector(".ac-app");
    if (!root) return;
    const css = getComputedStyle(root as HTMLElement);
    const spring = css.getPropertyValue("--spring").trim() || "cubic-bezier(.34,1.56,.64,1)";
    const d = css.getPropertyValue("--spring-d").trim();       // the browser may hand back "0.777s"
    const springMs = (d.endsWith("ms") ? parseFloat(d) : parseFloat(d) * 1000) || 520;
    const PRESS_MS = 110;

    const target = (start: EventTarget | null): HTMLElement | SVGElement | null => {
      const el = (start as Element | null)?.closest?.(PRESSABLE) as HTMLElement | null;
      if (!el || !root.contains(el) || el.closest(".ac-sheet__handle")) return null;
      if (el.matches(".ac-dock__hit")) return el.parentElement;              // the whole search circle
      if (el.matches(".ac-dock__item")) return null;                          // the dock's lens is its own press
      return el;
    };
    const depth = (el: Element) => {
      const r = el.getBoundingClientRect(); const m = Math.max(r.width, r.height);
      return m <= 64 ? 0.86 : m <= 140 ? 0.93 : m <= 320 ? 0.965 : 0.982;
    };
    let held: { el: HTMLElement | SVGElement; t: number; s: number; anim: Animation } | null = null;
    const scaleNow = (el: Element) => { const v = parseFloat(getComputedStyle(el).scale); return Number.isFinite(v) ? v : 1; };

    const press = (el: HTMLElement | SVGElement) => {
      release();
      const s = depth(el);
      const anim = el.animate([{ scale: String(scaleNow(el)) }, { scale: String(s) }], { duration: PRESS_MS, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" });
      held = { el, t: performance.now(), s, anim };
    };
    const release = () => {
      if (!held) return;
      const { el, t, s, anim } = held; held = null;
      const from = scaleNow(el);
      anim.cancel();
      const left = Math.max(0, PRESS_MS - (performance.now() - t));
      // finish the squeeze if the tap was quicker than it, then spring home
      const frames: Keyframe[] = left > 0
        ? [{ scale: String(from), easing: "cubic-bezier(.2,.8,.3,1)" }, { scale: String(s), offset: left / (left + springMs), easing: spring }, { scale: "1" }]
        : [{ scale: String(from), easing: spring }, { scale: "1" }];
      el.animate(frames, { duration: left + springMs });
    };

    const onDown = (e: PointerEvent) => { if (e.button !== 0) return; const el = target(e.target); if (el) press(el); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const el = target(document.activeElement); if (!el) return;
      press(el); setTimeout(release, 0);
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerup", release, { passive: true });
    document.addEventListener("pointercancel", release, { passive: true });
    window.addEventListener("blur", release);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
}

const DICT = "/arabic/dictionary";
const DOCKED = (p: string) => p === "/arabic" || p.startsWith("/arabic/chapters") || p === "/arabic/bank" || p === "/arabic/progress" || p === DICT;

export default function Shell({ children, fontScale, lineHeight }: { children: ReactNode; fontScale: number; lineHeight: number }) {
  const path = usePathname() ?? "/arabic";
  // What was just tapped, shown at once; cleared when the page arrives.
  const [pending, setPending] = useState<number | "search" | null>(null);
  useEffect(() => { setPending(null); }, [path]);

  useElasticPress();

  const current = TABS.findIndex((t) => t.match(path));
  const search = pending === "search" || (pending === null && path === DICT);
  const active = search ? -1 : typeof pending === "number" ? pending : current;

  // ── drag the pill across the bar ──
  const router = useRouter();

  // ── the old page leaves the moment you choose, not when the next one arrives ──
  type Dir = "tab-left" | "tab-right";
  const [leaving, setLeaving] = useState<{ from: string; dir: Dir; to: string } | null>(null);
  useEffect(() => { setLeaving(null); }, [path]);
  useEffect(() => {                                   // never strand a blank page if a navigation dies
    if (!leaving) return;
    const t = setTimeout(() => setLeaving(null), 6000);
    return () => clearTimeout(t);
  }, [leaving]);
  const dirTo = (i: number): Dir => (i > (active < 0 ? 0 : active) ? "tab-right" : "tab-left");
  const leave = (to: string, dir: Dir) => { if (to !== path) setLeaving({ from: path, dir, to }); };
  // start fetching on touch-down: a tap's own 100 ms or so is a head start on the network
  const warm = (href: string) => { try { router.prefetch(href); } catch { /* prefetch is best-effort */ } };
  useEffect(() => {                                   // back from the background: refresh the tabs once
    const on = () => { if (document.visibilityState === "visible") [...TABS.map((t) => t.href), DICT].forEach(warm); };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const bar = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x0: number; left: number; width: number; moved: boolean; id: number; lx: number; lt: number } | null>(null);
  const swallow = useRef(false);
  // the lens: centre in px from the bar's left edge, whether it follows the finger, and its stretch
  const [lens, setLensState] = useState<{ x: number; follow: boolean; s: number } | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const relax = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setLens = (v: { x: number; follow: boolean; s: number } | null) => { if (settle.current) { clearTimeout(settle.current); settle.current = null; } setLensState(v); };
  useEffect(() => () => { if (settle.current) clearTimeout(settle.current); if (relax.current) clearTimeout(relax.current); }, []);
  const geo = (width: number) => { const edge = 7.5, slot = (width - edge * 2) / TABS.length; return { edge, slot }; };
  const slotAt = (x: number, width: number) => { const { edge, slot } = geo(width); return Math.max(0, Math.min(TABS.length - 1, Math.round((x - edge - slot / 2) / slot))); };
  const go = (i: number) => {
    if (i === active || i < 0) return;
    setPending(i);
    leave(TABS[i].href, dirTo(i));
    router.push(TABS[i].href, { transitionTypes: [dirTo(i)] });
  };
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (search || e.button !== 0 || !bar.current) return;
    const r = bar.current.getBoundingClientRect();
    drag.current = { x0: e.clientX, left: r.left, width: r.width, moved: false, id: e.pointerId, lx: e.clientX, lt: e.timeStamp };
    const i = slotAt(e.clientX - r.left, r.width);
    if (i !== active) warm(TABS[i].href);
    const { edge, slot } = geo(r.width);
    setLens({ x: edge + slot * i + slot / 2, follow: false, s: 1 });   // the lens forms under the finger at once
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    if (!d.moved) { if (Math.abs(e.clientX - d.x0) < 7) return; d.moved = true; bar.current?.setPointerCapture(d.id); }
    const { edge, slot } = geo(d.width);
    const v = Math.abs(e.clientX - d.lx) / Math.max(1, e.timeStamp - d.lt);      // px per ms
    d.lx = e.clientX; d.lt = e.timeStamp;
    const x = Math.max(edge + slot / 2, Math.min(d.width - edge - slot / 2, e.clientX - d.left));
    setLens({ x, follow: true, s: 1 + Math.min(0.22, v * 0.2) });
    if (relax.current) clearTimeout(relax.current);
    relax.current = setTimeout(() => setLensState((l) => (l && l.follow ? { ...l, s: 1 } : l)), 90);   // stops stretching when the finger rests
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    if (!d.moved) {                                   // a tap: let the lens finish its flight, then become the pill
      settle.current = setTimeout(() => { settle.current = null; setLensState(null); }, 260);
      return;
    }
    swallow.current = true; setTimeout(() => { swallow.current = false; }, 0);
    const i = slotAt(e.clientX - d.left, d.width);
    setLens(null);
    go(i);
  };
  const lensSlot = lens !== null && bar.current ? slotAt(lens.x, bar.current.getBoundingClientRect().width) : null;
  const lit = lensSlot ?? active;

  return (
    <div className="ac-app" style={{ "--ar-scale": fontScale, "--ar-lh": lineHeight } as CSSProperties}>
      <ViewTransition key={path} default="none"
        enter={{ "tab-right": "ac-vt-right", "tab-left": "ac-vt-left", "nav-back": "ac-vt-back", default: "ac-vt-push" }}
        exit={{ "tab-right": "ac-vt-right", "tab-left": "ac-vt-left", "nav-back": "ac-vt-back", default: "ac-vt-push" }}>
        <div className="ac-route" data-leaving={leaving && leaving.from === path ? leaving.dir : undefined}>{children}</div>
      </ViewTransition>
      {leaving && leaving.from === path && (
        <div className="ac-ghost" data-dir={leaving.dir} data-to={leaving.to} aria-hidden="true">
          <i className="ac-ghost__title" /><i className="ac-ghost__sub" />
          <i className="ac-ghost__card" /><i className="ac-ghost__card" /><i className="ac-ghost__card" />
        </div>
      )}
      {DOCKED(path) && (
        <nav className={`ac-dock${search ? " is-search" : ""}`} aria-label="Arabic">
          <div ref={bar} className={`ac-dock__bar ac-glass${lens !== null ? " is-dragging" : ""}`}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = null; setLens(null); }}
            onClickCapture={(e) => { if (swallow.current) { e.preventDefault(); e.stopPropagation(); } }}>
            <span className={`ac-dock__pill${lens !== null ? " is-lens" : ""}${lens?.follow ? " is-follow" : ""}`} aria-hidden="true"
              style={{ "--i": Math.max(0, active), "--lens": lens !== null ? `${lens.x}px` : undefined, "--stretch": lens?.s ?? 1, opacity: active < 0 && lens === null ? 0 : 1 } as CSSProperties}>
              <i key={active} />
            </span>
            {TABS.map(({ href, label, Icon }, i) => (
              <Link key={href} href={href} prefetch draggable={false} className="ac-dock__item" aria-label={label} title={label}
                transitionTypes={[dirTo(i)]}
                aria-current={active === i ? "page" : undefined} data-lit={lit === i || undefined} tabIndex={search && i > 0 ? -1 : undefined}
                onClick={() => { if (i !== active) { setPending(i); leave(href, dirTo(i)); } }}>
                <Icon on={lit === i} />
              </Link>
            ))}
          </div>
          <div className="ac-dock__search ac-glass">
            <span className="ac-dock__glyph"><SearchIc /></span>
            {!search && <Link href={DICT} prefetch transitionTypes={["tab-right"]} className="ac-dock__hit" aria-label="Dictionary search" title="Dictionary"
              onPointerDown={() => warm(DICT)} onClick={() => { setPending("search"); leave(DICT, "tab-right"); }} />}
            <div id="ac-dock-field" className="ac-dock__field" />
          </div>
        </nav>
      )}
    </div>
  );
}
