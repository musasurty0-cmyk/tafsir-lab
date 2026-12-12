import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Check, ChevronRight } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";

export default async function BookPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  const { userId } = await getSession();
  const [cat, read] = await Promise.all([Content.catalog(), Learner.readingState(userId, bookId)]);
  const b = cat.books.find((x) => x.id === bookId);
  if (!b) notFound();
  const done = new Set(read.filter((r) => r.complete).map((r) => r.ref.split("/")[1]));
  const last = read[0]?.ref.split("/")[1];
  const resume = last ? b.chapters.find((c) => c.id === last) : null;
  let n = 0;
  return (
    <div className="ar-page">
      <header className="ar-top">
        <Link href="/arabic/books" className="ar-circle" aria-label="Back to the bookshelf"><ArrowLeft /></Link><span /><span />
      </header>
      <div className="ar-cover ar-cover--lg" data-c={b.cover} data-off={b.availability === "unavailable"}>{b.titleAr}</div>
      <h1 className="ar-h1" style={{ textAlign: "center", marginTop: 18, fontSize: 28 }}>{b.titleEn}</h1>
      {b.author && <p className="ar-muted" style={{ textAlign: "center", fontSize: 14, margin: "6px 0 0" }}>{b.author}</p>}
      <p style={{ textAlign: "center", color: "var(--a-ink-2)", margin: "10px 0 0", lineHeight: 1.5 }}>{b.description}</p>
      {b.availability === "unavailable" ? (
        <div className="ar-card" style={{ marginTop: 22 }} role="note"><b>Not available yet.</b> <span className="ar-muted">{b.note}</span></div>
      ) : (
        <>
          {resume && <Link className="ar-btn ar-btn--block" style={{ marginTop: 18 }} href={`/arabic/books/${b.id}/${resume.id}`}>Resume: {resume.titleEn}</Link>}
          <div className="ar-eyebrow">Chapters</div>
          {b.chapters.map((c) => {
            const num = c.intro ? null : ++n;
            return (
              <Link key={c.id} href={`/arabic/books/${b.id}/${c.id}`} className="ar-lrow ar-card--link">
                <span style={{ justifySelf: "center", color: "var(--a-ink-3)", fontWeight: 600 }}>{num ?? <BookOpen size={18} aria-label="Introduction" />}</span>
                <div><h3 style={{ lineHeight: 1.3 }}>{c.titleEn}</h3><div className="ar-ar" style={{ fontSize: 18, color: "var(--a-ink-2)", textAlign: "left" }}>{c.titleAr}</div></div>
                {done.has(c.id) ? <Check size={18} style={{ color: "var(--a-green)" }} aria-label="Read" /> : <ChevronRight className="ar-muted" />}
              </Link>
            );
          })}
          <p className="ar-muted" style={{ fontSize: 12.5, marginTop: 18 }}>{cat.sources.filter((s) => s.id !== "tafsirlab" && s.id !== "roadmap" && s.id !== "qac" && s.id !== "qurancom").map((s) => `${s.title}: ${s.detail} ${s.licence}.`).join(" ")}</p>
        </>
      )}
    </div>
  );
}
