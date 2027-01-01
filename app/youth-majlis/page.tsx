/**
 * /youth-majlis — the Youth Majlis portal.
 *
 * The place the Majlis is run from. It answers, in order: when is the next
 * one, what do I need to have done, how far have I actually got, and what was
 * taught before. Preparation is read from the student's real work in
 * TafsirLab (the ten tabs), sessions and research come from what organisers
 * set at /youth-majlis/organise, and on the evening itself the top of the page
 * turns into the night's running order.
 *
 *   TafsirLab    = where I study the Qur’an.
 *   Youth Majlis = where Shaykh Omid guides my journey through it.
 */

export const dynamic = "force-dynamic";

import Link from "next/link";
import Gate from "@/components/youth-majlis/Gate";
import LeaveButton from "@/components/youth-majlis/LeaveButton";
import Book3D from "@/components/youth-majlis/Book3D";
import Motion from "@/components/youth-majlis/Motion";
import JourneyRail, { type TileState } from "@/components/youth-majlis/JourneyRail";
import QuestionExplorer from "@/components/youth-majlis/QuestionExplorer";
import IlmiEnter from "@/components/youth-majlis/IlmiEnter";
import { hasAccess, isDemoVisitor } from "@/lib/youth-majlis/gate";
import { modulesWithNotes } from "@/lib/youth-majlis/notes";
import { getSessionOrNull } from "@/lib/session";
import {
  cohortMember, currentModule, daysUntil, getSessions, getSettings, joinCohort, londonToday, longDate,
  moduleDone, nextSession, sessionPoints, sessionScope, tabStats, undatedSession, type SessionView,
  isFor, isProject, type AssignmentView,
} from "@/lib/youth-majlis/data";
import {
  AIM, AIM_DETAIL, AREAS, COHORT, LEVELS, METHOD, MODULES, QUESTIONS, SHAYKH, TAB_TITLES,
} from "@/lib/youth-majlis/content";

