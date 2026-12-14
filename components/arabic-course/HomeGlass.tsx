"use client";
/**
 * The Arabic home's liquid glass: the ambient light behind the glass, the specular
 * highlight that follows a finger or pointer across any glass surface (it sets
 * --mx/--my/--lg-glow on the element; the CSS draws it), and the compact title bar
 * that takes over when the large "Marhaba" title scrolls under the top edge, as in
 * the reference app's recording.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";

const GLASS = ".ac-continue, .ac-tile, .ac-card, .ac-circle, .ac-btn";

export default function HomeGlass({ title }: { title: string }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const big = document.getElementById("ac-home-title");
    if (!big) return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
    io.observe(big);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const home = document.querySelector<HTMLElement>(".ac-home");
    if (!home) return;
    let lit: HTMLElement | null = null;
    const place = (el: HTMLElement, e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    const off = () => { if (lit) { lit.style.setProperty("--lg-glow", "0"); lit = null; } };
    const move = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(GLASS);
      if (!el || !home.contains(el)) { off(); return; }
      if (el !== lit) { off(); lit = el; }
      place(el, e);
      // a mouse shows it on hover; a finger only while it presses
      el.style.setProperty("--lg-glow", e.pointerType === "mouse" || e.buttons ? "1" : "0");
    };
    const down = (e: PointerEvent) => { move(e); lit?.style.setProperty("--lg-glow", "1"); };
    const up = (e: PointerEvent) => { if (e.pointerType !== "mouse") off(); };
    home.addEventListener("pointermove", move);
    home.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", off);
    home.addEventListener("pointerleave", off);
    return () => {
      home.removeEventListener("pointermove", move);
      home.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", off);
      home.removeEventListener("pointerleave", off);
    };
  }, []);

  return (
    <>
      <div className="ac-home__ambient" aria-hidden="true" />
      <div className="ac-home-bar" data-on={collapsed} aria-hidden={!collapsed}>
        <b>{title}</b>
        <Link href="/arabic/settings" className="ac-circle" aria-label="Arabic settings" tabIndex={collapsed ? 0 : -1}><Settings /></Link>
      </div>
    </>
  );
}
