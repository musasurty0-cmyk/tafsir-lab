import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Lightbulb } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";
import Tree from "@/components/arabic-course/Tree";
import Rich from "@/components/arabic-course/Rich";
import RuleExercises from "@/components/arabic-course/RuleExercises";
import { highlight } from "@/components/arabic-course/LessonPlayer";
import { CHIP, chipTone } from "@/lib/arabic-course/chips";
import { transliterate } from "@/lib/arabic-course/arabic";

export default async function RulePage({ params }: { params: Promise<{ ruleId: string }> }) {
  const { ruleId } = await params;
  const { userId } = await getSession();
  const c = await Learner.course(userId);
  const meta = c.cat.rules.find((r) => r.id === ruleId);
  if (!meta) notFound();
  const rule = await Content.rule(ruleId);
  const p = c.rules.get(ruleId);
  const intro = !!p?.introducedAt;
  const first = rule.stages.find((s) => s.lessonId)?.lessonId ?? null;
  const lessonName = (id: string | null) => { const l = c.cat.lessons.find((x) => x.id === id); if (!l) return null; const ch = c.cat.chapters.find((x) => x.id === l.chapterId); return { l, label: `Level ${l.levelId.slice(1)}, Chapter ${ch?.order}, Lesson ${l.order}` }; };
  return (
    <div className="ar-page" id="top" style={{ paddingBottom: 170 }}>
      <header className="ar-top">
        <Link href={`/arabic/bank/grammar/${meta.levelId}`} className="ar-circle" aria-label="Back to the level"><ArrowLeft /></Link>
        <div className="ar-top__title"><b>{rule.titleEn}</b></div><span />
      </header>
      {!intro && (
        <div className="ar-card" role="note" style={{ marginBottom: 12 }}>
          <b>Preview.</b> You have not reached this rule yet. {first ? <>It is taught in <Link className="ar-link" href={`/arabic/lessons/${first}`}>{lessonName(first)?.l.titleEn}</Link>.</> : "Its lesson is not published yet."} Reading it here does not count it as learnt.
        </div>
      )}
      <div className="ar-card">
        <div className="ar-tile__label">Rule {rule.n}</div>
        <h1 className="ar-h2" style={{ margin: "6px 0 8px", lineHeight: 1.9 }}>{rule.titleEn} <span className="ar-inline">{rule.titleAr}</span></h1>
        {rule.tr && <div className="ar-tr" style={{ fontSize: 14 }}>{rule.tr}</div>}
        <p className="ar-prose" style={{ margin: "6px 0 0" }}><Rich text={rule.short} /></p>
      </div>
      {rule.diagram && <div className="ar-card" style={{ marginTop: 12 }}><Tree tree={rule.diagram} /></div>}
      <div className="ar-card ar-prose" style={{ marginTop: 12 }}>
        {rule.explain.map((part, i) => part.kind === "text" ? <p key={i}><Rich text={part.text} /></p>
          : part.kind === "bullets" ? <ul key={i}>{part.items.map((x, k) => <li key={k}><Rich text={x} /></li>)}</ul>
          : part.kind === "tip" ? <div key={i} className="ar-tip"><Lightbulb /><Rich text={part.text} /></div>
          : part.kind === "table" ? <div key={i} style={{ overflowX: "auto" }}><table className="ar-table"><thead><tr>{part.head.map((h, k) => <th key={k}>{h}</th>)}</tr></thead><tbody>{part.rows.map((r, k) => <tr key={k}>{r.map((x, j) => <td key={j}><Rich text={x} /></td>)}</tr>)}</tbody></table></div>
          : part.kind === "examples" ? <div key={i} className="ar-examples">{part.items.map((x, k) => <div key={k} className="ar-example"><span className="ar-muted">{x.en}</span><span className="ar-ar ar-ar--md">{highlight(x.ar, x.target)}</span></div>)}</div>
          : null)}
        {rule.mistakes?.length ? <><div className="ar-eyebrow" style={{ marginTop: 14 }}>Common mistakes</div><ul>{rule.mistakes.map((m, i) => <li key={i}><Rich text={m} /></li>)}</ul></> : null}
      </div>
      <div className="ar-eyebrow">Examples</div>
      <div className="ar-stack">
        {rule.examples.map((x, i) => (
          <div key={i} className="ar-card">
            <div className="ar-ar ar-ar--lg" style={{ textAlign: "right" }}>{highlight(x.ar, x.target)}</div>
            <div className="ar-tr" style={{ marginTop: 4 }}>{transliterate(x.ar, false)}</div>
            <div>{x.en}</div>
          </div>
        ))}
      </div>
      {rule.terms.length > 0 && (
        <>
          <div className="ar-eyebrow">Grammar terms</div>
          <div className="ar-card ar-stack">
            {rule.terms.map((t, i) => <div key={i} className="ar-row" style={{ gap: 18 }}><span className="ar-ar ar-ar--md" style={{ minWidth: 120, textAlign: "right" }}>{t.ar}</span><span><b>{t.en}</b><br /><span className="ar-tr" style={{ fontSize: 13.5 }}>{transliterate(t.ar)}</span></span></div>)}
          </div>
        </>
      )}
      {rule.chips.length > 0 && (
        <>
          <div className="ar-eyebrow">Chips for this rule</div>
          <div className="ar-chips" style={{ justifyContent: "flex-start" }}>
            {rule.chips.map((ch) => { const d = CHIP.get(ch.id); return d ? <span key={ch.id} className="ar-chip" data-tone={chipTone(d)} data-mode={p?.stagesDone.includes(String(ch.stage ?? 1)) ? "known" : "preview"} title={`${d.en}. Unlocks at stage ${ch.stage ?? 1}.`}>{d.label}</span> : null; })}
          </div>
        </>
      )}
      <div className="ar-stagebar" style={{ marginTop: 18 }} aria-hidden="true">{rule.stages.map((s) => <i key={s.k} data-done={p?.stagesDone.includes(String(s.k)) ?? false} />)}</div>
      <p className="ar-muted" style={{ fontSize: 14, margin: "10px 0 6px" }}>This rule is learnt in {rule.stages.length} {rule.stages.length === 1 ? "stage" : "stages"}:</p>
      <ol className="ar-stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {rule.stages.map((s) => {
          const done = p?.stagesDone.includes(String(s.k));
          const ln = lessonName(s.lessonId);
          return (
            <li key={s.k} className="ar-row" style={{ alignItems: "flex-start", opacity: done ? 1 : .55 }}>
              <b style={{ width: 18 }}>{s.k}</b>
              <div className="ar-grow"><div style={{ fontWeight: 600 }}>{s.label}</div>
                <div className="ar-muted" style={{ fontSize: 13.5 }}>{ln ? <Link className="ar-link" style={{ fontWeight: 400 }} href={`/arabic/lessons/${ln.l.id}`}>{ln.l.titleEn}: {ln.label}</Link> : "Lesson not published yet"}</div></div>
              {done && <Check size={18} aria-label="Done" />}
            </li>
          );
        })}
      </ol>
      {p?.masteredAt && <p className="ar-muted" style={{ marginTop: 12 }}>Mastered: every stage done and 80% or more in practice.</p>}
      <RuleExercises ruleId={rule.id} questions={rule.exercises} />
    </div>
  );
}