const mapHref = (venue: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`;
const away = (date: string) => {
  const d = daysUntil(date);
  return d > 1 ? `In ${d} days` : d === 1 ? "Tomorrow" : d === 0 ? "Today" : "";
};
const ayat = (s: { ayahFrom: number | null; ayahTo: number | null }) =>
  s.ayahFrom ? `Āyāt ${s.ayahFrom}${s.ayahTo && s.ayahTo !== s.ayahFrom ? `–${s.ayahTo}` : ""}` : null;
/** "Points 1–5: Names of The Surah to Language and Style." */
function pointsLine(s: SessionView): string | null {
  if (s.studyBy !== "points") return null;
  const pts = [...sessionPoints(s)];
  if (!pts.length) return null;
  const name = (n: number) => TAB_TITLES[n - 1].replace(/^\d+\.\s*/, "");
  return pts.length === 1 ? `${sessionScope(s)}: ${name(pts[0])}` : `${sessionScope(s)}: ${name(pts[0])} to ${name(pts[pts.length - 1])}`;
}
const pointName = (n: number) => TAB_TITLES[n - 1];

/** A heading whose words rise in one after another as it scrolls into view. */
function Words({ text, className, id, as: Tag = "h2" }: {
  text: string; className: string; id?: string; as?: "h1" | "h2";
}) {
  return (
    <Tag id={id} className={className} data-reveal data-words aria-label={text}>
      {text.split(/(\n| )/).map((w, i) =>
        w === "\n" ? <br key={i} /> : w === " " ? " " : (
          <span key={i} className="y-w" aria-hidden style={{ "--wi": i / 2 } as React.CSSProperties}>{w}</span>
        ))}
    </Tag>
  );
}

/* ?as=<userId>: an organiser sees the portal exactly as that student does,
   with their research and how far they've got (counts, as the organise page
   already shows), to check what they've set before anyone else sees it. */
export default async function YouthMajlisPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  if (await isDemoVisitor()) {
    return (
      <main className="y-gate">
        <span className="y-mark" aria-hidden>T</span>
        <h1 className="y-gate-h">Youth Majlis.</h1>
        <p className="y-gate-sub">A closed study circle, so it isn’t part of the demo.</p>
        <Link href="/home" className="y-gate-back">Back to your workspace</Link>
      </main>
    );
  }

  if (!(await hasAccess("majlis"))) {
    return (
      <Gate
        title="Youth Majlis."
        subtitle="A closed study circle of the Qur’an with Shaykh Omid Azizi."
        mark={<span className="y-mark" aria-hidden>T</span>}
      />
    );
  }

  // ── What the page knows ──
  const [sessions, settings, session, withNotes] = await Promise.all([getSessions(), getSettings(), getSessionOrNull(), modulesWithNotes()]);
  const self = session ? await joinCohort(session.userId) : null;
  const { as } = await searchParams;
  const viewing = as && session && self?.role === "organiser" && as !== session.userId ? await cohortMember(as) : null;
  // From here on, "me" is whoever the page is for: you, or the student you're viewing as.
  const me = viewing ? { role: "student" as const, workspaceId: viewing.workspaceId } : self;
  // A session whose account is gone (a closed demo) counts as signed out.
  const account = viewing ? { userId: viewing.userId } : self ? session : null;
  const organiser = !viewing && self?.role === "organiser";

  const next = nextSession(sessions);
  const modN = currentModule(sessions);
  const current = MODULES.find((m) => m.n === modN) ?? MODULES[0];
  /* A new module whose first session is set but not yet dated: it is what
     comes next, "date to be confirmed". */
  const pending = next ? null : undatedSession(sessions, modN);
  /** The session being prepared for: the next dated one, or the one awaiting its date. */
  const upcoming = next ?? pending;
  const level = LEVELS[current.level - 1] ?? LEVELS[0];
  const tonight = next?.date === londonToday();

  /* How far assigned research has got, from its tab: in the shared workspace,
     where everyone writes since the portal opens sūrahs there. Per-student
     progress (the ten points, the rings on the journey) was removed on 29 Oct
     2026 at the owner's request: it counted the students' personal
     workspaces, which nobody writes in any more. */
  const researchStats = me ? await tabStats(settings.cohortWorkspaceId ?? me.workspaceId, current.surah) : null;

  const states: Record<number, TileState> = {};
  const counts: Record<number, number> = {};
  for (const m of MODULES) {
    states[m.n] = m.n === modN ? "current" : moduleDone(sessions, m.n, modN) ? "done" : "upcoming";
    counts[m.n] = sessions.filter((s) => s.moduleN === m.n).length;
  }
  const myAssignments = upcoming && account
    ? upcoming.assignments.filter((a) => !isProject(a) && a.assignees.some((x) => x.userId === account.userId)) : [];
  /* The shaykh's projects still to do: any session's, for this student (or
     for everyone), until the day they are due, or the day of their session
     when no due date was set. After that they live on in the session archive. */
  const today = londonToday();
  const openProjects = sessions
    .flatMap((s) => s.assignments.filter(isProject).map((a) => ({ a, until: a.due ?? s.date })))
    .filter(({ a, until }) => (account ? isFor(a, account.userId) : a.everyone) && (!until || until >= today))
    .sort((x, y) => (x.until ?? "9999").localeCompare(y.until ?? "9999"))
    .map(({ a }) => a);
  const slim = MODULES.map(({ n, surah, surahEn, surahAr, title, level }) => ({ n, surah, surahEn, surahAr, title, level }));

  return (
    <div className="y-page">
      <Motion />
      <header className="y-nav">
        <div className="y-nav-in">
          <Link href="/home" className="y-nav-brand" title="Open TafsirLab">
            <span className="y-mark y-mark--s" aria-hidden>T</span>
            Youth Majlis
          </Link>
          <nav className="y-nav-links" aria-label="Sections">
            <a href="#prepare">Prepare</a>
            <a href="#sessions">Sessions</a>
            <a href="#method">Method</a>
            <Link href="/youth-majlis/ilmi">ʿIlmī</Link>
            {organiser && <Link href="/youth-majlis/organise">Organise</Link>}
          </nav>
          <LeaveButton />
        </div>
        <span className="y-progress" aria-hidden />
      </header>

      {viewing && (
        <div className="y-viewas" role="note">
          <span>You’re seeing the portal as <strong>{viewing.name}</strong> sees it.</span>
          <Link href="/youth-majlis/organise#og-cohort" className="y-viewas-back">Back to Organise</Link>
        </div>
      )}

      {settings.announcement && (
        <div className="y-announce" role="note">
          <span className="y-announce-tag">From the organisers</span>
          <span>{settings.announcement}</span>
        </div>
      )}

      <main>
        {/* ── Hero: the next session, or tonight's ── */}
        <section className="y-band y-hero" aria-labelledby="y-hero-h">
          <div className="y-hero-in">
            <p className="y-basmala y-in" style={{ "--d": "0ms" } as React.CSSProperties} lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>
            <p className="y-kicker y-in" style={{ "--d": "250ms" } as React.CSSProperties}>
              {tonight ? "Majlis tonight" : `${level.name} · Module ${current.n}`}{next ? ` · Session ${next.seq}` : pending ? ` · Session ${pending.seq}` : ""}
            </p>
            <p className="y-hero-ar y-ink" lang="ar" dir="rtl">{current.titleAr ?? current.surahAr}</p>
            <h1 id="y-hero-h" className="y-display y-in" style={{ "--d": "1100ms" } as React.CSSProperties}>{current.surahEn}.</h1>
            <p className="y-hero-sub y-in" style={{ "--d": "1250ms" } as React.CSSProperties}>{current.title}.</p>

            {next ? (
              <div className="y-when y-in" style={{ "--d": "1400ms" } as React.CSSProperties}>
                <p className="y-when-date">{tonight ? "Tonight" : longDate(next.date!)}</p>
                <p className="y-when-meta">
                  {next.startTime && next.endTime && <span>{next.startTime}–{next.endTime}</span>}
                  {next.venue && <a href={mapHref(next.venue)} target="_blank" rel="noreferrer">{next.venue}</a>}
                  {!tonight && <span>{away(next.date!)}</span>}
                </p>
                {sessionScope(next) && <p className="y-when-scope">{pointsLine(next) ?? sessionScope(next)}</p>}
                <div className="y-cta">
                  <a className="y-btn" href={`/youth-majlis/open/${current.surah}`}>Open {current.surahEn} in TafsirLab</a>
                  <a className="y-more" href={`/youth-majlis/calendar/${next.id}`}>Add to calendar</a>
                </div>
              </div>
            ) : (
              <div className="y-cta y-cta--stack y-in" style={{ "--d": "1400ms" } as React.CSSProperties}>
                <a className="y-btn" href={`/youth-majlis/open/${current.surah}`}>Open {current.surahEn} in TafsirLab</a>
                <p className="y-next">{pending ? <>Level {current.level} begins with <span className="y-nowrap">Sūrah {current.surahEn}</span>. The date is to be confirmed.</> : "The next session hasn’t been set yet."}</p>
              </div>
            )}

            {tonight && next && (next.agenda.length > 0 || next.assignments.length > 0) && (
              <div className="y-tonight y-in" style={{ "--d": "1600ms" } as React.CSSProperties}>
                {next.agenda.length > 0 && (
                  <ol className="y-agenda" aria-label="Tonight’s running order">
                    {next.agenda.map((a, i) => <li key={i}><span>{a.time}</span>{a.item}</li>)}
                  </ol>
                )}
                {next.assignments.length > 0 && (
                  <ul className="y-presenters" aria-label="Tonight’s research">
                    {next.assignments.map((a) => (
                      <li key={a.id}>
                        <a href={`/youth-majlis/assignment/${a.id}`}>
                          <strong>{a.title ?? (a.point ? pointName(a.point) : "Research")}</strong>
                          <span>{a.everyone ? "Everyone" : a.assignees.map((x) => x.name).join(", ")}{ayat(a) ? ` · ${ayat(a)}` : ""}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ── Before the Majlis ── */}
        <section id="prepare" className="y-band y-band--alt" aria-labelledby="y-p-h">
          <div className="y-wrap">
            <Words id="y-p-h" className="y-h2" text="Before the Majlis." />
            <p className="y-h2-sub" data-reveal>
              {next ? <>For {longDate(next.date!, false)}{next.prepDue ? `, ready by ${longDate(next.prepDue, false)}` : ""}.</>
                : pending ? <>For Sūrah {current.surahEn}, session {pending.seq}. The date is to be confirmed.</> : "For the next session."}
            </p>

            <div className="y-prep-grid">
              <div className="y-prep-card" data-reveal>
                <p className="y-prep-h">The prep pack</p>
                {upcoming && upcoming.prep.length > 0 && <ul className="y-prep-list">{upcoming.prep.map((p, i) => <li key={i}>{p.text}</li>)}</ul>}
                {upcoming && upcoming.packs.length > 0 && <PackList packs={upcoming.packs} />}
                {!(upcoming && (upcoming.prep.length > 0 || upcoming.packs.length > 0)) && (
                  <p className="y-prep-empty">Nothing set yet. Shaykh Omid’s preparation for this session will appear here.</p>
                )}
              </div>

              <div className="y-prep-card" data-reveal data-reveal-i={1}>
                <p className="y-prep-h">Your research</p>
                {!account ? (
                  <p className="y-prep-empty">Sign in to TafsirLab to see anything set for you. <a className="y-more" href="/login">Sign in</a></p>
                ) : myAssignments.length === 0 ? (
                  <p className="y-prep-empty">Nothing assigned to you for this session.</p>
                ) : (
                  <ul className="y-assignments">
                    {myAssignments.map((a) => {
                      const st = a.point ? researchStats?.find((t) => t.n === a.point) : undefined;
                      const group = a.assignees.length > 1;
                      return (
                        <li key={a.id}>
                          <p className="y-assign-what">{a.point ? pointName(a.point) : "Research"}{ayat(a) ? ` · ${ayat(a)}` : ""}</p>
                          <p className="y-assign-meta">
                            {group ? `With ${a.assignees.filter((x) => x.userId !== account.userId).map((x) => x.name).join(", ")}` : "Just you"}
                            {a.due && ` · due ${longDate(a.due, false)}`}
                          </p>
                          {a.note && <p className="y-assign-note">{a.note}</p>}
                          <p className="y-assign-foot">
                            {st && <span className="y-state" data-state={st.state}>{st.state === "written" ? "Written" : st.state === "started" ? "Started" : "Not started"}{st.words ? ` · ${st.words} words` : ""}</span>}
                            <a className="y-more" href={`/youth-majlis/assignment/${a.id}`}>Open it</a>
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {openProjects.length > 0 && (
              <div id="projects" className="y-projects-wrap">
                <h3 className="y-projects-h" data-reveal>Projects</h3>
                <p className="y-projects-sub" data-reveal>
                  Set by Shaykh Omid and done together: each project is one page in the cohort workspace that everyone writes into.
                </p>
                <ul className="y-projects">
                  {openProjects.map((a, i) => <ProjectTile key={a.id} a={a} me={account?.userId ?? null} i={i} />)}
                </ul>
                <p className="y-projects-how" data-reveal>
                  On the page, add an āyah by typing <kbd>/ayah</kbd> and its reference, like <kbd>/ayah 2:53</kbd>, or a run
                  like <kbd>/ayah 7:142-145</kbd>. Then write a line beneath it on what it shows.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ── Journey ── */}
        <section id="journey" className="y-band" aria-labelledby="y-j-h">
          <div className="y-wrap">
            <Words id="y-j-h" className="y-h2" text="The journey." />
            <p className="y-h2-sub" data-reveal>Three levels, each built upon the one before.</p>
          </div>
          <JourneyRail modules={slim} levels={LEVELS} states={states} written={null} sessions={counts} total={QUESTIONS.length} soon={pending ? modN : null} />
        </section>

        {/* ── Every session ── */}
        <section id="sessions" className="y-band y-band--alt" aria-labelledby="y-s-h">
          <div className="y-wrap">
            <Words id="y-s-h" className="y-h2" text="Every session." />
            <p className="y-h2-sub" data-reveal>What was covered, and what Shaykh Omid wanted us to keep.</p>
            {withNotes.size > 0 && (
              <p className="y-notes-pdf" data-reveal>
                <a className="y-more" href="/youth-majlis/notes/pdf" download>Download the class notes as a PDF</a>
              </p>
            )}
            {[...MODULES].reverse().filter((m) => counts[m.n]).map((m) => (
              <div key={m.n} className="y-sess-mod" data-reveal>
                <h3 className="y-sess-mod-h">
                  <span lang="ar" dir="rtl">{m.surahAr}</span> Sūrah {m.surahEn}
                  {withNotes.has(m.n) && <Link className="y-more y-notes-link" href={`/youth-majlis/notes/${m.n}`}>Class notes</Link>}
                </h3>
                <ol className="y-sess-list">
                  {sessions.filter((s) => s.moduleN === m.n).map((s) => <SessionCard key={s.id} s={s} isNext={s.id === next?.id} me={account?.userId ?? null} />)}
                </ol>
              </div>
            ))}
          </div>
        </section>

        {/* ── Modules ── */}
        <div id="modules">
          {MODULES.map((m, i) => (
            <section key={m.n} id={`module-${m.n}`} className={`y-band y-module${i % 2 ? " y-band--alt" : ""}`} aria-labelledby={`y-m${m.n}`}>
              <div className="y-wrap y-module-grid">
                <div className="y-module-text">
                  <p className="y-kicker" data-reveal>{m.level > 1 ? `Level ${m.level} · ` : ""}Module {m.n}{m.n === modN ? (pending ? " · Starting soon" : " · Now studying") : states[m.n] === "done" ? " · Completed" : ""}</p>
                  <Words id={`y-m${m.n}`} className="y-h2" text={`${m.surahEn}.`} />
                  <p className="y-h2-sub" data-reveal>{m.title}.</p>
                  <ul className="y-themes">
                    {m.themes.map((t, ti) => <li key={t} data-reveal data-reveal-i={ti}>{t}</li>)}
                  </ul>
                  <div className="y-cta y-cta--left" data-reveal>
                    <a className="y-btn" href={`/youth-majlis/open/${m.surah}`}>Open in TafsirLab</a>
                    {withNotes.has(m.n)
                      ? <Link className="y-more" href={`/youth-majlis/notes/${m.n}`}>Read the class notes</Link>
                      : <a className="y-more" href="#method">The ten questions</a>}
                  </div>
                </div>
                <div className="y-module-side">
                  <p className="y-module-ar y-ink-scroll" lang="ar" dir="rtl" data-reveal>{m.titleAr ?? m.surahAr}</p>
                  <p className="y-module-range" data-reveal>
                    {m.passage ? `Āyāt ${m.passage.from}–${m.passage.to}` : `${m.ayat} āyāt`} · Sūrah {m.surah}
                  </p>
                  {m.exercises.length > 0 && (
                    <div className="y-exercise" data-reveal>
                      <p className="y-exercise-h">Exercises</p>
                      {m.exercises.map((q) => <p key={q} className="y-exercise-q">{q}</p>)}
                      <a className="y-more y-exercise-go" href={`/youth-majlis/open/${m.surah}?point=9`}>Answer them in 9. Personal Reflections</a>
                    </div>
                  )}
                </div>
              </div>
            </section>
          ))}
        </div>

        {/* ── Method ── */}
        <section id="method" className="y-band y-band--dark" aria-labelledby="y-q-h">
          <div className="y-wrap">
            <Words id="y-q-h" className="y-h2" text={"Ten questions.\nEvery sūrah."} />
            <p className="y-h2-sub" data-reveal>What to ask of every sūrah, and how to go about finding the answer.</p>
            <div data-reveal>
              <QuestionExplorer questions={QUESTIONS} modules={slim} current={modN} />
            </div>
            <p className="y-method" data-reveal>{METHOD.join("  ·  ")}</p>
          </div>
        </section>

        {/* ── Areas ── */}
        <section className="y-band" aria-labelledby="y-a-h">
          <div className="y-wrap">
            <Words id="y-a-h" className="y-h2" text="Four areas of growth." />
            <p className="y-h2-sub" data-reveal>Where each module takes us. A map of the course, never a measure of anyone’s īmān or character.</p>
            <div className="y-areas">
              {AREAS.map((a, ai) => (
                <div key={a.id} className="y-area" data-reveal data-reveal-i={ai}>
                  <span className="y-area-ar" lang="ar" dir="rtl">{a.ar}</span>
                  <span className="y-area-en">{a.en}</span>
                  <span className="y-area-mods">
                    {MODULES.filter((m) => m.areas.includes(a.id)).map((m) => (
                      <a key={m.n} href={`#module-${m.n}`} className="y-area-link">{m.surahEn}</a>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Aim ── */}
        <section className="y-band y-band--alt" aria-labelledby="y-aim-h">
          <div className="y-wrap y-statement">
            <h2 id="y-aim-h" className="y-statement-h" data-reveal>{AIM}</h2>
            <p className="y-statement-p" data-reveal>{AIM_DETAIL}</p>
          </div>
        </section>

        {/* ── Cohort ── */}
        <section className="y-band" aria-labelledby="y-c-h">
          <div className="y-wrap">
            <Words id="y-c-h" className="y-h2" text="The cohort." />
            <ul className="y-names">
              {COHORT.map((n, i) => <li key={n} className="y-name" data-reveal data-reveal-i={i}>{n}</li>)}
            </ul>
          </div>
        </section>

        {/* ── ʿIlmī ── */}
        <section className="y-band y-band--dark y-promo" aria-labelledby="y-i-h">
          <div className="y-wrap y-promo-grid">
            <div className="y-promo-book" data-reveal>
              <Book3D compact />
              <p className="bk-hint">Tap to open · drag to turn</p>
            </div>
            <div>
              <p className="y-kicker y-kicker--light" data-reveal>ʿIlmī · By invitation</p>
              <Words id="y-i-h" className="y-h2" text="Uṣūl al-Fiqh." />
              {/* Advertised to everyone, offered to some: it should not read as a
                  track every brother is about to join. */}
              <p className="y-h2-sub" data-reveal>A deeper track that some of the cohort may be invited to: the principles behind Islamic rulings.</p>
              <div className="y-cta y-cta--left" data-reveal>
                <IlmiEnter />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="y-foot">
        Under the guidance of {SHAYKH}. Powered by <Link href="/home">TafsirLab</Link>.
      </footer>
    </div>
  );
}

