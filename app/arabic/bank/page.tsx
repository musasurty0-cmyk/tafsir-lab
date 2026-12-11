import Link from "next/link";
import { ListFilter, Lock } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import VocabBank from "@/components/arabic-course/VocabBank";
import { levelOrder } from "@/lib/arabic-course/progress";

export default async function BankPage({ searchParams }: { searchParams: Promise<{ tab?: string; filter?: string }> }) {
  const { tab, filter } = await searchParams;
  const grammar = tab === "grammar";
  const { userId } = await getSession();
  const seg = (
    <div className="ar-row" style={{ justifyContent: "center", position: "relative" }}>
      <div className="ar-seg-ctl" role="tablist" aria-label="Bank">
        <Link role="tab" aria-selected={!grammar} href="/arabic/bank" style={{ display: "grid", placeItems: "center", height: 44, padding: "0 22px", borderRadius: 999, fontWeight: 600, ...(grammar ? { color: "var(--a-ink-2)" } : { background: "var(--a-card-3)" }) }}>Vocabulary</Link>
        <Link role="tab" aria-selected={grammar} href="/arabic/bank?tab=grammar" style={{ display: "grid", placeItems: "center", height: 44, padding: "0 22px", borderRadius: 999, fontWeight: 600, ...(!grammar ? { color: "var(--a-ink-2)" } : { background: "var(--a-card-3)" }) }}>Grammar</Link>
      </div>
    </div>
  );
  if (!grammar) {
    const ws = await Learner.words(userId);
    return (
      <div className="ar-page">
        {seg}
        <h1 className="ar-h1" style={{ marginTop: 22 }}>Vocabulary</h1>
        <VocabBank words={ws} counts={Learner.statusCounts(ws)} />
      </div>
    );
  }
  const c = await Learner.course(userId);
  const introduced = (id: string) => !!c.rules.get(id)?.introducedAt;
  const next = c.cat.lessons.find((l) => l.id === c.state.next);
  const filt = ["introduced", "progress", "practised"].includes(filter ?? "") ? filter : "all";
  const keep = (id: string, stages: number) => {
    const r = c.rules.get(id);
    if (filt === "introduced") return !!r?.introducedAt;
    if (filt === "progress") return !!r?.introducedAt && (r.stagesDone.length < stages);
    if (filt === "practised") return (r?.practiceBest ?? null) !== null;
    return true;
  };
  const learned = c.cat.rules.filter((r) => introduced(r.id)).length;
  return (
    <div className="ar-page">
      {seg}
      <div className="ar-row" style={{ justifyContent: "space-between", marginTop: 22 }}>
        <h1 className="ar-h1">Grammar</h1>
        <details style={{ position: "relative" }}>
          <summary className="ar-circle" style={{ listStyle: "none" }} aria-label="Filter rules"><ListFilter /></summary>
          <div className="ar-card" style={{ position: "absolute", right: 0, top: 54, zIndex: 10, display: "grid", gap: 6, minWidth: 200 }}>
            {[["all", "All rules"], ["introduced", "Introduced"], ["progress", "In progress"], ["practised", "Practised"]].map(([k, l]) => (
              <Link key={k} href={`/arabic/bank?tab=grammar${k === "all" ? "" : `&filter=${k}`}`} className="ar-link" aria-current={filt === k ? "true" : undefined}>{filt === k ? "✓ " : ""}{l}</Link>
            ))}
          </div>
        </details>
      </div>
      <p className="ar-sub">{learned} of {c.cat.rules.length} published rules learned · 110 in the roadmap</p>
      <div className="ar-stack" style={{ marginTop: 18 }}>
        {c.cat.levels.filter((lv) => lv.id !== "L1").map((lv) => {
          const rs = c.cat.rules.filter((r) => r.levelId === lv.id && keep(r.id, r.stages.length));
          const total = c.cat.rules.filter((r) => r.levelId === lv.id).length;
          const done = c.cat.rules.filter((r) => r.levelId === lv.id && introduced(r.id)).length;
          const locked = done === 0 && levelOrder(lv.id) > levelOrder(next?.levelId ?? "L2");
          return (
            <Link key={lv.id} href={`/arabic/bank/grammar/${lv.id}${filt !== "all" ? `?filter=${filt}` : ""}`} className="ar-card ar-card--link" style={locked ? { opacity: .5 } : undefined}>
              <div className="ar-row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 17 }}>Level {lv.id.slice(1)} · {lv.titleEn}</b>{locked && <Lock className="ar-lock" aria-label="Not started: preview only" />}</div>
              <div className="ar-bar" style={{ marginTop: 12 }}><i style={{ width: `${total ? (100 * done) / total : 0}%`, background: "var(--a-ink)" }} /></div>
              <div className="ar-muted" style={{ fontSize: 13.5, marginTop: 8 }}>{total ? `${done} of ${total} learned` : "No rules published for this level yet"}{filt !== "all" ? ` · ${rs.length} shown` : ""}</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
