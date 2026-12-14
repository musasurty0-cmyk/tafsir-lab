/**
 * Small server-safe pieces shared by the Arabic screens: donut, rings, word
 * rows, week strip, chapter icons. No client state here.
 */
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import type { WordStatus } from "@/lib/arabic-course/fsrs";
import { weekdayLetter } from "@/lib/arabic-course/stats";

export const STATUS_ORDER: WordStatus[] = ["needs_practice", "learning", "mastered", "new"];
export const STATUS_TEXT: Record<WordStatus, string> = { needs_practice: "needs practice", learning: "learning", mastered: "mastered", new: "new" };
const STATUS_VAR: Record<WordStatus, string> = { needs_practice: "var(--a-red)", learning: "var(--a-amber)", mastered: "var(--a-green)", new: "var(--a-new)" };

/**
 * Donut of word statuses. The centre is either the share mastered (the bank, as the reference's
 * "33%") or how many words you have (the home card, as the reference's "15").
 */
export function Donut({ counts, size = 93, label, center = "pct" }: { counts: Record<WordStatus, number>; size?: number; label?: string; center?: "pct" | "count" }) {
  const total = STATUS_ORDER.reduce((s, k) => s + counts[k], 0);
  const r = size / 2 - 6, c = 2 * Math.PI * r;
  let off = 0;
  const words = `${total} ${total === 1 ? "word" : "words"}`;
  const parts = (["mastered", "learning", "needs_practice", "new"] as WordStatus[]).filter((k) => counts[k] > 0).map((k) => `${counts[k]} ${STATUS_TEXT[k]}`).join(", ");
  return (
    <div className="ac-donut" style={{ width: size, height: size }} title={parts ? `${words}: ${parts}` : "No words yet"}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? (parts ? `${words}: ${parts}` : "No words yet")}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--a-line-2)" strokeWidth={12} />
        {total > 0 && (["mastered", "learning", "needs_practice", "new"] as WordStatus[]).map((k) => {
          const len = (counts[k] / total) * c;
          const el = len > 0 ? <circle key={k} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={STATUS_VAR[k]} strokeWidth={12}
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null;
          off += len;
          return el;
        })}
      </svg>
      <b>{center === "count" ? total : `${total ? Math.round((100 * counts.mastered) / total) : 0}%`}</b>
    </div>
  );
}

export function StatusList({ counts }: { counts: Record<WordStatus, number> & { total: number } }) {
  return (
    <div>
      <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 3 }}>Total: {counts.total} {counts.total === 1 ? "word" : "words"}</div>
      {STATUS_ORDER.map((k) => (
        <div key={k} className={`ac-row ac-status-${k}`} style={{ gap: 7, fontSize: 13, lineHeight: "18px", color: "var(--a-ink-2)" }}><i className="ac-dot" style={{ width: 7, height: 7 }} />{counts[k]} {STATUS_TEXT[k]}</div>
      ))}
    </div>
  );
}

export function Ring({ pct, label, size = 78 }: { pct: number; label: string; size?: number }) {
  const r = size / 2 - 6, c = 2 * Math.PI * r, len = (Math.max(0, Math.min(100, pct)) / 100) * c;
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 8 }}>
      <div className="ac-donut" style={{ width: size, height: size }}>
        <svg width={size} height={size} role="img" aria-label={`${label}: ${pct}%`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--a-line-2)" strokeWidth={12} />
          {len > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--a-green)" strokeWidth={12} strokeDasharray={`${len} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
        </svg>
        <b style={{ fontSize: 14, fontWeight: 600 }}>{pct}%</b>
      </div>
      <span className="ac-tile__label">{label}</span>
    </div>
  );
}

export function Week({ days, today }: { days: { date: string; done: boolean }[]; today: string }) {
  return (
    <div className="ac-week" role="list" aria-label="This week">
      {days.map((d) => (
        <div key={d.date} role="listitem" className="ac-week__day" data-done={d.done} data-today={d.date === today} aria-label={`${d.date}${d.done ? ", studied" : ""}`}>
          {d.done ? "✓" : weekdayLetter(d.date)}
        </div>
      ))}
    </div>
  );
}

export function Up() { return <ArrowUpRight className="ac-up" aria-hidden="true" />; }

export interface RowWord { itemId: string; ar: string; gloss: string; quranCount: number | null; status: WordStatus; score: number }
export function WordRow({ w, href }: { w: RowWord; href?: string }) {
  const inner = (
    <>
      <div style={{ minWidth: 0 }}>
        <div className="ac-wrow__ar" lang="ar">{w.ar}</div>
        <div className="ac-wrow__gloss">{w.gloss}</div>
      </div>
      <div className={`ac-wrow__right ac-status-${w.status}`}>
        {w.quranCount ? <span className="ac-badge" title={`${w.quranCount} times in the Qurʾān (this dictionary form)`}><BookOpen aria-hidden="true" />{w.quranCount.toLocaleString()}</span> : <span />}
        <div className="ac-bar" style={{ width: 92, height: 3 }} title="Learning score: grows with how long you can remember the word; 100 once mastered"><i style={{ width: `${w.score}%` }} /></div>
        <span className="ac-pct">{w.score}%</span>
      </div>
    </>
  );
  return href ? <Link href={href} className="ac-wrow ac-card--link">{inner}</Link> : <div className="ac-wrow">{inner}</div>;
}

/* The references mark chapters with Apple-style emoji on a dark tile (screen 28). */
const ICONS: Record<string, string> = {
  hand: "🤝", people: "👥", globe: "🌍", sun: "🌅", food: "🍽️", prayer: "🕌", studies: "📝",
  work: "💼", shop: "🛍️", weather: "⛅", fire: "🔥", moon: "🌙", star: "⭐", book: "📖",
};
export function ChapterIcon({ k }: { k: string }) {
  return <span className="ac-icon-tile" aria-hidden="true">{ICONS[k] ?? "📖"}</span>;
}

/** The references' lock is the filled iOS glyph, not an outline. */
export function LockFill({ className, style, ...aria }: { className?: string; style?: React.CSSProperties; "aria-label"?: string }) {
  return (
    <svg viewBox="0 0 13 15" className={className} style={style} role={aria["aria-label"] ? "img" : undefined} aria-hidden={aria["aria-label"] ? undefined : true} {...aria}>
      <path d="M3.2 6.4V4.3a3.3 3.3 0 0 1 6.6 0v2.1" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="1" y="6.2" width="11" height="8.4" rx="2" fill="currentColor" />
    </svg>
  );
}

export function minutesLabel(m: number) {
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
