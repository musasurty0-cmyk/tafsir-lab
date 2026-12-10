"use client";

/**
 * Learn: the specification as the board numbers it (Module 3 › 3.2 › 3.2.1 ›
 * (a)), and for each page the notes: what it means, diagrams and
 * interactives, tips, mistakes and quick checks. From a page you can test
 * yourself from memory, practise the real questions on it, or open its lab.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, FlaskConical, ListTree } from "lucide-react";
import type { SpecNode } from "@/lib/alevel/spec";
import type { Block } from "@/lib/alevel/notes/parse";
import NoteBlocks from "./notes/NoteBlocks";
import { SCHOOL, STATE } from "./words";

type PageInfo = { written: number; total: number; secure: number; started: number; school: keyof typeof SCHOOL };
type Book = { id: string; title: string; publisher: string; chapters: { n: number; title: string; school: string; sections: { code: string; title: string; objective: string; page: string | null; notes: boolean }[] }[] };
export type Tree = { subject: { id: string; name: string; qual: string; board: string }; tree: SpecNode[]; pages: Record<string, PageInfo>; first: string | null; textbooks?: Book[] };
export type Page = {
  key: string; subject: string; code: string; title: string; crumbs: string[]; unit: string; school: keyof typeof SCHOOL; statement: string | null;
  intro: Block[] | null;
  sections: { id: string; code: string; title: string | null; text: string; points: string[]; state: keyof typeof STATE; review: boolean; blocks: Block[] | null }[];
  questions: boolean; lab: { id: string; title: string }[];
  prev: { key: string; code: string; title: string } | null; next: { key: string; code: string; title: string } | null;
};

const SUBJECTS = [{ id: "biology", label: "Biology" }, { id: "chemistry", label: "Chemistry" }, { id: "maths", label: "Maths" }];
const href = (ws: string, s: string, p?: string) => `/workspaces/${ws}/alevel/learn?s=${s}${p ? `&p=${encodeURIComponent(p)}` : ""}`;

/** A section's letter or number, as the board prints it: "(a)", "1.4", "P7.2". */
const label = (subject: string, code: string, i: number) => subject === "chemistry" ? (/\(([a-z])\)/.exec(code)?.[0] ?? code) : subject === "maths" ? `(${"abcdefghij"[i]})` : code;

