/**
 * The hadith books: an-Nawawī's Forty, then the three read in full. Each
 * shows how much has been read and saved.
 */

import Link from "next/link";

export interface BookCard { id: string; title: string; titleAr: string; total: number; read: number; saved: number; partial?: string }

export default function LitHadithBooks({ workspaceId, books, nawawi }: {
  workspaceId: string; books: BookCard[]; nawawi: { aimed: number; total: number };
}) {
  const base = `/workspaces/${workspaceId}/literacy/study`;
  return (
    <div className="lit-hadith-books">
      <h1 className="lit-h1">Hadith.</h1>
      <p className="lit-lede">Read broadly, save what you want to keep, and memorise a few each week.</p>
      <div className="lit-tiles">
        <Link href={`${base}/nawawi`} className="lit-tile">
          <p className="lit-k">Forty</p>
          <p className="lit-tile-t">an-Nawawī’s Forty <span className="lit-surah-ar" lang="ar" dir="rtl">الأربعون النووية</span></p>
          <p className="lit-tile-m">{nawawi.aimed ? `${nawawi.aimed} of ${nawawi.total} in your review` : `${nawawi.total} hadith, placed and learnt one at a time`}</p>
        </Link>
        {books.map((b) => (
          <Link key={b.id} href={`${base}/${b.id}`} className="lit-tile">
            <p className="lit-k">Read in full</p>
            <p className="lit-tile-t">{b.title} <span className="lit-surah-ar" lang="ar" dir="rtl">{b.titleAr}</span></p>
            <p className="lit-tile-m">{b.read} of {b.total} read{b.saved ? ` · ${b.saved} saved` : ""}{b.partial ? ` · ${b.partial}` : ""}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