const size = (b: number) => b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

/** Prep pack PDFs: read in the browser, or save a copy. */
/** One of the shaykh's projects: what it asks, who it is for, how far the
 *  cohort has got, and the way into its shared page. */
function ProjectTile({ a, me, i }: { a: AssignmentView; me: string | null; i: number }) {
  const others = a.assignees.filter((x) => x.userId !== me).map((x) => x.name);
  const mine = !!me && a.assignees.some((x) => x.userId === me);
  const who = a.everyone ? "For everyone"
    : mine ? (others.length ? `You, with ${others.join(", ")}` : "Just you")
    : a.assignees.map((x) => x.name).join(", ");
  const p = a.progress;
  const started = !!p && (p.ayat > 0 || p.words > 0);
  const counts = p ? [
    p.ayat ? `${p.ayat} ${p.ayat === 1 ? "āyah" : "āyāt"}` : null,
    p.words ? `${p.words} ${p.words === 1 ? "word" : "words"}` : null,
  ].filter(Boolean).join(" · ") : "";
  const state = !started ? "empty" : p!.ayat >= 3 || p!.words >= 60 ? "written" : "started";
  return (
    <li className="y-project" data-reveal data-reveal-i={i}>
      <p className="y-project-t">{a.title}</p>
      {a.note && <p className="y-project-brief">{a.note}</p>}
      <p className="y-project-meta">{who}{a.due ? ` · due ${longDate(a.due, false)}` : ""}</p>
      <div className="y-project-foot">
        <span className="y-state" data-state={state}>{started ? counts : "Nothing added yet"}</span>
        <a className="y-pack-btn y-pack-btn--fill" href={`/youth-majlis/assignment/${a.id}`}>
          {started ? "Add to it" : "Start it"}
        </a>
      </div>
    </li>
  );
}