export default function ALLearn({ workspaceId, tree, page }: { workspaceId: string; tree: Tree; page: Page | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const book = tree.textbooks?.[0] ?? null;
  const [view, setView] = useState<"spec" | "book">("spec");
  useEffect(() => { try { const v = localStorage.getItem(`al-learn-view:${tree.subject.id}`); if (v === "book" && book) setView("book"); } catch { /* fine */ } }, [tree.subject.id, book]);
  const pickView = (v: "spec" | "book") => { setView(v); try { localStorage.setItem(`al-learn-view:${tree.subject.id}`, v); } catch { /* fine */ } };
  const subject = tree.subject.id;
  useEffect(() => { setNavOpen(false); document.querySelector(".ax-main")?.scrollTo({ top: 0 }); }, [page?.key]);

  async function start(action: "learn" | "practise") {
    if (!page) return;
    setBusy(action); setErr(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/start`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ unit: page.unit, action, objectives: page.sections.map((s) => s.id) }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(j.error ?? "That didn't start."); setBusy(null); return; }
    router.push(`/workspaces/${workspaceId}/alevel/session/${j.id}`);
  }

  const written = page ? page.sections.filter((s) => s.blocks).length : 0;
  return (
    <div className="ax-learn" data-subject={subject}>
      <nav className="ax-spec" data-open={navOpen || undefined} aria-label={`${tree.subject.name} specification`}>
        <div className="ax-tabs ax-tabs--sm" role="tablist" aria-label="Subject">
          {SUBJECTS.map((s) => (
            <Link key={s.id} href={href(workspaceId, s.id)} role="tab" aria-selected={subject === s.id} className="ax-tab" data-subject={s.id}><span className="ax-dot" aria-hidden /> {s.label}</Link>
          ))}
        </div>
        {book && (
          <div className="ax-choices ax-choices--sm ax-spec-view" role="radiogroup" aria-label="Arrange by">
            <button type="button" role="radio" aria-checked={view === "spec"} className="ax-choice" onClick={() => pickView("spec")}>Specification</button>
            <button type="button" role="radio" aria-checked={view === "book"} className="ax-choice" onClick={() => pickView("book")}>Textbook</button>
          </div>
        )}
        {view === "book" && book ? (
          <>
            <p className="ax-spec-q">{book.publisher}: {book.title}</p>
            <BookTree book={book} ws={workspaceId} subject={subject} current={page?.key ?? null} />
          </>
        ) : (
          <>
            <p className="ax-spec-q">{tree.subject.board} {tree.subject.qual}</p>
            <SpecTree nodes={tree.tree} pages={tree.pages} current={page?.key ?? null} ws={workspaceId} subject={subject} depth={0} />
          </>
        )}
      </nav>
      <article className="ax-learn-page">
        <button type="button" className="ax-quiet ax-spec-toggle" onClick={() => setNavOpen(!navOpen)}><ListTree size={15} aria-hidden /> Specification</button>
        {!page ? <p className="ax-sub">Choose a spec point.</p> : (
          <>
            <p className="ax-crumbs">{page.crumbs.join("  ›  ")}</p>
            <h1 className="ax-h1"><span className="ax-h1-code">{page.code}</span> {page.title}</h1>
            <p className="ax-sub">
              {page.school !== "unsure" && page.school !== "not_taught" ? `${SCHOOL[page.school]} at school. ` : ""}
              {written === page.sections.length ? "" : written === 0 ? "Notes for this page aren't written yet; the specification is below." : `Notes written for ${written} of ${page.sections.length} points.`}
            </p>
            {page.intro && <div className="ax-intro"><NoteBlocks blocks={page.intro} workspaceId={workspaceId} /></div>}
            {page.sections.length > 1 && (
              <ol className="ax-toc">
                {page.sections.map((s, i) => <li key={s.id}><a href={`#${s.id.replace(/\W/g, "-")}`}><b>{label(page.subject, s.code, i)}</b> {s.title ?? specLine(s)}</a></li>)}
              </ol>
            )}
            {page.statement && <div className="ax-specbox ax-specbox--page"><p className="ax-specbox-k">The specification</p><p>{page.statement}</p></div>}
            {page.sections.map((s, i) => (
              <section key={s.id} id={s.id.replace(/\W/g, "-")} className="ax-point">
                <header className="ax-point-h">
                  <span className="ax-point-code">{label(page.subject, s.code, i)}</span>
                  <div>
                    {s.title && <h2 className="ax-point-t">{s.title}</h2>}
                    <div className="ax-specbox">
                      {s.text && s.text !== s.title && <p>{s.text}</p>}
                      {s.points.length > 0 && <ul>{s.points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
                    </div>
                    <p className="ax-point-state"><span className="ax-state" data-state={s.state}>{STATE[s.state]}{s.review ? ", due for review" : ""}</span></p>
                  </div>
                </header>
                {s.blocks ? <NoteBlocks blocks={s.blocks} workspaceId={workspaceId} /> : <p className="ax-note">Not written yet. Use your class notes or textbook for this point.</p>}
              </section>
            ))}
            <section className="ax-card ax-learn-next">
              <p className="ax-card-t">Now make it stick</p>
              <p className="ax-card-m">Reading isn&apos;t learning yet. Close the notes and write down everything you remember, then do real exam questions on it.</p>
              <div className="ax-row">
                <button type="button" className="ax-btn ax-btn--ink" disabled={!!busy} onClick={() => void start("learn")}>Test myself from memory</button>
                {page.questions && <button type="button" className="ax-btn ax-btn--c" disabled={!!busy} onClick={() => void start("practise")}>Practise questions</button>}
                {page.lab.map((m) => <Link key={m.id} className="ax-quiet" href={`/workspaces/${workspaceId}/alevel/lab?m=${m.id}`}><FlaskConical size={15} aria-hidden /> {m.title}</Link>)}
              </div>
              {err && <p className="ax-error" role="alert">{err}</p>}
            </section>
            <div className="ax-pager">
              {page.prev ? <Link href={href(workspaceId, subject, page.prev.key)} className="ax-pager-a"><ArrowLeft size={15} aria-hidden /><span><small>Previous</small>{page.prev.code} {page.prev.title}</span></Link> : <span />}
              {page.next ? <Link href={href(workspaceId, subject, page.next.key)} className="ax-pager-a ax-pager-a--r"><span><small>Next</small>{page.next.code} {page.next.title}</span><ArrowRight size={15} aria-hidden /></Link> : <span />}
            </div>
          </>
        )}
      </article>
    </div>
  );
}

