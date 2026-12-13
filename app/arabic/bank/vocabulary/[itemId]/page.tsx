import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ChevronLeft } from "lucide-react";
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
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/bank" className="ac-circle" aria-label="Back to vocabulary"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Word</b></div><span />
      </header>
      <div className="ac-card" style={{ textAlign: "center" }}>
        <div className="ac-chips">{l && [l.pos, ...l.chips].map((c) => { const d = CHIP.get(c); return d ? <span key={c} className="ac-chip" data-tone={chipTone(d)} title={d.en}>{d.label}</span> : null; })}</div>
        <div className="ac-sheet__word" lang="ar">{ar}</div>
        {l?.tr && <div className="ac-tr">{l.tr}</div>}
        <div className="ac-sheet__gloss">{l?.gloss ?? u?.gloss}</div>
        {l?.senses.length ? <p className="ac-muted" style={{ margin: "6px 0 0" }}>Also: {l.senses.join("; ")}</p> : null}
        <div style={{ display: "flex", justifyContent: "center" }}><WordActions itemId={itemId} inVocab={!!mine} origin={mine?.origin ?? null} bookmarked={!!mine?.bookmarked} /></div>
      </div>
      {mine && (
        <div className="ac-grid2" style={{ marginTop: 12 }}>
          <div className={`ac-tile ac-status-${mine.status}`} title="Learning score: grows with how long you can remember the word; 100 once mastered">
            <div className="ac-tile__label">Status</div>
            <div className="ac-tile__value" style={{ fontSize: 20 }}><i className="ac-dot" /> {STATUS_TEXT[mine.status]}</div>
            <div className="ac-tile__note">{mine.status === "new" ? "Not reviewed yet" : `Learning score ${mine.score}`}</div>
          </div>
          <div className="ac-tile">
            <div className="ac-tile__label">Next review</div>
            <div className="ac-tile__value" style={{ fontSize: 20 }}>{mine.due ? new Date(mine.due).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "–"}</div>
            <div className="ac-tile__note">{mine.due && new Date(mine.due) <= new Date() ? "Due now" : "Scheduled by FSRS"}</div>
          </div>
        </div>
      )}
      {l && l.forms.length > 0 && (
        <>
          <div className="ac-eyebrow">Forms</div>
          <div className="ac-card">
            <table className="ac-table"><tbody>
              {l.forms.map((f, i) => <tr key={i}><td className="ac-muted">{KIND[f.kind] ?? f.kind}</td><td className="ac-ar ac-ar--md" style={{ textAlign: "right" }}>{f.ar}</td><td className="ac-muted">{f.gloss ?? ""}</td></tr>)}
            </tbody></table>
          </div>
        </>
      )}
      <div className="ac-eyebrow">Details</div>
      <div className="ac-card ac-stack">
        {root ? <div className="ac-row" style={{ justifyContent: "space-between" }}><span className="ac-muted">Root</span><Link className="ac-link" href={`/arabic/dictionary/roots/${encodeURIComponent(root)}`}><span className="ac-ar ac-ar--md" style={{ letterSpacing: ".3em" }}>{[...root].join(" ")}</span> Word family ›</Link></div>
          : <div className="ac-row" style={{ justifyContent: "space-between" }}><span className="ac-muted">Root</span><span>None: {l?.pos === "particle" ? "particles" : "this word"} has no root</span></div>}
        {l?.pattern && <div className="ac-row" style={{ justifyContent: "space-between" }}><span className="ac-muted">Pattern</span><span className="ac-ar ac-ar--md">{l.pattern}</span></div>}
        <div className="ac-row" style={{ justifyContent: "space-between" }}><span className="ac-muted">In the Qurʾān</span>
          {u ? <Link className="ac-link" href={`/arabic/dictionary/words/${encodeURIComponent(itemId)}/quran`}><BookOpen size={16} /> {u.freq.toLocaleString()} times ›</Link> : <span>{l?.quran === null ? "Not in the Qurʾān" : "Not matched to the Qurʾān"}</span>}</div>
        {lessons.length > 0 && <div className="ac-row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}><span className="ac-muted">Taught in</span><span style={{ textAlign: "right" }}>{lessons.map((x) => <Link key={x!.id} className="ac-link" style={{ display: "block" }} href={`/arabic/lessons/${x!.id}`}>{x!.titleEn}</Link>)}</span></div>}
        {l?.source && <div className="ac-row" style={{ justifyContent: "space-between" }}><span className="ac-muted">Source</span><span className="ac-muted">{l.source.kind === "roadmap" ? `Roadmap word list, topic ${l.topic}` : "TafsirLab"}</span></div>}
      </div>
    </div>
  );
}
