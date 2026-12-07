"use client";

/**
 * The Qurʾān, sūrah by sūrah in Mushaf order: which have an overview, how
 * well each is known, and the next one to do. The two-minute drill picks a
 * sūrah you have overviewed and asks you to explain it aloud.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { LEVEL_LABEL } from "@/lib/literacy/levels";

export interface SurahRow { n: number; name: string; arabic: string; meaning: string; ayat: number; started: boolean; done: boolean; level: string | null }

export default function LitQuranList({ workspaceId, rows, next, done }: {
  workspaceId: string; rows: SurahRow[]; next: SurahRow | null; done: number;
}) {
  const router = useRouter();
  const base = `/workspaces/${workspaceId}/literacy/study/quran`;
  const overviewed = rows.filter((r) => r.done);

  function drill() {
    const r = overviewed[Math.floor(Math.random() * overviewed.length)];
    if (r) router.push(`${base}/${r.n}?drill=1`);
  }

  return (
    <div className="lit-quran">
      <h1 className="lit-h1">The Qurʾān.</h1>
      <p className="lit-lede">{done} of 114 overviewed. In Mushaf order, a few minutes each: what the sūrah is for, its themes, its shape, its key āyāt.</p>

      {next && (
        <Link href={`${base}/${next.n}`} className="lit-continue lit-next">
          <p className="lit-k">Next</p>
          <p className="lit-continue-t">Sūrat {next.name} <span className="lit-surah-ar" lang="ar" dir="rtl">{next.arabic}</span></p>
          <p className="lit-continue-m">{next.n} · {next.meaning} · {next.ayat} āyāt{next.started ? " · started" : ""}</p>
          <span className="lit-go">{next.started ? "Continue" : "Start the overview"} <ArrowRight size={14} aria-hidden /></span>
        </Link>
      )}

      <div className="lit-drills">
        <button type="button" className="lit-soft" disabled={!overviewed.length} onClick={drill}
          title={overviewed.length ? "Explain a sūrah you have overviewed, in two minutes" : "Overview a sūrah first"}>
          Two-minute drill
        </button>
        <Link className="lit-more" href={`/workspaces/${workspaceId}/literacy/knowledge/themes`}>Themes ›</Link>
        <Link className="lit-more" href={`/workspaces/${workspaceId}/literacy/knowledge/narratives`}>Stories ›</Link>
      </div>

      <ol className="lit-surahs">
        {rows.map((r) => (
          <li key={r.n}>
            <Link href={`${base}/${r.n}`} className="lit-surah" data-done={r.done ? "true" : undefined} data-started={r.started ? "true" : undefined}>
              <span className="lit-surah-n">{r.n}</span>
              <span className="lit-surah-name">{r.name}</span>
              <span className="lit-surah-ar" lang="ar" dir="rtl">{r.arabic}</span>
              <span className="lit-text-level" data-level={r.level ?? "none"}>
                {r.level && r.level !== "overviewed" ? LEVEL_LABEL[r.level] : r.done ? "Overviewed" : r.started ? "Started" : ""}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
