/**
 * Small server-safe pieces shared by the Arabic screens: donut, rings, word
 * rows, week strip, chapter icons. No client state here.
 */
import Link from "next/link";
import { BookOpen, Briefcase, CloudSun, Flame, Globe, GraduationCap, Hand, Landmark, Moon, ShoppingBag, Star, Sun, TrendingUp, Users, Utensils } from "lucide-react";
import type { WordStatus } from "@/lib/arabic-course/fsrs";
import { weekdayLetter } from "@/lib/arabic-course/stats";

export const STATUS_ORDER: WordStatus[] = ["needs_practice", "learning", "mastered", "new"];
export const STATUS_TEXT: Record<WordStatus, string> = { needs_practice: "needs practice", learning: "learning", mastered: "mastered", new: "new" };
const STATUS_VAR: Record<WordStatus, string> = { needs_practice: "var(--a-red)", learning: "var(--a-amber)", mastered: "var(--a-green)", new: "var(--a-new)" };

/** Donut of word statuses. The centre is mastered ÷ total; an empty set is a neutral ring at 0%. */
export function Donut({ counts, size = 112, label }: { counts: Record<WordStatus, number>; size?: number; label?: string }) {
  const total = STATUS_ORDER.reduce((s, k) => s + counts[k], 0);
  const r = size / 2 - 9, c = 2 * Math.PI * r;
  let off = 0;
  const pct = total ? Math.round((100 * counts.mastered) / total) : 0;
  return (
    <div className="ar-donut" style={{ width: size, height: size }} title="Mastered words as a share of all your words">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? `${pct}% mastered of ${total} words`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--a-card-3)" strokeWidth={14} />
        {total > 0 && (["mastered", "learning", "needs_practice", "new"] as WordStatus[]).map((k) => {
          const len = (counts[k] / total) * c;
          const el = len > 0 ? <circle key={k} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={STATUS_VAR[k]} strokeWidth={14}
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null;
          off += len;
          return el;
        })}
      </svg>
      <b>{pct}%</b>
    </div>
  );
}

export function StatusList({ counts }: { counts: Record<WordStatus, number> & { total: number } }) {
  return (
    <div>
      <div style={{ fontWeight: 650, fontSize: 17, marginBottom: 4 }}>Total: {counts.total} {counts.total === 1 ? "word" : "words"}</div>
      {STATUS_ORDER.map((k) => (
        <div key={k} className={`ar-row ar-status-${k}`} style={{ gap: 8, fontSize: 14.5, color: "var(--a-ink-2)" }}><i className="ar-dot" />{counts[k]} {STATUS_TEXT[k]}</div>
      ))}
    </div>
  );
}

export function Ring({ pct, label, size = 96 }: { pct: number; label: string; size?: number }) {
  const r = size / 2 - 8, c = 2 * Math.PI * r, len = (Math.max(0, Math.min(100, pct)) / 100) * c;
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 8 }}>
      <div className="ar-donut" style={{ width: size, height: size }}>
        <svg width={size} height={size} role="img" aria-label={`${label}: ${pct}%`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--a-card-3)" strokeWidth={10} />
          {len > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--a-green)" strokeWidth={10} strokeLinecap="round" strokeDasharray={`${len} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
        </svg>
        <b style={{ fontSize: 16 }}>{pct}%</b>
      </div>
      <span className="ar-tile__label">{label}</span>
    </div>
  );
}

export function Week({ days, today }: { days: { date: string; done: boolean }[]; today: string }) {
  return (
    <div className="ar-week" role="list" aria-label="This week">
      {days.map((d) => (
        <div key={d.date} role="listitem" className="ar-week__day" data-done={d.done} data-today={d.date === today} aria-label={`${d.date}${d.done ? ", studied" : ""}`}>
          {d.done ? "✓" : weekdayLetter(d.date)}
        </div>
      ))}
    </div>
  );
}

export function Up() { return <TrendingUp className="ar-up" aria-hidden="true" />; }

export interface RowWord { itemId: string; ar: string; gloss: string; quranCount: number | null; status: WordStatus; score: number }
export function WordRow({ w, href }: { w: RowWord; href?: string }) {
  const inner = (
    <>
      <div style={{ minWidth: 0 }}>
        <div className="ar-wrow__ar" lang="ar">{w.ar}</div>
        <div className="ar-wrow__gloss">{w.gloss}</div>
      </div>
      <div className={`ar-wrow__right ar-status-${w.status}`}>
        {w.quranCount ? <span className="ar-badge" title={`${w.quranCount} times in the Qurʾān (this dictionary form)`}><BookOpen aria-hidden="true" />{w.quranCount.toLocaleString()}</span> : <span />}
        <div className="ar-bar" style={{ width: 92 }} title="Learning score: grows with how long you can remember the word; 100 once mastered"><i style={{ width: `${w.score}%` }} /></div>
        <span className="ar-pct">{w.status === "new" ? "new" : `${w.score}%`}</span>
      </div>
    </>
  );
  return href ? <Link href={href} className="ar-wrow ar-card--link">{inner}</Link> : <div className="ar-wrow">{inner}</div>;
}

const ICONS: Record<string, typeof Hand> = {
  hand: Hand, people: Users, globe: Globe, sun: Sun, food: Utensils, prayer: Landmark, studies: GraduationCap,
  work: Briefcase, shop: ShoppingBag, weather: CloudSun, fire: Flame, moon: Moon, star: Star, book: BookOpen,
};
export function ChapterIcon({ k }: { k: string }) {
  const I = ICONS[k] ?? BookOpen;
  return <span className="ar-icon-tile" aria-hidden="true"><I /></span>;
}

export function minutesLabel(m: number) {
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
