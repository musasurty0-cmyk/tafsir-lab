"use client";

/**
 * Lab AI on a page of its own: the same conversation as the docked panel
 * (components/lab), with room to read and nothing open beside it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowUp, Info, SquarePen } from "lucide-react";
import ThinkingOrb from "@/components/ThinkingOrb";
import AppShell, { type ShellStreak } from "@/components/AppShell";
import type { SidebarUser } from "@/components/AppSidebar";
import LabAnswer, { LabQuotes } from "@/components/lab/LabAnswer";
import LabAbout from "@/components/lab/LabAbout";
import LabComposer from "@/components/lab/LabComposer";
import { orbForStep, labelForStep } from "@/lib/orb-state";
import { dropOldModel, followReply, historyOf, newTurn, type Turn } from "@/lib/lab-chat";

const SUGGESTIONS = [
  "What does Ibn Hajar say about patience?",
  "What does Āyat al-Kursī mean?",
  "Can I combine prayers when travelling?",
];

export default function AssistantClient({ user, streak }: {
  user: SidebarUser | null; streak: ShellStreak;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [about, setAbout] = useState(false);
  const busy = turns.some((t) => t.running);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { dropOldModel(); }, []);

  const asked = turns.length;
  useEffect(() => {
    if (asked) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [asked]);

  const ask = useCallback(async (question: string, scope = "") => {
    if (busy) return;
    const history = historyOf(turns);
    const turn = newTurn(question);
    setAbout(false);
    setTurns((ts) => [...ts, turn]);
    const res = await fetch("/api/assistant", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, history, scope: scope || undefined }),
    }).catch(() => null);
    await followReply(res, (fn) =>
      setTurns((ts) => ts.map((t) => (t.id === turn.id ? fn(t) : t))));
  }, [busy, turns]);

  return (
    <AppShell user={user} streak={streak}>
      <div className="lab-page">
        <header className="lab-page-head">
          <h1>Lab AI</h1>
          <button type="button" className="lab-icon" onClick={() => setAbout((v) => !v)}
                  title="How it works and its limits" aria-label="How Lab AI works and its limits"
                  aria-expanded={about}><Info size={17} /></button>
          {turns.length > 0 && (
            <button type="button" className="lab-icon" onClick={() => { setTurns([]); setAbout(false); }}
                    title="New chat" aria-label="New chat"><SquarePen size={16} /></button>
          )}
        </header>

        {about && <LabAbout onDone={() => setAbout(false)} />}
        {!about && turns.length === 0 && (
          <div className="lab-empty">
            <ThinkingOrb state="breathing" size={64} displaySize={64} className="lab-empty-orb" aria-hidden />
            <p className="lab-empty-title">Ask about a verse, a hadith or a word.</p>
            <p className="lab-empty-sub">
              It searches over 8,000 books and shows you the passage and page
              behind every answer.
            </p>
            <div className="lab-suggest">
              {SUGGESTIONS.map((sg) => (
                <button type="button" key={sg} onClick={() => void ask(sg)}>
                  <span>{sg}</span><ArrowUp size={14} aria-hidden className="lab-suggest-go" />
                </button>
              ))}
            </div>
            <button type="button" className="lab-limits" onClick={() => setAbout(true)}>
              How it works, and its limits
            </button>
          </div>
        )}

        {!about && turns.map((t) => (
          <article key={t.id} className="lab-turn">
            <div className="lab-row lab-row--you">
              <p className="lab-bubble lab-bubble--you" dir="auto">{t.question}</p>
            </div>
            <div className="lab-row lab-row--ai">
              <div className="lab-said" aria-live="polite" aria-busy={t.running}>
                {t.running && !t.text && !t.sentences.length ? (
                  <div className="lab-thinking" role="status">
                    <ThinkingOrb size={64} displaySize={44} state={orbForStep(t.step?.step)}
                                 className="lab-orb" aria-hidden />
                    <span dir="auto">{t.step?.detail || labelForStep()}</span>
                  </div>
                ) : (
                  <>
                    {t.error && (
                      <p className="lab-bubble lab-error"><AlertCircle size={14} aria-hidden /> {t.error}</p>
                    )}
                    {t.text && <LabAnswer turn={t} />}
                    {t.sentences.length > 0 && <LabQuotes turn={t} />}
                    {t.note && <p className="lab-note">{t.note}</p>}
                  </>
                )}
              </div>
            </div>
          </article>
        ))}
        <div ref={endRef} className="lab-end" />
        <LabComposer busy={busy} placeholder="Ask a question"
                     onAsk={(question, scope) => void ask(question, scope)} />
      </div>
    </AppShell>
  );
}
