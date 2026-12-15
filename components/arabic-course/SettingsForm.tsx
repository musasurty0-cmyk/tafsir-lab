"use client";
/** Arabic course settings: every control saves at once, through the validated settings API. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, ChevronLeft } from "lucide-react";
import { api } from "./hooks";
import type { Settings } from "@/lib/services/arabic-course/learner";

export default function SettingsForm({ initial, bookmarks }: { initial: Settings; bookmarks: { kind: string; ref: string; label: string; href: string }[] }) {
  const [s, setS] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const save = async (patch: Partial<Omit<Settings, "prefs">> & { prefs?: Partial<Settings["prefs"]> }) => {
    const next: Settings = { ...s, ...patch, prefs: { ...s.prefs, ...(patch.prefs ?? {}) } };
    setS(next); setState("saving");
    try { const r = await api<Settings>("settings", { startLevel: next.startLevel, dailyGoal: next.dailyGoal, timeZone: next.timeZone, prefs: next.prefs }, "PUT"); setS(r); setState("saved"); }
    catch { setState("error"); }
  };
  const P = s.prefs;
  /* Light or dark: the same stored choice as TafsirLab's own settings ("tl-tweaks"), so the two never disagree. */
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    try { setTheme((JSON.parse(localStorage.getItem("tl-tweaks") ?? "{}") as { theme?: string }).theme === "dark" ? "dark" : "light"); } catch { /* light */ }
  }, []);
  const pickTheme = (t: "light" | "dark") => {
    setTheme(t);
    try { localStorage.setItem("tl-tweaks", JSON.stringify({ ...JSON.parse(localStorage.getItem("tl-tweaks") ?? "{}"), theme: t })); } catch { /* still applies below */ }
    document.documentElement.setAttribute("data-theme", t);
  };
  const toggle = (k: keyof Settings["prefs"], label: string, note?: string) => (
    <div className="ac-row" style={{ justifyContent: "space-between", padding: "10px 0" }}>
      <span><b style={{ fontWeight: 600 }}>{label}</b>{note && <><br /><span className="ac-muted" style={{ fontSize: 13.5 }}>{note}</span></>}</span>
      <button type="button" role="switch" aria-checked={!!P[k]} aria-label={label} className="ac-switch" onClick={() => save({ prefs: { [k]: !P[k] } as Partial<Settings["prefs"]> })}><i /></button>
    </div>
  );
  const select = <T extends string | number>(label: string, value: T, opts: [T, string][], on: (v: T) => void) => (
    <label className="ac-row" style={{ justifyContent: "space-between", padding: "10px 0" }}>
      <b style={{ fontWeight: 600 }}>{label}</b>
      <select className="ac-select" style={{ height: 40, fontSize: 14.5 }} value={String(value)} onChange={(e) => on((typeof value === "number" ? Number(e.target.value) : e.target.value) as T)}>
        {opts.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}
      </select>
    </label>
  );
  const zones = typeof Intl !== "undefined" && "supportedValuesOf" in Intl ? (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone") : [s.timeZone];
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic" className="ac-circle" aria-label="Back"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Settings</b><small aria-live="polite">{state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "error" ? "Not saved: try again" : ""}</small></div><span />
      </header>
      <div className="ac-eyebrow">Course</div>
      <div className="ac-card">
        {select("Starting level", s.startLevel, [[1, "Level 1 · Alphabet"], [2, "Level 2 · Student"], [3, "Level 3"], [4, "Level 4"], [5, "Level 5"], [6, "Level 6"]], (v) => save({ startLevel: v }))}
        {select("Daily goal", s.dailyGoal, [[15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "60 min"], [90, "90 min"]], (v) => save({ dailyGoal: v }))}
        {select("Time zone", s.timeZone, zones.map((z) => [z, z.replace(/_/g, " ")] as [string, string]), (v) => save({ timeZone: v }))}
        {toggle("unlockAll", "Unlock every lesson", "Open lessons out of order. Nothing is marked as learnt.")}
        <Link href="/arabic/surahs" className="ac-row ac-link" style={{ justifyContent: "space-between", padding: "12px 0 2px" }}>
          <span>Sūrah lessons<br /><span className="ac-muted" style={{ fontWeight: 400, fontSize: 13 }}>Pick a sūrah of Juz ʿAmma and learn every word in it</span></span><span aria-hidden="true">›</span>
        </Link>
      </div>
      <div className="ac-eyebrow">Appearance</div>
      <div className="ac-card">
        {select("Theme", theme, [["light", "Light"], ["dark", "Dark"]], pickTheme)}
      </div>
      <div className="ac-eyebrow">Reading</div>
      <div className="ac-card">
        {select("Arabic text size", P.fontScale, [[0.9, "Small"], [1, "Default"], [1.15, "Large"], [1.3, "Larger"], [1.4, "Largest"]], (v) => save({ prefs: { fontScale: v } }))}
        {select("Line spacing", P.lineHeight, [[1.6, "Tight"], [2, "Default"], [2.4, "Loose"]], (v) => save({ prefs: { lineHeight: v } }))}
        {toggle("translit", "Transliteration", "Latin letters under Arabic words")}
        {toggle("translation", "English under readings", "Start each reading with the English shown")}
        {toggle("quranUnderline", "Colour my words in the Qurʾān", "Underlines only; the text never changes")}
        {toggle("advancedChips", "Show advanced analysis", "All grammar chips, marked as advanced. Does not count rules as learnt.")}
        {select("Audio speed", P.audioRate, [[0.75, "Slow"], [1, "Normal"]], (v) => save({ prefs: { audioRate: v } }))}
      </div>
      <div className="ac-eyebrow">Review</div>
      <div className="ac-card">
        {select("Direction", P.reviewDirection, [["ar-en", "Arabic → English"], ["en-ar", "English → Arabic"]], (v) => save({ prefs: { reviewDirection: v } }))}
        {select("Cards per session", P.sessionSize, [[10, "10"], [20, "20"], [0, "All due"]], (v) => save({ prefs: { sessionSize: v } }))}
        {select("Desired retention", P.retention, [[0.85, "85%"], [0.9, "90% (default)"], [0.95, "95%"]], (v) => save({ prefs: { retention: v } }))}
        <p className="ac-muted" style={{ fontSize: 13 }}>Reviews are scheduled with FSRS. Higher retention means more frequent reviews.</p>
      </div>
      <div className="ac-eyebrow">Bookmarks</div>
      <div className="ac-card">
        {bookmarks.length === 0 ? <p className="ac-muted" style={{ margin: 0 }}>Nothing bookmarked yet. Use the bookmark on a lesson or a flashcard.</p>
          : bookmarks.map((b) => <Link key={b.kind + b.ref} href={b.href} className="ac-row ac-link" style={{ justifyContent: "space-between", padding: "8px 0" }}><span>{b.label}</span><span className="ac-muted" style={{ fontWeight: 400 }}>{b.kind}</span></Link>)}
      </div>
      <div className="ac-eyebrow">Your data</div>
      <div className="ac-card">
        <a className="ac-btn ac-btn--quiet ac-btn--sm" href="/api/arabic/export" download="tafsirlab-arabic.json"><Download size={16} /> Export my progress (JSON)</a>
        <p className="ac-muted" style={{ fontSize: 13, marginBottom: 0 }}>Your words, review history, lesson results and settings. Only you can see your Arabic progress.</p>
      </div>
    </div>
  );
}
