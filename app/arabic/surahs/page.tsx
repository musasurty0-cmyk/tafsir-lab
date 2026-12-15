import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Surah from "@/lib/services/arabic-course/surah";

/** Sūrah lessons: pick a sūrah of Juz ʿAmma and learn every word in it. Extra to the course. */
export default async function SurahsPage() {
  const { userId } = await getSession();
  const list = await Surah.list(userId);
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/chapters" className="ac-circle" aria-label="Back to chapters"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Sūrah lessons</b></div><span />
      </header>
      <h1 className="ac-h1" style={{ marginTop: 8 }}>Sūrah lessons</h1>
      <p className="ac-sub">Pick a sūrah of Juz ʿAmma and learn every word in it, so you understand all of it. These sit alongside the course, not inside it.</p>
      <div className="ac-stack" style={{ marginTop: 18, gap: 10 }}>
        {list.map((s) => (
          <Link key={s.n} href={`/arabic/surahs/${s.n}`} className="ac-card ac-card--link ac-surah-row">
            <span className="ac-surah-row__n">{s.n}</span>
            <span className="ac-grow" style={{ minWidth: 0 }}>
              <b>{s.nameEn}</b> <span className="ac-muted" style={{ fontSize: 13 }}>{s.meaning}</span>
              <span className="ac-surah-row__meta">{s.ayat} āyāt · {s.unique} words · {s.newWords === 0 ? "every word known" : `${s.newWords} new`}</span>
              <span className="ac-bar" style={{ height: 3, marginTop: 8 }}><i style={{ width: `${s.coverage}%`, background: s.coverage >= 100 ? "var(--a-green)" : "var(--a-ink)" }} /></span>
            </span>
            <span className="ac-surah-row__ar" lang="ar">{s.nameAr}</span>
            <span className="ac-surah-row__pct">{s.coverage}%</span>
            <ChevronRight size={18} className="ac-muted" />
          </Link>
        ))}
      </div>
    </div>
  );
}
