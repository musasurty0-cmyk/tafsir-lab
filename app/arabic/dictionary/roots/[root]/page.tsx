import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ChevronLeft } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Dict from "@/lib/services/arabic-course/dictionary";
import { rootLatin } from "@/lib/arabic-course/dict-search";

export default async function RootPage({ params }: { params: Promise<{ root: string }> }) {
  const { root } = await params;
  const { userId } = await getSession();
  const f = await Dict.rootFamily(userId, decodeURIComponent(root));
  if (!f) notFound();
  const row = (m: (typeof f.known)[number], muted: boolean) => (
    <Link key={m.itemId} href={`/arabic/dictionary/words/${encodeURIComponent(m.itemId)}`} className={`ac-wrow ac-card--link ac-status-${m.status ?? "new"}`} style={muted ? { opacity: .62 } : undefined}>
      <div style={{ minWidth: 0 }}>
        <div className="ac-wrow__ar">{m.ar}</div>
        <div className="ac-wrow__gloss">{m.gloss}{m.pattern ? ` · ${m.pattern}` : ""}</div>
        {m.forms.length > 0 && <div className="ac-ar" style={{ fontSize: 16, color: "var(--a-ink-3)", textAlign: "left" }}>{m.forms.join(" · ")}</div>}
      </div>
      <div className="ac-wrow__right">
        {m.quranCount ? <span className="ac-badge"><BookOpen />{m.quranCount}</span> : <span />}
        <div className="ac-bar" style={{ width: 92 }}><i style={{ width: `${m.score}%` }} /></div>
        <span className="ac-pct">{m.status ? (m.status === "new" ? "new" : `${m.score}%`) : m.pos}</span>
      </div>
    </Link>
  );
  const first = f.known[0] ?? f.rest[0];
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/dictionary" className="ac-circle" aria-label="Back"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Word family</b></div><span />
      </header>
      <div style={{ textAlign: "center", margin: "10px 0 6px" }}>
        <div className="ac-ar" style={{ fontSize: "calc(48px * var(--ar-scale))", letterSpacing: ".4em", lineHeight: 1.5 }}>{[...f.root].join(" ")}</div>
        <div className="ac-tile__label">Root · {rootLatin(f.root)}</div>
        {f.total ? <div className="ac-muted" style={{ fontSize: 13.5, marginTop: 4 }}>{f.total.toLocaleString()} words of the Qurʾān come from this root</div> : null}
      </div>
      <div className="ac-eyebrow">Your words</div>
      {f.known.length ? f.known.map((m) => row(m, false)) : <p className="ac-muted">None yet. Words from this root join here as you learn or save them.</p>}
      {f.rest.length > 0 && <><div className="ac-eyebrow">Still to come</div>{f.rest.map((m) => row(m, true))}</>}
      {first && <Link className="ac-btn ac-btn--quiet ac-btn--block" style={{ marginTop: 20 }} href={`/arabic/dictionary/words/${encodeURIComponent(first.itemId)}`}>Open in dictionary</Link>}
    </div>
  );
}
