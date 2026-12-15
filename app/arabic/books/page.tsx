import Link from "next/link";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";

export default async function Bookshelf() {
  const { userId } = await getSession();
  const [cat, read] = await Promise.all([Content.catalog(), Learner.readingState(userId)]);
  const done = new Set(read.filter((r) => r.complete).map((r) => r.ref));
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic" className="ac-circle" aria-label="Back"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Bookshelf</b></div><span />
      </header>
      <Link href="/arabic/quran" className="ac-card ac-card--link ac-row" style={{ padding: "14px 16px" }}>
        <span className="ac-cover-mini" style={{ width: 50, height: 66, background: "#141210", color: "#cfae5a", boxShadow: "inset 0 0 0 1px #3a3020" }} lang="ar">الْقُرْآنُ</span>
        <span className="ac-grow" style={{ lineHeight: 1.25 }}><b style={{ fontSize: 17, fontWeight: 600 }}>The Quran</b><br /><span className="ac-muted" style={{ fontSize: 12.5 }}>The whole mushaf. Tap any word for its iʿrāb and ṣarf.</span></span>
        <ChevronRight className="ac-muted" />
      </Link>
      {cat.levels.filter((lv) => cat.books.some((b) => b.levelId === lv.id)).map((lv) => (
        <section key={lv.id} aria-labelledby={`lv-${lv.id}`}>
          <h2 className="ac-level-h" id={`lv-${lv.id}`}>Level {lv.id.slice(1)} · {lv.titleEn}{lv.cefr && <span className="ac-cefr">{lv.cefr}</span>}</h2>
          <div className="ac-shelf" role="list">
            {cat.books.filter((b) => b.levelId === lv.id).map((b) => {
              const n = b.chapters.length;
              const read = b.chapters.filter((c) => done.has(`${b.id}/${c.id}`)).length;
              const off = b.availability === "unavailable";
              return (
                <Link key={b.id} href={`/arabic/books/${b.id}`} className="ac-book" role="listitem" aria-label={`${b.titleEn}${off ? ", not available yet" : `, ${n} chapters`}`}>
                  <div className="ac-cover" data-c={b.cover} data-off={off}>{b.titleAr}{!off && <span className="ac-cover__bar"><i style={{ width: `${n ? (100 * read) / n : 0}%` }} /></span>}</div>
                  <b>{b.titleEn}</b>
                  <small>{off ? "Not available yet" : `${n} chapters`}</small>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      <p className="ac-center-note" style={{ margin: "26px 0 10px", fontSize: 13 }}>More books are on the way, for every level.</p>
    </div>
  );
}
