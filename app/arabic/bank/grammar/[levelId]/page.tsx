import { LockFill } from "@/components/arabic-course/bits";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import Rich from "@/components/arabic-course/Rich";

export default async function GrammarLevel({ params }: { params: Promise<{ levelId: string }> }) {
  const { levelId } = await params;
  const { userId } = await getSession();
  const c = await Learner.course(userId);
  const lv = c.cat.levels.find((l) => l.id === levelId);
  if (!lv) notFound();
  const rules = c.cat.rules.filter((r) => r.levelId === levelId);
  const chapterOf = (id: string | null) => c.cat.chapters.find((ch) => ch.id === id);
  const groups = new Map<string, typeof rules>();
  for (const r of rules) { const k = r.chapterId ?? "later"; groups.set(k, [...(groups.get(k) ?? []), r]); }
  // in the order the course teaches them (the lesson of each rule's first stage)
  const taughtAt = (r: (typeof rules)[number]) => { const id = r.stages.find((s) => s.lessonId)?.lessonId; return c.cat.lessons.find((l) => l.id === id)?.globalOrder ?? 1e6; };
  const order = [...groups.keys()].sort((a, b) => (chapterOf(a)?.order ?? 999) - (chapterOf(b)?.order ?? 999));
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/bank?tab=grammar" className="ac-circle" aria-label="Back to grammar"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Level {lv.id.slice(1)} · {lv.titleEn}</b></div><span />
      </header>
      {rules.length === 0 && <div className="ac-empty"><h2>No rules published for this level yet.</h2><p>{lv.description}</p></div>}
      {order.map((k) => {
        const ch = chapterOf(k);
        return (
          <section key={k}>
            <div className="ac-eyebrow">{ch ? `Chapter ${ch.order}` : "Not yet taught in a lesson"}</div>
            <div className="ac-stack">
              {groups.get(k)!.sort((a, b) => taughtAt(a) - taughtAt(b) || a.n - b.n).map((r) => {
                const p = c.rules.get(r.id);
                const intro = !!p?.introducedAt;
                return (
                  <Link key={r.id} href={`/arabic/bank/grammar/rules/${r.id}`} className="ac-card ac-card--link" style={intro ? undefined : { opacity: .55 }}
                    aria-label={`${r.titleEn}${intro ? "" : ", not learnt yet: preview"}`}>
                    <div className="ac-row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div>
                        <b style={{ fontSize: 16.5 }}>{r.titleEn}</b>
                        <div className="ac-muted" style={{ fontSize: 14, marginTop: 2 }}>{intro ? <Rich text={r.short} /> : `${ch ? `Level ${lv.id.slice(1)} · Chapter ${ch.order}` : "Coming in a later lesson"}`}</div>
                      </div>
                      {intro ? <ChevronRight className="ac-muted" /> : <LockFill className="ac-lock" />}
                    </div>
                    {intro && r.stages.length > 1 && <div className="ac-stagebar" aria-label={`${p?.stagesDone.length ?? 0} of ${r.stages.length} stages`}>{r.stages.map((s) => <i key={s.k} data-done={p?.stagesDone.includes(String(s.k)) ?? false} />)}</div>}
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