const specLine = (s: { text: string; points: string[] }) => {
  const t = s.text || s.points[0] || "";
  return t.length > 80 ? t.slice(0, 78).replace(/\s\S*$/, "") + "…" : t;
};

function SpecTree({ nodes, pages, current, ws, subject, depth }: { nodes: SpecNode[]; pages: Record<string, PageInfo>; current: string | null; ws: string; subject: string; depth: number }) {
  return (
    <ul className="ax-spec-ul" data-depth={depth}>
      {nodes.map((n) => n.page ? (
        <li key={n.id}>
          <Link href={href(ws, subject, n.page)} className="ax-spec-a" aria-current={n.page === current ? "page" : undefined}>
            <span className="ax-spec-code">{n.code}</span>
            <span className="ax-spec-t">{n.title}</span>
            <Dot info={pages[n.page]} />
          </Link>
        </li>
      ) : (
        <Branch key={n.id} n={n} pages={pages} current={current} ws={ws} subject={subject} depth={depth} />
      ))}
    </ul>
  );
}

function Branch({ n, pages, current, ws, subject, depth }: { n: SpecNode; pages: Record<string, PageInfo>; current: string | null; ws: string; subject: string; depth: number }) {
  const contains = (x: SpecNode): boolean => x.page === current || !!x.children?.some(contains);
  const [open, setOpen] = useState(() => contains(n) || (depth === 0 && !current));
  useEffect(() => { if (contains(n)) setOpen(true); }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaves: string[] = [];
  const walk = (x: SpecNode) => { if (x.page) leaves.push(x.page); x.children?.forEach(walk); };
  walk(n);
  const written = leaves.filter((k) => pages[k]?.written).length;
  return (
    <li>
      <button type="button" className="ax-spec-b" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronRight size={13} aria-hidden />
        {n.code && <span className="ax-spec-code">{n.code}</span>}
        <span className="ax-spec-t">{n.title}</span>
        {written > 0 && <span className="ax-spec-n" title="Pages with notes">{written}/{leaves.length}</span>}
      </button>
      {open && n.children && <SpecTree nodes={n.children} pages={pages} current={current} ws={ws} subject={subject} depth={depth + 1} />}
    </li>
  );
}

function Dot({ info }: { info?: PageInfo }) {
  if (!info) return null;
  const s = info.secure === info.total && info.total > 0 ? "secure" : info.started ? "started" : info.written ? "notes" : "none";
  return <i className="ax-spec-dot" data-s={s} title={s === "secure" ? "Secure" : s === "started" ? "Started" : s === "notes" ? "Notes written" : "No notes yet"} />;
}

/** The textbook's chapters and numbered sections, each opening the notes that cover it. */
function BookTree({ book, ws, subject, current }: { book: Book; ws: string; subject: string; current: string | null }) {
  const [open, setOpen] = useState<number | null>(() => book.chapters.find((c) => c.sections.some((s) => s.page === current))?.n ?? null);
  return (
    <ul className="ax-spec-ul" data-depth={0}>
      {book.chapters.map((c) => (
        <li key={c.n}>
          <button type="button" className="ax-spec-b" aria-expanded={open === c.n} onClick={() => setOpen(open === c.n ? null : c.n)}>
            <ChevronRight size={13} aria-hidden />
            <span className="ax-spec-code">{c.n}</span>
            <span className="ax-spec-t">{c.title}</span>
          </button>
          {open === c.n && (
            <ul className="ax-spec-ul" data-depth={1}>
              {c.sections.map((sec) => (
                <li key={sec.code}>
                  {sec.page ? (
                    <Link href={`${href(ws, subject, sec.page)}#${sec.objective.replace(/\W/g, "-")}`} className="ax-spec-a" aria-current={sec.page === current ? "page" : undefined}>
                      <span className="ax-spec-code">{sec.code}</span>
                      <span className="ax-spec-t">{sec.title}</span>
                      <i className="ax-spec-dot" data-s={sec.notes ? "notes" : "none"} />
                    </Link>
                  ) : <span className="ax-spec-a"><span className="ax-spec-code">{sec.code}</span><span className="ax-spec-t">{sec.title}</span></span>}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
