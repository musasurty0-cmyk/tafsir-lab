import { LockFill } from "@/components/arabic-course/bits";
import Link from "next/link";
import { ListFilter } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import VocabTab, { BankTabs } from "@/components/arabic-course/VocabTab";
import { levelOrder } from "@/lib/arabic-course/progress";

export default async function BankPage({ searchParams }: { searchParams: Promise<{ tab?: string; filter?: string }> }) {
  const { tab, filter } = await searchParams;
  const grammar = tab === "grammar";
  const { userId } = await getSession();
  if (!grammar) {
    const ws = await Learner.words(userId);
    return <VocabTab words={ws} counts={Learner.statusCounts(ws)} />;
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
    <div className="ac-page">
      <BankTabs grammar right={
        <details style={{ position: "relative" }}>
          <summary className="ac-circle" style={{ listStyle: "none", width: 52, height: 52 }} aria-label="Filter rules"><ListFilter /></summary>
          <div className="ac-card" style={{ position: "absolute", right: 0, top: 58, zIndex: 10, display: "grid", gap: 8, minWidth: 200 }}>
            {[["all", "All rules"], ["introduced", "Introduced"], ["progress", "In progress"], ["practised", "Practised"]].map(([k, l]) => (
              <Link key={k} href={`/arabic/bank?tab=grammar${k === "all" ? "" : `&filter=${k}`}`} className="ac-link" aria-current={filt === k ? "true" : undefined}>{filt === k ? "✓ " : ""}{l}</Link>
            ))}
          </div>
        </details>} />
      <h1 className="ac-h1" style={{ marginTop: 22 }}>Grammar</h1>
      <p className="ac-sub" title={`${c.cat.rules.length} of the roadmap's 110 rules are published so far`}>{learned} of {c.cat.rules.length} rules learned</p>
      <div className="ac-stack" style={{ marginTop: 18 }}>
        {c.cat.levels.filter((lv) => lv.id !== "L1").map((lv) => {
          const rs = c.cat.rules.filter((r) => r.levelId === lv.id && keep(r.id, r.stages.length));
          const total = c.cat.rules.filter((r) => r.levelId === lv.id).length;
          const done = c.cat.rules.filter((r) => r.levelId === lv.id && introduced(r.id)).length;
          const locked = done === 0 && levelOrder(lv.id) > levelOrder(next?.levelId ?? "L2");
          return (
            <Link key={lv.id} href={`/arabic/bank/grammar/${lv.id}${filt !== "all" ? `?filter=${filt}` : ""}`} className="ac-card ac-card--link" style={{ padding: "16px 18px 14px", ...(locked ? { opacity: .5 } : {}) }}>
              <div className="ac-row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 17, fontWeight: 500 }}>Level {lv.id.slice(1)} · {lv.titleEn}</b>{locked && <LockFill className="ac-lock" aria-label="Not started: preview only" />}</div>
              <div className="ac-bar" style={{ marginTop: 14, height: 3 }}><i style={{ width: `${total ? (100 * done) / total : 0}%`, background: "var(--a-ink)" }} /></div>
              <div className="ac-muted" style={{ fontSize: 13, marginTop: 8 }}>{total ? `${done} of ${total} learned` : "No rules published for this level yet"}{filt !== "all" ? ` · ${rs.length} shown` : ""}</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
