"use client";
import { LockFill } from "@/components/arabic-course/bits";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight } from "lucide-react";
import { ChapterIcon } from "./bits";

interface Lv { id: string; titleEn: string; cefr: string | null; chapters: number }
interface Ch { id: string; titleEn: string; titleAr: string; icon: string; lessons: number; passed: number; locked: boolean }

export default function ChapterList({ levels, current, chapters }: { levels: Lv[]; current: string; chapters: Ch[] }) {
  const router = useRouter();
  const lv = levels.find((l) => l.id === current)!;
  return (
    <div className="ac-page">
      <div className="ac-row" style={{ justifyContent: "flex-end" }}>
        <label className="ac-select">
          <ChevronDown size={18} aria-hidden="true" />
          <span aria-hidden="true">Level {lv.id.slice(1)}</span>
          <select value={current} aria-label="Level" onChange={(e) => router.push(`/arabic/chapters?level=${e.target.value}`)}>
            {levels.map((l) => <option key={l.id} value={l.id}>Level {l.id.slice(1)}{l.chapters ? "" : " (coming)"}</option>)}
          </select>
        </label>
      </div>
      <h1 className="ac-h1" style={{ marginTop: 22, marginBottom: 14 }}>Chapters</h1>
      <div style={{ marginTop: 20 }}>
        {chapters.length === 0 && <div className="ac-empty"><h2>No chapters published in this level yet.</h2><p>They will appear here as they are written. Earlier levels are open now.</p></div>}
        {chapters.map((c) => {
          const body = (
            <>
              <ChapterIcon k={c.icon} />
              <div style={{ minWidth: 0 }}>
                <h3>{c.titleEn}</h3>
                <div className="ac-muted" style={{ fontSize: 13, marginTop: 1 }}>{c.lessons} lessons</div>
                {!c.locked && <div className="ac-bar" style={{ marginTop: 9, height: 3 }}><i style={{ width: `${c.lessons ? (100 * c.passed) / c.lessons : 0}%`, background: "var(--a-ink)" }} /></div>}
              </div>
              {c.locked ? <LockFill className="ac-lock" aria-label="Locked" /> : <ChevronRight className="ac-muted" aria-hidden="true" />}
            </>
          );
          return c.locked
            ? <div key={c.id} className="ac-chrow" data-locked="true" aria-label={`${c.titleEn}, locked until the chapter before it is finished`}>{body}</div>
            : <Link key={c.id} href={`/arabic/chapters/${c.id}`} className="ac-chrow ac-card--link">{body}</Link>;
        })}
      </div>
      {/* extra to the course: every word of a sūrah of Juz ʿAmma */}
      <Link href="/arabic/surahs" className="ac-chrow ac-card--link" style={{ marginTop: 18 }}>
        <ChapterIcon k="book" />
        <div style={{ minWidth: 0 }}>
          <h3>Sūrah lessons</h3>
          <div className="ac-muted" style={{ fontSize: 13, marginTop: 1 }}>Juz ʿAmma: learn every word of a sūrah</div>
        </div>
        <ChevronRight className="ac-muted" aria-hidden="true" />
      </Link>
    </div>
  );
}
