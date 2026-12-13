"use client";
/**
 * The bank's top bar (screens 25–26): the Vocabulary | Grammar switch centred,
 * search or filter on the right. It lives in the bank layout so it survives the
 * switch, and its pill springs across the moment a side is tapped.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, ListFilter, Search } from "lucide-react";

const FILTERS = [["all", "All rules"], ["introduced", "Introduced"], ["progress", "In progress"], ["practised", "Practised"]] as const;

export default function BankBar() {
  const path = usePathname();
  const params = useSearchParams();
  const now = params.get("tab") === "grammar";
  const [pending, setPending] = useState<boolean | null>(null);
  useEffect(() => { setPending(null); }, [now]);
  if (path !== "/arabic/bank") return null;
  const grammar = pending ?? now;
  const filt = params.get("filter") ?? "all";
  return (
    <div className="ac-page" style={{ paddingBottom: 0 }}>
      <div style={{ display: "grid", gridTemplateColumns: "47px 1fr 47px", alignItems: "center" }}>
        <span />
        <div style={{ justifySelf: "center" }} className="ac-seg-ctl" role="tablist" aria-label="Bank" data-on={grammar ? 1 : 0}>
          <span className="ac-seg-ctl__pill" aria-hidden="true"><i key={String(grammar)} /></span>
          <Link role="tab" aria-selected={!grammar} href="/arabic/bank" prefetch onClick={() => { if (grammar) setPending(false); }}>Vocabulary</Link>
          <Link role="tab" aria-selected={grammar} href="/arabic/bank?tab=grammar" prefetch onClick={() => { if (!grammar) setPending(true); }}>Grammar</Link>
        </div>
        <span style={{ justifySelf: "end" }}>
          {grammar ? (
            <details style={{ position: "relative" }}>
              <summary className="ac-circle" style={{ listStyle: "none", width: 47, height: 47 }} aria-label="Filter rules"><ListFilter /></summary>
              <div className="ac-menu" role="menu">
                {FILTERS.map(([k, l]) => (
                  <Link key={k} role="menuitemradio" aria-checked={filt === k} href={`/arabic/bank?tab=grammar${k === "all" ? "" : `&filter=${k}`}`} replace scroll={false}
                    onClick={(e) => (e.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open")}>
                    <span>{l}</span>{filt === k && <Check size={17} aria-hidden="true" />}
                  </Link>
                ))}
              </div>
            </details>
          ) : (
            <button className="ac-circle" style={{ width: 47, height: 47 }} aria-label="Search and filter your words"
              onClick={() => window.dispatchEvent(new Event("ac-bank-search"))}><Search /></button>
          )}
        </span>
      </div>
    </div>
  );
}
