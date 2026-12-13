import { LockFill } from "@/components/arabic-course/bits";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronRight, ChevronLeft } from "lucide-react";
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
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href={`/arabic/chapters?level=${ch.levelId}`} className="ac-circle" aria-label="Back to chapters"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>{ch.titleEn}</b></div>
        <span />
      </header>
      <div style={{ marginTop: 8 }}>
        {lessons.map((l) => {
          const st = c.state.lessons.get(l.id);
          const locked = st === "locked";
          const body = (
            <>
              {st === "passed" ? <span className="ac-lrow__n" data-done="true" aria-label="Passed"><Check size={18} /></span>
                : locked ? <LockFill className="ac-lock" style={{ justifySelf: "center" }} aria-label="Locked" />
                : <span className="ac-lrow__n" aria-hidden="true">{l.order}</span>}
              <div style={{ minWidth: 0 }}>
                <h3>{l.titleEn}: <span className="ac-ar" lang="ar">{l.titleAr}</span></h3>
                <div className="ac-muted" style={{ fontSize: 13 }}>{l.words.length} {l.words.length === 1 ? "word" : "words"}{st === "started" ? " · in progress" : ""}</div>
              </div>
              {!locked && <ChevronRight className="ac-muted" aria-hidden="true" />}
            </>
          );
          return locked
            ? <Link key={l.id} href={`/arabic/lessons/${l.id}`} className="ac-lrow" data-locked="true" aria-label={`${l.titleEn}, locked: preview`}>{body}</Link>
            : <Link key={l.id} href={`/arabic/lessons/${l.id}`} className="ac-lrow ac-card--link">{body}</Link>;
        })}
      </div>
    </div>
  );
}
