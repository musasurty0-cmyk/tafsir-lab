/**
 * Progress: what the evidence shows. For each subject, how many objectives
 * are at each level (coverage beside security), where school is, and every
 * marked paper and booklet. Nothing here is a grade prediction: there isn't
 * enough evidence for one yet, and saying so is the honest answer.
 */

import Link from "next/link";
import { STATE } from "./words";
import { alHref } from "./href";

type Data = {
  subjects: { id: string; name: string; qual: string; total: number; counts: Record<string, number>; review: number; missedOpen: number; taughtOpen: number; school: Record<string, number> }[];
  attempts: { id: string; title: string; subject: string; kind: string; marks: number | null; maxMarks: number | null; rating: string | null; unseen: boolean; assisted: boolean; at: string }[];
};

const ORDER = ["retained", "mastered", "secure", "developing", "learning", "unassessed"] as const;
const RATING: Record<string, string> = { all: "all right", most: "most right", half: "about half", little: "very little" };

export default function ALProgress({ workspaceId, data }: { workspaceId: string; data: Data }) {
  return (
    <div className="al-progress">
      <h1 className="lit-h1">Progress</h1>
      <p className="lit-lede">Only what your marked work shows. Watching and reading start the learning; questions are what count.</p>

      {data.subjects.map((s) => {
        const secure = (s.counts.secure ?? 0) + (s.counts.mastered ?? 0) + (s.counts.retained ?? 0);
        const touched = s.total - (s.counts.unassessed ?? 0);
        const taught = (s.school.taught ?? 0) + (s.school.current ?? 0) + (s.school.missed ?? 0);
        return (
          <section key={s.id} className="lit-group al-prog">
            <div className="lit-section-head">
              <h2 className="lit-h2">{s.name} <span className="lit-count">{s.qual}</span></h2>
              <Link href={`${alHref(workspaceId, "curriculum")}?s=${s.id}`} className="lit-more">Curriculum</Link>
            </div>
            <div className="al-stack" role="img" aria-label={`${secure} of ${s.total} secure`}>
              {ORDER.map((k) => <i key={k} data-state={k} style={{ flexGrow: s.counts[k] ?? 0 }} />)}
            </div>
            <dl className="al-facts">
              <div><dt>Secure or better</dt><dd>{secure} of {s.total}</dd></div>
              <div><dt>Started</dt><dd>{touched} of {s.total}</dd></div>
              <div><dt>Topics reached at school</dt><dd>{taught}{s.school.missed ? `, ${s.school.missed} missed` : ""}</dd></div>
              <div><dt>Due for review</dt><dd>{s.review}</dd></div>
            </dl>
            <p className="al-legend">{ORDER.filter((k) => s.counts[k]).map((k) => `${STATE[k]} ${s.counts[k]}`).join(" · ")}</p>
          </section>
        );
      })}

      <section className="lit-group">
        <div className="lit-section-head"><h2 className="lit-h2">Marked work</h2></div>
        {data.attempts.length === 0 ? <p className="lit-empty">Nothing marked yet. Your first paper or booklet section will show here.</p> : (
          <ul className="al-list">
            {data.attempts.map((a) => (
              <li key={a.id} className="al-item">
                <div className="al-item-main">
                  <p className="al-item-t">{a.title}</p>
                  <p className="al-item-m">
                    {new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    {" · "}{a.maxMarks ? `${a.marks} of ${a.maxMarks} (${Math.round(((a.marks ?? 0) / a.maxMarks) * 100)}%)` : `rated ${RATING[a.rating ?? ""] ?? "?"}`}
                    {" · self-marked"}{a.unseen ? "" : " · seen before"}{a.assisted ? " · with help" : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="lit-group">
        <h2 className="lit-h2">Grade estimate</h2>
        <p className="lit-empty">Not enough evidence yet. An estimate needs full past papers marked against their own grade boundaries; topic tests and booklets can&apos;t give one.</p>
      </section>
    </div>
  );
}
