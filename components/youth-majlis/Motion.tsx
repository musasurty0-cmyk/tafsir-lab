"use client";

/**
 * The page's motion, in one place:
 *
 *   • reveals — anything marked data-reveal rises into place the first time
 *     it scrolls into view (data-reveal-i staggers siblings);
 *   • the progress hairline under the nav, tracking how far down you are;
 *   • the nav's current section, underlined as you pass through it;
 *   • the hero drifting back and fading as you scroll away from it.
 *
 * All of it is driven by IntersectionObserver and one passive scroll listener
 * writing CSS variables — nothing re-renders React while you scroll.
 */

import { useEffect } from "react";

export default function Motion() {
  useEffect(() => {
    const root = document.documentElement;
    const prevBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "smooth";
    // Hydrated: reveals are in our hands now, so the CSS failsafe stands down.
    root.classList.add("y-ready");

    // ── Reveals ──
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).dataset.shown = "";
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    /* A sūrah's name is written on from the right by a clip, and a thing
       clipped to nothing never counts as having come into view: the names
       stayed hidden for good. So each waits on the line beneath it instead. */
    const inked = new Map<Element, HTMLElement>();
    const ink = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = inked.get(e.target);
        if (el) el.dataset.shown = "";
        ink.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -4% 0px" });
    document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
      if (!el.classList.contains("y-ink-scroll")) { io.observe(el); return; }
      const by = el.nextElementSibling ?? el.parentElement;
      if (by) { inked.set(by, el); ink.observe(by); } else el.dataset.shown = "";
    });

    // ── Current section in the nav ──
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.y-nav-links a[href^="#"]')];
    const spy = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const id = e.target.id;
        for (const a of links) {
          if (a.getAttribute("href") !== `#${id}`) { a.removeAttribute("aria-current"); continue; }
          a.setAttribute("aria-current", "true");
          // On a phone the links are a row that scrolls: keep this one in it.
          const row = a.parentElement;
          if (row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: a.offsetLeft - 22, behavior: "smooth" });
        }
      }
    }, { rootMargin: "-45% 0px -50% 0px" });
    /* Every section, not only those with a link: between two of them the last
       one stayed underlined, so "Sessions" was lit all through the modules. */
    document.querySelectorAll("main > section, main > div > section").forEach((s) => spy.observe(s));

    // The sūrah being studied is the last of a row that scrolls on a phone.
    const on = document.querySelector<HTMLElement>('.qx-seg [aria-checked="true"]');
    if (on?.parentElement) on.parentElement.scrollLeft = on.offsetLeft - 16;

    // ── Progress hairline + hero drift ──
    const bar  = document.querySelector<HTMLElement>(".y-progress");
    const hero = document.querySelector<HTMLElement>("[data-parallax]");
    let raf = 0;
    const frame = () => {
      raf = 0;
      const max = root.scrollHeight - innerHeight;
      if (bar) bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
      if (hero) hero.style.setProperty("--drift", String(Math.min(1, scrollY / Math.max(1, hero.offsetHeight))));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener("scroll", onScroll, { passive: true });
    frame();

    return () => {
      io.disconnect(); ink.disconnect(); spy.disconnect();
      removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
      root.style.scrollBehavior = prevBehavior;
      root.classList.remove("y-ready");
    };
  }, []);

  return null;
}