function PackList({ packs }: { packs: SessionView["packs"] }) {
  return (
    <ul className="y-packs">
      {packs.map((p) => (
        <li key={p.id}>
          <svg className="y-pack-icon" width="22" height="26" viewBox="0 0 22 26" aria-hidden>
            <path d="M3 1h10l6 6v16a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z" fill="currentColor" opacity=".14" />
            <path d="M13 1v4a2 2 0 0 0 2 2h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M3 1h10l6 6v16a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          <span className="y-pack-t"><b>{p.title}</b><small>PDF · {size(p.bytes)}</small></span>
          <a className="y-pack-btn" href={`/api/youth-majlis/pack/${p.id}`} target="_blank" rel="noopener">Read</a>
          <a className="y-pack-btn y-pack-btn--fill" href={`/api/youth-majlis/pack/${p.id}?download=1`}>Download</a>
        </li>
      ))}
    </ul>
  );
}

/** One session in the archive: when, what, and what to keep from it. */
function SessionCard({ s, isNext, me }: { s: SessionView; isNext: boolean; me: string | null }) {
  const past = !!s.date && s.date < londonToday();
  // The session's projects that were for this student, or for everyone.
  const projects = s.assignments.filter((a) => isProject(a) && (me ? isFor(a, me) : a.everyone));
  return (
    <li className="y-sess" data-when={isNext ? "next" : past ? "past" : "later"}>
      <div className="y-sess-head">
        <span className="y-sess-n">Session {s.seq}</span>
        <span className="y-sess-date">{s.date ? longDate(s.date, false) : "Date not recorded"}</span>
        {isNext && <span className="y-sess-tag">Next</span>}
        {sessionScope(s) && <span className="y-sess-ayat">{sessionScope(s)}</span>}
      </div>
      {s.takeaways.length > 0 && (
        <ol className="y-sess-takeaways" aria-label="Shaykh’s takeaways">
          {s.takeaways.map((t, i) => <li key={i}>{t}</li>)}
        </ol>
      )}
      {(s.recordingUrl || s.followUp || s.packs.length > 0 || projects.length > 0) && (
        <p className="y-sess-foot">
          {projects.map((a) => (
            <a key={a.id} className="y-more" href={`/youth-majlis/assignment/${a.id}`}>{a.title}</a>
          ))}
          {s.packs.map((p) => (
            <a key={p.id} className="y-more" href={`/api/youth-majlis/pack/${p.id}`} target="_blank" rel="noopener">{p.title}</a>
          ))}
          {s.recordingUrl && <a className="y-more" href={s.recordingUrl} target="_blank" rel="noreferrer">Recording</a>}
          {s.followUp && <span>Follow-up: {s.followUp}</span>}
        </p>
      )}
      {past && s.takeaways.length === 0 && !s.recordingUrl && s.packs.length === 0 && projects.length === 0 && <p className="y-sess-none">Takeaways not added yet.</p>}
    </li>
  );
}
