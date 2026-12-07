"use client";

/**
 * A hadith book: continue reading where you left off, or open any chapter
 * (bāb) to place yourself in it and choose what to learn. Each chapter shows
 * how much of it has been read.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface BookIndex {
  id: string; title: string; titleAr: string;
  provenance: { work: string; edition: string; dataset: string; licence: string; retrieved: string; kept: string };
  total: number; read: number; saved: number; resume: number | null; weekRead: number;
  parts: { n: number; ar: string; chapters: { key: string; n: number; ar: string; count: number; read: number; saved: number }[] }[];
}

export default function LitBook({ workspaceId, b }: { workspaceId: string; b: BookIndex }) {
  const base = `/workspaces/${workspaceId}/literacy/study/${b.id}`;
  return (
    <div className="lit-book">
      <h1 className="lit-h1">{b.title}. <span className="lit-surah-ar" lang="ar" dir="rtl">{b.titleAr}</span></h1>
      <p className="lit-lede">{b.read} of {b.total} read · {b.saved} saved · {b.weekRead} this week</p>

      {b.resume != null && (
        <Link href={`${base}/read?at=${b.resume}`} className="lit-continue lit-next">
          <p className="lit-k">{b.read ? "Continue reading" : "Start reading"}</p>
          <p className="lit-continue-t">Hadith {b.resume}</p>
          <p className="lit-continue-m">One at a time. Continue records it as read; save only what you want to keep.</p>
          <span className="lit-go">Read <ArrowRight size={14} aria-hidden /></span>
        </Link>
      )}

      {b.parts.map((p) => (
        <section key={p.n} className="lit-era">
          <h2 className="lit-h2 lit-ar-title" lang="ar" dir="rtl">{p.ar}</h2>
          <ul className="lit-list lit-chapters">
            {p.chapters.map((c) => (
              <li key={c.key}>
                <Link href={`${base}/c-${c.key}`} className="lit-chapter" data-done={c.read === c.count ? "true" : undefined}>
                  <span className="lit-chapter-t" lang="ar" dir="rtl">{c.ar}</span>
                  <span className="lit-chapter-m">{c.read}/{c.count}{c.saved ? ` · ${c.saved} saved` : ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="lit-src lit-provenance">
        {b.provenance.work}. Text: {b.provenance.edition}, from {b.provenance.dataset}, {b.provenance.licence}, retrieved {b.provenance.retrieved}. Kept here: {b.provenance.kept}
      </p>
    </div>
  );
}
