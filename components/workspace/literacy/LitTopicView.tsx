/**
 * One theme or situation: everything the reader has studied on it, grouped,
 * the Qurʾān first. Not a search engine over Islam: an index of what this
 * reader has acquired, with the way to practise recalling it.
 */

import Link from "next/link";

interface Held { ref: string; kind: string; label: string; arabic: string; note: string }
export interface TopicViewData {
  id: string; name: string; nameEn: string; nameAr: string; aliases: string[]; summary: string; situation: boolean; held: Held[];
}

const GROUPS: { kind: string; title: string }[] = [
  { kind: "ayah", title: "Qurʾān" }, { kind: "surah", title: "Sūrahs" }, { kind: "hadith", title: "Hadith" },
  { kind: "dua", title: "Duʿāʾ" }, { kind: "event", title: "Seerah" }, { kind: "person", title: "People" },
];

export default function LitTopicView({ workspaceId, t }: { workspaceId: string; t: TopicViewData }) {
  return (
    <div className="lit-topic">
      <p className="lit-k"><Link href={`/workspaces/${workspaceId}/literacy/knowledge`} className="lit-back">‹ Knowledge</Link></p>
      <h1 className="lit-h1" dir="auto">{t.name}.</h1>
      <p className="lit-lede">
        {t.situation ? "A situation" : "A theme"} · {t.held.length} held
        {t.aliases.length ? ` · also ${t.aliases.join(", ")}` : ""}
      </p>
      {t.summary && <div className="lit-mine lit-topic-summary"><p className="lit-k">What the Qurʾān says</p><p>{t.summary}</p></div>}

      {t.held.length > 0 ? (
        <div className="lit-row">
          <Link href={`/workspaces/${workspaceId}/literacy/review?topic=${t.id}`} className="lit-primary lit-primary--link">Practise recalling this {t.situation ? "situation" : "theme"}</Link>
        </div>
      ) : (
        <p className="lit-empty">Nothing linked yet. Open a hadith, a duʿāʾ, a Seerah event or a person and add this {t.situation ? "situation" : "theme"} to it; for āyāt, use Themes or a sūrah’s key āyāt.</p>
      )}

      {GROUPS.map((g) => {
        const list = t.held.filter((h) => h.kind === g.kind);
        if (!list.length) return null;
        return (
          <section key={g.kind} className="lit-group">
            <h2 className="lit-h2">{g.title} <span className="lit-count">{list.length}</span></h2>
            <ul className="lit-list">
              {list.map((h) => (
                <li key={h.ref} className="lit-held-item">
                  <p className="lit-held-k" dir="auto">{h.label}</p>
                  {h.arabic && <p className="lit-ar lit-held-big" lang="ar" dir="rtl">{h.arabic}</p>}
                  {h.note && <p className="lit-held-note" dir="auto">{h.note}</p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
