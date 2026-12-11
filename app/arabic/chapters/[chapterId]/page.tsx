import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, Lock } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";

export default async function ChapterPage({ params }: { params: Promise<{ chapterId: string }> }) {
  const { chapterId } = await params;
  const { userId } = await getSession();
  const c = await Learner.course(userId);
  const ch = c.cat.chapters.find((x) => x.id === chapterId);
  if (!ch) notFound();
  const lessons = ch.lessons.map((id) => c.cat.lessons.find((l) => l.id === id)!).filter(Boolean);
  return (
    <div className="ar-page">
      <header className="ar-top">
        <Link href={`/arabic/chapters?level=${ch.levelId}`} className="ar-circle" aria-label="Back to chapters"><ArrowLeft /></Link>
        <div className="ar-top__title"><b>{ch.titleEn}</b><small className="ar-ar" lang="ar">{ch.titleAr}</small></div>
        <span />
      </header>
      <div style={{ marginTop: 8 }}>
        {lessons.map((l) => {
          const st = c.state.lessons.get(l.id);
          const locked = st === "locked";
          const body = (
            <>
              {st === "passed" ? <span className="ar-lrow__n" data-done="true" aria-label="Passed"><Check size={18} /></span>
                : locked ? <Lock className="ar-lock" style={{ justifySelf: "center" }} aria-label="Locked" />
                : <span className="ar-lrow__n" aria-hidden="true">{l.order}</span>}
              <div style={{ minWidth: 0 }}>
                <h3>{l.titleEn}: <span className="ar-ar" lang="ar">{l.titleAr}</span></h3>
                <div className="ar-muted" style={{ fontSize: 14 }}>{l.words.length} {l.words.length === 1 ? "word" : "words"} · {l.minutes} min{st === "started" ? " · in progress" : ""}</div>
              </div>
              {!locked && <ChevronRight className="ar-muted" aria-hidden="true" />}
            </>
          );
          return locked
            ? <Link key={l.id} href={`/arabic/lessons/${l.id}`} className="ar-lrow" data-locked="true" aria-label={`${l.titleEn}, locked: preview`}>{body}</Link>
            : <Link key={l.id} href={`/arabic/lessons/${l.id}`} className="ar-lrow ar-card--link">{body}</Link>;
        })}
      </div>
    </div>
  );
}
