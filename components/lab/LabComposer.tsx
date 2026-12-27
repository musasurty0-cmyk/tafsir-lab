"use client";

/** The question field, with the kind of books to search inside it. */
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown, Square } from "lucide-react";
import type { Scope } from "@/lib/qaf";

const SCOPES: { value: Scope | ""; label: string }[] = [
  { value: "", label: "All books" },
  { value: "tafsir", label: "Tafsīr" },
  { value: "hadith", label: "Hadith" },
  { value: "fiqh", label: "Fiqh" },
  { value: "arabic", label: "Arabic language" },
];
const TALLEST = 160;

export default function LabComposer({ busy, placeholder, scope, onScope, onAsk, onStop }: {
  busy: boolean; placeholder: string;
  scope: Scope | ""; onScope: (s: Scope | "") => void;
  onAsk: (question: string) => void; onStop: () => void;
}) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  /* Grows with the question up to a point, and back again once it is sent. */
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, TALLEST)}px`;
    el.style.overflowY = el.scrollHeight > TALLEST ? "auto" : "hidden";
  }, [q]);

  const ready = q.trim().length >= 2;
  const send = () => {
    if (busy || !ready) return;
    onAsk(q.trim());
    setQ("");
  };

  return (
    // The whole field takes the tap, as it looks like it should.
    <div className="lab-composer" onClick={(e) => { if (e.target === e.currentTarget) input.current?.focus(); }}>
      <textarea
        ref={input} className="lab-input" rows={1} maxLength={500}
        placeholder={placeholder} value={q} aria-label="Ask Lab AI"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
        }}
      />
      <div className="lab-composer-row">
        <label className="lab-scope">
          <span>{SCOPES.find((s) => s.value === scope)!.label}</span>
          <ChevronDown size={14} aria-hidden />
          <select value={scope} aria-label="Which books to search"
                  onChange={(e) => onScope(e.target.value as Scope | "")}>
            {SCOPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        {busy ? (
          <button type="button" className="lab-send" onClick={onStop} aria-label="Stop" title="Stop">
            <Square size={12} fill="currentColor" aria-hidden />
          </button>
        ) : (
          <button type="button" className="lab-send" onClick={send} disabled={!ready} aria-label="Send" title="Send">
            <ArrowUp size={18} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
