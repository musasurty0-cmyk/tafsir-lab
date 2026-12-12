import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";

export default async function Bookshelf() {
  const { userId } = await getSession();
  const [cat, read] = await Promise.all([Content.catalog(), Learner.readingState(userId)]);
  const done = new Set(read.filter((r) => r.complete).map((r) => r.ref));
  return (
    <div className="ar-page">
      <header className="ar-top">
        <Link href="/arabic" className="ar-circle" aria-label="Back"><ArrowLeft /></Link>
        <div className="ar-top__title"><b>Bookshelf</b></div><span />
      </header>
      <Link href="/arabic/quran" className="ar-card ar-card--link ar-row">
        <span className="ar-cover-mini" style={{ background: "#141210", color: "#cfae5a", boxShadow: "inset 0 0 0 1px #3a3020" }} lang="ar">الْقُرْآنُ</span>
        <span className="ar-grow"><b style={{ fontSize: 18 }}>The Quran</b><br /><span className="ar-muted" style={{ fontSize: 14 }}>The whole mushaf. Tap any word for its iʿrāb and ṣarf.</span></span>
        <ChevronRight className="ar-muted" />
      </Link>
      {cat.levels.filter((lv) => cat.books.some((b) => b.levelId === lv.id)).map((lv) => (
        <section key={lv.id} aria-labelledby={`lv-${lv.id}`}>
          <h2 className="ar-level-h" id={`lv-${lv.id}`}>Level {lv.id.slice(1)} · {lv.titleEn}{lv.cefr && <span className="ar-cefr">{lv.cefr}</span>}</h2>
          <div className="ar-shelf" role="list">
            {cat.books.filter((b) => b.levelId === lv.id).map((b) => {
              const n = b.chapters.length;
              const read = b.chapters.filter((c) => done.has(`${b.id}/${c.id}`)).length;
              const off = b.availability === "unavailable";
              return (
                <Link key={b.id} href={`/arabic/books/${b.id}`} className="ar-book" role="listitem" aria-label={`${b.titleEn}${off ? ", not available yet" : `, ${n} chapters`}`}>
                  <div className="ar-cover" data-c={b.cover} data-off={off}>{b.titleAr}{!off && <span className="ar-cover__bar"><i style={{ width: `${n ? (100 * read) / n : 0}%` }} /></span>}</div>
                  <b>{b.titleEn}</b>
                  <small>{off ? "Not available yet" : `${n} chapters`}</small>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
