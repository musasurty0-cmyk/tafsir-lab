"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Lock } from "lucide-react";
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
          <span className="sr-only">Level</span>
          <select value={current} onChange={(e) => router.push(`/arabic/chapters?level=${e.target.value}`)}
            style={{ background: "transparent", border: 0, color: "inherit", font: "inherit", appearance: "none", cursor: "pointer" }}>
            {levels.map((l) => <option key={l.id} value={l.id}>Level {l.id.slice(1)}{l.chapters ? "" : " (coming)"}</option>)}
          </select>
        </label>
      </div>
      <h1 className="ac-h1" style={{ marginTop: 8 }}>Chapters</h1>
      <p className="ac-sub">Level {lv.id.slice(1)} · {lv.titleEn}{lv.cefr ? ` (${lv.cefr})` : ""}</p>
      <div style={{ marginTop: 20 }}>
        {chapters.length === 0 && <div className="ac-empty"><h2>No chapters published in this level yet.</h2><p>They will appear here as they are written. Earlier levels are open now.</p></div>}
        {chapters.map((c) => {
          const body = (
            <>
              <ChapterIcon k={c.icon} />
              <div style={{ minWidth: 0 }}>
                <h3>{c.titleEn}</h3>
                <div className="ac-muted" style={{ fontSize: 14 }}>{c.lessons} lessons</div>
                {!c.locked && <div className="ac-bar" style={{ marginTop: 8 }}><i style={{ width: `${c.lessons ? (100 * c.passed) / c.lessons : 0}%`, background: "var(--a-ink)" }} /></div>}
              </div>
              {c.locked ? <Lock className="ac-lock" aria-label="Locked" /> : <ChevronRight className="ac-muted" aria-hidden="true" />}
            </>
          );
          return c.locked
            ? <div key={c.id} className="ac-chrow" data-locked="true" aria-label={`${c.titleEn}, locked until the chapter before it is finished`}>{body}</div>
            : <Link key={c.id} href={`/arabic/chapters/${c.id}`} className="ac-chrow ac-card--link">{body}</Link>;
        })}
      </div>
    </div>
  );
}
