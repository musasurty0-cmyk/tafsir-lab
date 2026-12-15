"use client";
/**
 * A root as the reference's dictionary shows it (owner's screenshots, 14 Dec 2026):
 * a large root card, then VERBS (أفعال) by form, I, III, VIII, X, and NOUNS (أسماء).
 * Each entry opens in place: a verb shows its present, command and maṣdar; a noun its
 * chips and plural; both show where the course teaches it ("2.4.1") and a + to save it.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, ChevronRight, Plus } from "lucide-react";
import type { FamilyMember } from "@/lib/services/arabic-course/dictionary";
import { transliterate } from "@/lib/arabic-course/arabic";
import { rootLatin } from "@/lib/arabic-course/dict-search";
import { api } from "./hooks";

const STATUS_LABEL: Record<string, string> = { new: "New", needs_practice: "Needs practice", learning: "Learning", mastered: "Mastered" };
const FORM_LABEL: Record<string, string> = { present: "Present", imperative: "Command", masdar: "Maṣdar", past: "Past", pl: "Plural", pl2: "Plural", dual: "Dual", fem: "Feminine", fem_pl: "Fem. plural", masc_pl: "Masc. plural", sing: "Singular", variant: "Also" };
const CHIP_LABEL: Record<string, string> = { sing: "sing.", pl: "pl.", dual: "dual", masc: "masc.", fem: "fem.", noun: "noun", verb: "verb", particle: "particle" };

const tr = (f: { ar: string; tr?: string }) => f.tr || transliterate(f.ar);

export default function RootView({ root, total, verbs, nouns }: { root: string; total: number | null; verbs: FamilyMember[]; nouns: FamilyMember[] }) {
  return (
    <div className="ac-root">
      <div className="ac-root__card">
        {total ? <span className="ac-badge ac-root__count"><BookOpen aria-hidden="true" />{total}</span> : null}
        <div className="ac-root__ar" lang="ar">{root}</div>
        <div className="ac-muted">{rootLatin(root).replace(/[-\s]/g, "")}</div>
      </div>
      {verbs.length > 0 && <Section title="Verbs" ar="أفعال" items={verbs} />}
      {nouns.length > 0 && <Section title="Nouns" ar="أسماء" items={nouns} />}
    </div>
  );
}

function Section({ title, ar, items }: { title: string; ar: string; items: FamilyMember[] }) {
  return (
    <section>
      <div className="ac-root__head"><span className="ac-tile__label">{title}</span><span className="ac-ar" lang="ar">{ar}</span></div>
      <div className="ac-stack" style={{ gap: 10 }}>{items.map((m) => <Entry key={m.itemId} m={m} />)}</div>
    </section>
  );
}

function Entry({ m }: { m: FamilyMember }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(!!m.status);
  const [busy, setBusy] = useState(false);
  const verb = m.pos === "verb";
  const present = m.detail.find((f) => f.kind === "present");
  const head = verb && present ? `${m.ar}، ${present.ar}` : m.ar;
  const headTr = verb && present ? `${m.tr}, ${present.tr || transliterate(present.ar, false)}` : m.tr;
  // nouns: "fem. كَاتِبَة pl. كُتَّاب" under the word, "kātib f. kātiba pl. kuttāb" under that
  const nounForms = verb ? [] : m.detail.filter((f) => ["fem", "pl", "pl2", "dual"].includes(f.kind)).slice(0, 2);
  const add = async () => {
    setBusy(true);
    try { await api("words", { action: "add", itemId: m.itemId }); setSaved(true); router.refresh(); } catch { /* the button stays */ }
    setBusy(false);
  };
  return (
    <div className="ac-entry" data-open={open || undefined}>
      <button type="button" className="ac-entry__top" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="ac-entry__main">
          <span className="ac-row" style={{ gap: 14 }}>
            {verb && m.vform && <b className="ac-entry__form">{m.vform}</b>}
            <span className="ac-entry__ar" lang="ar">{head}</span>
          </span>
          {nounForms.length > 0 && (
            <span className="ac-entry__forms">{nounForms.map((f) => <span key={f.kind + f.ar}><small>{f.kind === "fem" ? "fem." : f.kind === "dual" ? "dual" : "pl."}</small> <span lang="ar">{f.ar}</span></span>)}</span>
          )}
          <span className="ac-entry__tr">{headTr}{nounForms.map((f) => ` ${f.kind === "fem" ? "f." : "pl."} ${tr(f)}`).join("")}</span>
          <span className="ac-entry__gloss">{m.gloss}</span>
          {m.quranCount ? <span className="ac-badge" style={{ marginTop: 8 }}><BookOpen aria-hidden="true" />{m.quranCount}</span> : null}
        </span>
        {open ? <ChevronDown size={18} className="ac-muted" /> : <ChevronRight size={18} className="ac-muted" />}
      </button>
      {open && (
        <div className="ac-entry__more">
          <div className="ac-row" style={{ gap: 6, flexWrap: "wrap" }}>
            <span className="ac-chip" data-tone={verb ? "verb" : "noun"}>{verb ? "verb" : m.pos}</span>
            {m.chips.filter((c) => CHIP_LABEL[c] && c !== m.pos).map((c) => <span key={c} className="ac-chip" data-tone={c === "masc" ? "blue" : c === "fem" ? "pink" : "lavender"}>{CHIP_LABEL[c]}</span>)}
          </div>
          {m.detail.filter((f) => f.kind !== "variant").length > 0 && (
            <dl className="ac-entry__table">
              {m.detail.filter((f) => f.kind !== "variant").map((f) => (
                <div key={f.kind + f.ar}><dt>{FORM_LABEL[f.kind] ?? f.kind}</dt><dd lang="ar">{f.ar}</dd></div>
              ))}
            </dl>
          )}
          {m.senses.length > 0 && <p className="ac-muted" style={{ fontSize: 13.5, margin: "10px 0 0" }}>Also: {m.senses.join("; ")}</p>}
          <div className="ac-row" style={{ justifyContent: "space-between", marginTop: 12 }}>
            <span className="ac-row" style={{ gap: 8 }}>
              {m.lessonRef && <span className="ac-entry__ref" title="Where the course teaches it: level, chapter, lesson">{m.lessonRef}</span>}
              {saved && <span className={`ac-row ac-status-${m.status ?? "new"}`} style={{ gap: 6, fontSize: 13 }}><i className="ac-dot" style={{ width: 7, height: 7 }} />{STATUS_LABEL[m.status ?? "new"]}</span>}
            </span>
            {saved
              ? <span className="ac-entry__btn ac-entry__btn--on" aria-label="In your vocabulary"><Check size={16} /></span>
              : <button type="button" className="ac-entry__btn" onClick={add} disabled={busy} aria-label="Add to my vocabulary"><Plus size={16} /></button>}
          </div>
        </div>
      )}
    </div>
  );
}
