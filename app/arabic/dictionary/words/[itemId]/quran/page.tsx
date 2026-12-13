import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Dict from "@/lib/services/arabic-course/dictionary";

export default async function InTheQuran({ params, searchParams }: { params: Promise<{ itemId: string }>; searchParams: Promise<{ p?: string }> }) {
  const { itemId: raw } = await params;
  const { p } = await searchParams;
  await getSession();
  const itemId = decodeURIComponent(raw);
  const o = await Dict.occurrences(itemId, Number(p) || 1);
  if (!o.word) notFound();
  const base = `/arabic/dictionary/words/${encodeURIComponent(itemId)}/quran`;
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href={`/arabic/dictionary/words/${encodeURIComponent(itemId)}`} className="ac-circle" aria-label="Back to the word"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>In the Quran</b></div><span />
      </header>
      <div style={{ textAlign: "center", marginBottom: 10 }}>
        <div className="ac-ar" style={{ fontSize: "calc(40px * var(--ar-scale))", lineHeight: 1.5 }}>{o.word.ar.startsWith("PRON:") ? "ضَمِير" : o.word.ar}</div>
        <div className="ac-muted">{o.word.gloss}</div>
        <div className="ac-muted" style={{ fontSize: 13 }}>{o.total ? `${o.total.toLocaleString()} times in the Quran, in ${o.verses.toLocaleString()} āyāt (this dictionary form)` : "Not in the Qurʾān"}</div>
      </div>
      {o.items.map((it) => (
        <article key={it.key} className="ac-card" style={{ marginTop: 12 }}>
          <Link href={`/arabic/quran/${it.key.split(":")[0]}?word=${it.key}:${it.firstHit}`} className="ac-badge" style={{ marginBottom: 8 }}>{it.surah} {it.key}</Link>
          <p className="ac-ar" lang="ar" style={{ fontFamily: "var(--font-uthmanic)", fontSize: "calc(25px * var(--ar-scale))", lineHeight: 2.1, textAlign: "right", margin: "6px 0" }}>
            {it.words.map((w) => <span key={w.pos}>{w.hit ? <mark style={{ background: "none", color: "var(--a-green)", fontWeight: 700 }}>{w.t}</mark> : w.t} </span>)}
          </p>
          <p style={{ margin: 0, color: "var(--a-ink-2)", fontSize: 15, lineHeight: 1.6 }}>{it.translation}</p>
          <p className="ac-muted" style={{ fontSize: 12, margin: "6px 0 0" }}>Saheeh International</p>
        </article>
      ))}
      {o.pages > 1 && (
        <div className="ac-rnav">
          {o.page > 1 ? <Link transitionTypes={["nav-back"]} href={`${base}?p=${o.page - 1}`} aria-label="Previous" className="ac-circle"><ChevronLeft /></Link> : <span />}
          <span>{o.page} / {o.pages}</span>
          {o.page < o.pages ? <Link href={`${base}?p=${o.page + 1}`} aria-label="Next" className="ac-circle"><ChevronRight /></Link> : <span />}
        </div>
      )}
    </div>
  );
}
