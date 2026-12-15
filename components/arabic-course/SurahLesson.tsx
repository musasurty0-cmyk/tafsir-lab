"use client";
/**
 * A sūrah lesson: every word of one sūrah of Juz ʿAmma, so the learner understands all of it.
 * The same scroll as a course lesson: the start, a card for each word not yet known (its dictionary
 * form, meaning, and how it appears in the sūrah), the sūrah to read with every word tappable, then
 * a quiz made from its words, marked in place. Complete puts every word of the sūrah into the
 * vocabulary for review. Text: King Fahd text_qpc_hafs; meanings: Quran.com word by word and
 * Saheeh International.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ChevronLeft } from "lucide-react";
import type { Question, Sentence, Token } from "@/lib/arabic-course/types";
import { grade, stableOrder, type Answer, type GradeResult } from "@/lib/arabic-course/grade";
import type { SurahCard, SurahWord } from "@/lib/services/arabic-course/surah";
import Reader from "./Reader";
import Inspector, { type InspectWord } from "./Inspector";
import QuestionView from "./Questions";
import { api, flipCard } from "./hooks";

interface Data {
  n: number; nameEn: string; nameAr: string; meaning: string;
  ayat: { key: string; n: number; en: string; words: SurahWord[] }[];
  cards: SurahCard[];
}
type Stage = "start" | "cards" | "reading" | "quiz";
const KIND: Record<string, string> = { N: "noun", V: "verb", P: "particle" };

export default function SurahLesson({ data, audioRate, translit }: { data: Data; audioRate: number; translit: boolean }) {
  const router = useRouter();
  const fresh = useMemo(() => data.cards.filter((c) => !c.known), [data.cards]);
  const order: Stage[] = useMemo(() => ["start", ...(fresh.length ? (["cards"] as Stage[]) : []), "reading", "quiz"], [fresh.length]);
  const [stage, setStage] = useState<Stage>("start");
  const idx = order.indexOf(stage);
  const [card, setCard] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const latest = useRef(answers);
  latest.current = answers;
  const [missing, setMissing] = useState<string[]>([]);
  const [marked, setMarked] = useState<GradeResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ added: number; total: number } | null>(null);
  const [pick, setPick] = useState<{ s: string; i: number; word: InspectWord } | null>(null);
  const seed = `surah-${data.n}`;

  // the sūrah as reader sentences: one per āyah, each word tappable with its meaning here
  const sentences: Sentence[] = useMemo(() => data.ayat.map((a) => ({
    id: a.key, ar: a.words.map((w) => w.t).join(" "), en: `(${a.n}) ${a.en}`,
    tokens: a.words.map((w, i): Token => ({ i, t: w.t, sp: i < a.words.length - 1 ? " " : "", lex: w.unit ? `q:${w.unit}` : undefined, gloss: w.gloss, tr: w.tr })),
  })), [data.ayat]);
  const wordAt = (s: string, i: number) => data.ayat.find((a) => a.key === s)?.words[i];
  const cardBy = useMemo(() => new Map(data.cards.map((c) => [c.unit, c])), [data.cards]);
  const status = useMemo(() => Object.fromEntries(data.cards.filter((c) => c.known || done).map((c) => [`q:${c.unit}`, "learning" as const])), [data.cards, done]);

  // the quiz: matching sets (word ↔ meaning) and words in their āyah
  const quiz: Question[] = useMemo(() => {
    const pool = [...fresh, ...data.cards.filter((c) => c.known)];
    const qs: Question[] = [];
    const sets = Math.min(3, Math.floor(pool.length / 4));
    for (let k = 0; k < sets; k++) qs.push({ id: `m${k}`, type: "match", prompt: "Match the words.", pairs: pool.slice(k * 4, k * 4 + 4).map((c) => [c.lemma, shortGloss(c.gloss)] as [string, string]) });
    const inContext = pool.filter((c) => c.example.gloss).slice(0, 5);
    const glosses = [...new Set(data.ayat.flatMap((a) => a.words.map((w) => w.gloss)).filter(Boolean))];
    inContext.forEach((c, k) => {
      const others = stableOrder(glosses.length, `${seed}:${c.unit}`).map((i) => glosses[i]).filter((g) => g !== c.example.gloss).slice(0, 3);
      if (others.length < 2) return;
      qs.push({ id: `c${k}`, type: "choice", prompt: `In ${c.example.key}, [${c.example.t}] means:`, options: [c.example.gloss, ...others], answer: 0, explain: `[${c.lemma}]: ${c.gloss}.` });
    });
    return qs;
  }, [fresh, data.cards, data.ayat, seed]);

  const prev = useRef(idx);
  useEffect(() => {
    if (idx > prev.current) document.getElementById(`stage-${order[idx]}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    prev.current = idx;
  }, [idx, order]);

  const advance = () => setStage(order[Math.min(order.length - 1, idx + 1)]);
  const c = fresh[Math.min(card, fresh.length - 1)];

  const submit = () => {
    const miss = quiz.filter((q) => latest.current[q.id] === undefined || latest.current[q.id] === null).map((q) => q.id);
    setMissing(miss);
    if (miss.length) { document.getElementById(`q-${miss[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setMarked(grade(quiz, latest.current));
    requestAnimationFrame(() => document.getElementById("stage-quiz")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const finish = async () => {
    setSaving(true);
    try { setDone(await api<{ added: number; total: number }>(`surahs/${data.n}`, {})); router.refresh(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    catch { /* the button stays; the words can be finished again */ }
    setSaving(false);
  };

  if (done) return (
    <div className="ac-page" style={{ paddingBottom: 190 }}>
      <h1 className="ac-hero">Sūrah complete</h1>
      <p className="ac-results-sub">You now know every word of Sūrat {data.nameEn}. {done.added > 0 ? `${done.added} new ${done.added === 1 ? "word is" : "words are"} in your vocabulary, ready to review.` : "Its words were already in your vocabulary."}</p>
      <div className="ac-surah-done" lang="ar">{data.nameAr}</div>
      <div className="ac-actionbar"><div className="ac-stack" style={{ gap: 10 }}>
        <Link className="ac-btn" href="/arabic/surahs">Another sūrah <ArrowRight size={20} /></Link>
        <Link className="ac-btn" href="/arabic">Done for now</Link>
      </div></div>
    </div>
  );

  const bar = (() => {
    if (stage === "start") return <button className="ac-btn" onClick={advance}>Start <ChevronDown size={20} /></button>;
    if (stage === "cards") {
      const last = card >= fresh.length - 1;
      return <button className="ac-btn" onClick={() => { if (last) advance(); else { setFlipped(false); setCard(card + 1); } }}>{last ? <>Next <ArrowRight size={20} /></> : <>Next card <ArrowRight size={20} /></>}</button>;
    }
    if (stage === "reading") return <button className="ac-btn" onClick={advance}>Start quiz <ArrowRight size={20} /></button>;
    if (marked) return <button className="ac-btn" onClick={finish} disabled={saving} aria-busy={saving}>{saving ? "Saving…" : <>Complete <Check size={20} /></>}</button>;
    return <>{missing.length > 0 && <p className="ac-actionbar__note" role="alert">Answer every question first: {missing.length} left.</p>}<button className="ac-btn" onClick={submit}>Submit <Check size={20} /></button></>;
  })();

  return (
    <div className="ac-page" style={{ paddingBottom: 160 }}>
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/surahs" className="ac-circle" aria-label="Back to the sūrahs"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Sūrat {data.nameEn}</b><small className="ac-ar" lang="ar">{data.nameAr}</small></div><span />
      </header>
      <h1 className="ac-h1 ac-lesson-title">Sūrat {data.nameEn}<span className="ac-ar ac-ar--lg" lang="ar">{data.nameAr}</span></h1>
      <div className="ac-card ac-objective">
        <div className="ac-tile__label">Objective</div>
        <p>{fresh.length
          ? `Learn the ${fresh.length} ${fresh.length === 1 ? "word" : "words"} of this sūrah you do not know yet (${data.cards.length - fresh.length} of its ${data.cards.length} you know already), then read it understanding every word.`
          : `You know all ${data.cards.length} words of this sūrah. Read it through, then test yourself.`}</p>
      </div>

      {idx >= order.indexOf("cards") && order.includes("cards") && c && (
        <section id="stage-cards" className="ac-reveal" aria-label="Words">
          <div className="ac-eyebrow">The words</div>
          <div className="ac-counter" aria-live="polite">{Math.min(card, fresh.length - 1) + 1} of {fresh.length}</div>
          <div role="button" tabIndex={0} className="ac-flash" aria-label={flipped ? `${c.gloss}. Tap to show the Arabic` : `${c.lemma}. Tap to reveal the meaning`}
            onClick={(e) => flipCard(e.currentTarget as HTMLElement, () => setFlipped((f) => !f))}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}>
            <div className="ac-chips"><span className="ac-chip" data-tone={c.kind === "V" ? "verb" : c.kind === "P" && !c.pronoun ? "particle" : "noun"}>{c.pronoun ? "pronoun" : KIND[c.kind]}</span></div>
            {!flipped ? (
              <>
                <div className="ac-flash__ar" lang="ar">{c.lemma}</div>
                <div className="ac-surah-ex"><span lang="ar">{c.example.t}</span><small>in {c.example.key}</small></div>
              </>
            ) : (
              <>
                <div className="ac-flash__en">{c.gloss}</div>
                <div className="ac-surah-ex"><span lang="ar">{c.example.t}</span><small>{c.example.gloss}</small></div>
                <div className="ac-muted" style={{ fontSize: 13 }}>{c.freq.toLocaleString()} times in the Qurʾān{c.root ? ` · root ${[...c.root].join(" ")}` : ""}</div>
              </>
            )}
          </div>
          <p className="ac-flash__hint">{flipped ? "tap to flip back" : "tap to reveal"}</p>
        </section>
      )}

      {idx >= order.indexOf("reading") && (
        <section id="stage-reading" className="ac-reveal" aria-label="The sūrah">
          <div className="ac-eyebrow">Read the sūrah</div>
          <p className="ac-muted" style={{ margin: "-4px 0 12px" }}>Tap any word to see its meaning here.</p>
          <Reader kind="description" titleAr={data.nameAr} sentences={sentences} status={status} selected={pick ? { s: pick.s, i: pick.i } : null} audioRate={audioRate}
            onPick={(s, t) => {
              const w = wordAt(s.id, t.i); const cd = w?.unit ? cardBy.get(w.unit) : undefined;
              setPick({ s: s.id, i: t.i, word: { surface: t.t, gloss: t.gloss, tr: t.tr, itemId: t.lex, lemma: cd?.lemma, root: cd?.root, quranCount: cd?.freq ?? null, ref: s.id, source: "Meaning: Quran.com word by word", unknown: !t.lex } });
            }} />
        </section>
      )}

      {stage === "quiz" && (
        <section id="stage-quiz" className="ac-reveal" aria-label="Quiz">
          <div className="ac-eyebrow">Quiz</div>
          <p className="ac-muted" style={{ margin: "-4px 0 0", fontSize: 13 }}>{marked ? `${marked.results.filter((r) => r.correct).length}/${marked.results.length} correct.` : "Answer every question, then submit."}</p>
          {quiz.map((q, i) => (
            <QuestionView key={q.id} q={q} n={i + 1} seed={seed} answer={answers[q.id]} missing={missing.includes(q.id)} result={marked?.results[i]} locked={!!marked}
              onChange={(a) => { setAnswers({ ...latest.current, [q.id]: a }); setMissing((m) => m.filter((x) => x !== q.id)); }} />
          ))}
        </section>
      )}

      <div className="ac-actionbar"><div>{bar}</div></div>
      {pick && <Inspector word={pick.word} stagesDone={new Set()} teaching={[]} advanced={false} showTranslit={translit}
        inVocab={!!pick.word.itemId && (!!status[pick.word.itemId])} onVocabChange={() => {}} onClose={() => setPick(null)} />}
    </div>
  );
}

/** the corpus gloss, trimmed for a match card ("a book; a scripture" → "a book") */
function shortGloss(g: string) { return g.split(/[;,]/)[0].trim(); }
