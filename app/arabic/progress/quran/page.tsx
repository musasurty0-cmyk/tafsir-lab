import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import { Donut, StatusList, STATUS_TEXT, WordRow } from "@/components/arabic-course/bits";

export default async function QuranWords({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const mastered = m === "1";
  const { userId } = await getSession();
  const ws = await Learner.words(userId);
  const cov = Learner.quranCoverage(ws, mastered);
  // one row per corpus unit: two course words for the same unit count once
  const seen = new Set<string>();
  const qws = ws.filter((w) => w.quran && !seen.has(w.quran) && seen.add(w.quran) && (!mastered || w.status === "mastered"));
  const counts = Learner.statusCounts(qws);
  const kind = (k: "P" | "N" | "V", label: string) => (
    <div className="ac-tile">
      <div className="ac-tile__label">{label}</div>
      <div className="ac-tile__value" style={{ fontSize: 22 }}>{cov.byKind[k].pct.toFixed(1)}%</div>
      <div className="ac-tile__note">{cov.byKind[k].known} of {cov.byKind[k].total.toLocaleString()}</div>
      <div className="ac-bar" style={{ marginTop: 8 }}><i style={{ width: `${cov.byKind[k].pct}%`, background: "var(--a-ink)" }} /></div>
    </div>
  );
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/progress" className="ac-circle" aria-label="Back to progress"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Quranic Words</b></div><span />
      </header>
      {!cov.available ? <div className="ac-empty"><h2>Coverage unavailable</h2><p>The Qurʾān word data could not be loaded.</p></div> : (
        <>
          <div className="ac-row" style={{ justifyContent: "center", marginBottom: 12 }}>
            <div className="ac-seg-ctl" role="tablist">
              <Link role="tab" aria-selected={!mastered} href="/arabic/progress/quran" style={{ display: "grid", placeItems: "center", height: 40, padding: "0 18px", borderRadius: 999, fontWeight: 600, ...(mastered ? { color: "var(--a-ink-2)" } : { background: "var(--a-card-3)" }) }}>Met</Link>
              <Link role="tab" aria-selected={mastered} href="/arabic/progress/quran?m=1" style={{ display: "grid", placeItems: "center", height: 40, padding: "0 18px", borderRadius: 999, fontWeight: 600, ...(!mastered ? { color: "var(--a-ink-2)" } : { background: "var(--a-card-3)" }) }}>Mastered</Link>
            </div>
          </div>
          <div className="ac-grid2">
            <div className="ac-tile"><div className="ac-tile__label">By frequency</div><div className="ac-tile__value">{cov.weighted.toFixed(1)}%</div><div className="ac-tile__note">Weighted by use</div></div>
            <div className="ac-tile"><div className="ac-tile__label">By word</div><div className="ac-tile__value">{cov.distinct.known} / {cov.distinct.total.toLocaleString()}</div><div className="ac-tile__note">Each word once</div></div>
          </div>
          <p className="ac-muted" style={{ fontSize: 14.5, lineHeight: 1.6 }}>By frequency, a word that appears 100 times in the Qurʾān counts 100 times as much as a word that appears once. By word, every different word counts the same. A word counts once its dictionary form is in your vocabulary{mastered ? " and mastered" : ""}; this measures words you have met, not understanding of the Qurʾān.</p>
          <div className="ac-eyebrow">By kind</div>
          <div className="ac-grid3">{kind("P", "Particles")}{kind("N", "Nouns")}{kind("V", "Verbs")}</div>
          <div className="ac-eyebrow">Your Quranic words</div>
          <div className="ac-row" style={{ gap: 18 }}><Donut counts={counts} /><StatusList counts={counts} /></div>
          {qws.length === 0 && <div className="ac-empty"><h2>{mastered ? "No mastered Qurʾān words yet." : "No Qurʾān words yet."}</h2><p>Finish a lesson: most first words, like هٰذَا and فِي, are in the Qurʾān.</p></div>}
          {["new", "needs_practice", "learning", "mastered"].map((s) => {
            const g = qws.filter((w) => w.status === s);
            if (!g.length) return null;
            return (
              <section key={s}>
                <div className={`ac-row ac-status-${s}`} style={{ gap: 8, margin: "22px 0 10px", fontWeight: 600 }}><i className="ac-dot" />{STATUS_TEXT[s as keyof typeof STATUS_TEXT][0].toUpperCase() + STATUS_TEXT[s as keyof typeof STATUS_TEXT].slice(1)} <span className="ac-muted">({g.length})</span></div>
                {g.sort((a, b) => (b.quranCount ?? 0) - (a.quranCount ?? 0)).map((w) => <WordRow key={w.itemId} w={w} href={`/arabic/dictionary/words/${encodeURIComponent(w.itemId)}/quran`} />)}
              </section>
            );
          })}
          <p className="ac-muted" style={{ fontSize: 12.5, marginTop: 24 }}>Counted over {cov.occurrences.total.toLocaleString()} words of the Qurʾān, each under the dictionary form of its stem (Quranic Arabic Corpus, GPL). Attached letters such as wa- and bi- are not counted separately; the disconnected opening letters are left out.</p>
        </>
      )}
    </div>
  );
}
