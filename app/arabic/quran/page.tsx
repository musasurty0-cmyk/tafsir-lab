import Link from "next/link";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { fetchChapters } from "@/lib/quran-api";

export default async function QuranIndex() {
  const chapters = await fetchChapters();
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/books" className="ac-circle" aria-label="Back"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>The Quran</b><small>Tap any word for its iʿrāb and ṣarf</small></div><span />
      </header>
      <div className="ac-stack" style={{ gap: 8 }}>
        {chapters.map((c) => (
          <Link key={c.id} href={`/arabic/quran/${c.id}`} className="ac-lrow ac-card--link" style={{ marginTop: 0 }}>
            <span className="ac-lrow__n">{c.id}</span>
            <div><h3>{c.name_simple}</h3><div className="ac-muted" style={{ fontSize: 13.5 }}>{c.translated_name?.name} · {c.verses_count} āyāt</div></div>
            <span className="ac-row" style={{ gap: 8 }}><span className="ac-ar ac-ar--md">{c.name_arabic}</span><ChevronRight className="ac-muted" /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
