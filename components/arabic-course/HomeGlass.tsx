"use client";
/**
 * The Arabic home's glass: the light behind it (light theme), and the compact
 * title bar that takes over when the large "Marhaba" title scrolls under the top
 * edge, as in the reference app's recording.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";

export default function HomeGlass({ title }: { title: string }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const big = document.getElementById("ac-home-title");
    if (!big) return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
    io.observe(big);
    return () => io.disconnect();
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
