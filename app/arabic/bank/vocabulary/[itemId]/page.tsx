import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";
import WordActions from "@/components/arabic-course/WordActions";
import { STATUS_TEXT } from "@/components/arabic-course/bits";
import { CHIP, chipTone } from "@/lib/arabic-course/chips";

const KIND: Record<string, string> = { sing: "singular", pl: "plural", pl2: "plural (also)", dual: "dual", fem: "feminine", fem_pl: "feminine plural", masc_pl: "masculine plural", past: "past", present: "present", imperative: "command", masdar: "verbal noun", variant: "variant" };

export default async function WordPage({ params }: { params: Promise<{ itemId: string }> }) {
  const { itemId: raw } = await params;
  const itemId = decodeURIComponent(raw);
  const { userId } = await getSession();
  const [lex, ws, cat] = await Promise.all([Content.lexicon(), Learner.words(userId), Content.catalog()]);
  const mine = ws.find((w) => w.itemId === itemId) ?? null;
  const l = lex.get(itemId);
  const unit = itemId.startsWith("q:") ? itemId.slice(2) : l?.quran ?? null;
  const u = unit ? Learner.unitInfo(unit) : null;
  if (!l && !u) notFound();
  const ar = l?.lemma ?? unit!.split("|")[1];
  const root = l?.root ?? (unit?.split("|")[0] || null);
  const lessons = (l?.lessons ?? []).map((id) => cat.lessons.find((x) => x.id === id)).filter(Boolean);
  return (
    <div className="ar-page">
      <header className="ar-top">
        <Link href="/arabic/bank" className="ar-circle" aria-label="Back to vocabulary"><ArrowLeft /></Link>
        <div className="ar-top__title"><b>Word</b></div><span />
      </header>
      <div className="ar-card" style={{ textAlign: "center" }}>
        <div className="ar-chips">{l && [l.pos, ...l.chips].map((c) => { const d = CHIP.get(c); return d ? <span key={c} className="ar-chip" data-tone={chipTone(d)} title={d.en}>{d.label}</span> : null; })}</div>
        <div className="ar-sheet__word" lang="ar">{ar}</div>
        {l?.tr && <div className="ar-tr">{l.tr}</div>}
        <div className="ar-sheet__gloss">{l?.gloss ?? u?.gloss}</div>
        {l?.senses.length ? <p className="ar-muted" style={{ margin: "6px 0 0" }}>Also: {l.senses.join("; ")}</p> : null}
        <div style={{ display: "flex", justifyContent: "center" }}><WordActions itemId={itemId} inVocab={!!mine} origin={mine?.origin ?? null} bookmarked={!!mine?.bookmarked} /></div>
      </div>
      {mine && (
        <div className="ar-grid2" style={{ marginTop: 12 }}>
          <div className={`ar-tile ar-status-${mine.status}`} title="Learning score: grows with how long you can remember the word; 100 once mastered">
            <div className="ar-tile__label">Status</div>
            <div className="ar-tile__value" style={{ fontSize: 20 }}><i className="ar-dot" /> {STATUS_TEXT[mine.status]}</div>
            <div className="ar-tile__note">{mine.status === "new" ? "Not reviewed yet" : `Learning score ${mine.score}`}</div>
          </div>
          <div className="ar-tile">
            <div className="ar-tile__label">Next review</div>
            <div className="ar-tile__value" style={{ fontSize: 20 }}>{mine.due ? new Date(mine.due).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "–"}</div>
            <div className="ar-tile__note">{mine.due && new Date(mine.due) <= new Date() ? "Due now" : "Scheduled by FSRS"}</div>
          </div>
        </div>
      )}
      {l && l.forms.length > 0 && (
        <>
          <div className="ar-eyebrow">Forms</div>
          <div className="ar-card">
            <table className="ar-table"><tbody>
              {l.forms.map((f, i) => <tr key={i}><td className="ar-muted">{KIND[f.kind] ?? f.kind}</td><td className="ar-ar ar-ar--md" style={{ textAlign: "right" }}>{f.ar}</td><td className="ar-muted">{f.gloss ?? ""}</td></tr>)}
            </tbody></table>
          </div>
        </>
      )}
      <div className="ar-eyebrow">Details</div>
      <div className="ar-card ar-stack">
        {root ? <div className="ar-row" style={{ justifyContent: "space-between" }}><span className="ar-muted">Root</span><Link className="ar-link" href={`/arabic/dictionary/roots/${encodeURIComponent(root)}`}><span className="ar-ar ar-ar--md" style={{ letterSpacing: ".3em" }}>{[...root].join(" ")}</span> Word family ›</Link></div>
          : <div className="ar-row" style={{ justifyContent: "space-between" }}><span className="ar-muted">Root</span><span>None: {l?.pos === "particle" ? "particles" : "this word"} has no root</span></div>}
        {l?.pattern && <div className="ar-row" style={{ justifyContent: "space-between" }}><span className="ar-muted">Pattern</span><span className="ar-ar ar-ar--md">{l.pattern}</span></div>}
        <div className="ar-row" style={{ justifyContent: "space-between" }}><span className="ar-muted">In the Qurʾān</span>
          {u ? <Link className="ar-link" href={`/arabic/dictionary/words/${encodeURIComponent(itemId)}/quran`}><BookOpen size={16} /> {u.freq.toLocaleString()} times ›</Link> : <span>{l?.quran === null ? "Not in the Qurʾān" : "Not matched to the Qurʾān"}</span>}</div>
        {lessons.length > 0 && <div className="ar-row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}><span className="ar-muted">Taught in</span><span style={{ textAlign: "right" }}>{lessons.map((x) => <Link key={x!.id} className="ar-link" style={{ display: "block" }} href={`/arabic/lessons/${x!.id}`}>{x!.titleEn}</Link>)}</span></div>}
        {l?.source && <div className="ar-row" style={{ justifyContent: "space-between" }}><span className="ar-muted">Source</span><span className="ar-muted">{l.source.kind === "roadmap" ? `Roadmap word list, topic ${l.topic}` : "TafsirLab"}</span></div>}
      </div>
    </div>
  );
}
