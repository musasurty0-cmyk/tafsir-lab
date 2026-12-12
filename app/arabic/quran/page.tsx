import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { fetchChapters } from "@/lib/quran-api";

export default async function QuranIndex() {
  const chapters = await fetchChapters();
  return (
    <div className="ar-page">
      <header className="ar-top">
        <Link href="/arabic/books" className="ar-circle" aria-label="Back"><ArrowLeft /></Link>
        <div className="ar-top__title"><b>The Quran</b><small>Tap any word for its iʿrāb and ṣarf</small></div><span />
      </header>
      <div className="ar-stack" style={{ gap: 8 }}>
        {chapters.map((c) => (
          <Link key={c.id} href={`/arabic/quran/${c.id}`} className="ar-lrow ar-card--link" style={{ marginTop: 0 }}>
            <span className="ar-lrow__n">{c.id}</span>
            <div><h3>{c.name_simple}</h3><div className="ar-muted" style={{ fontSize: 13.5 }}>{c.translated_name?.name} · {c.verses_count} āyāt</div></div>
            <span className="ar-row" style={{ gap: 8 }}><span className="ar-ar ar-ar--md">{c.name_arabic}</span><ChevronRight className="ar-muted" /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
