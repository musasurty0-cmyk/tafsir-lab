"use client";

/** The question field, with the kind of books to search inside it. */
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown } from "lucide-react";
import type { Scope } from "@/lib/qaf";

const SCOPES: { value: Scope | ""; label: string }[] = [
  { value: "", label: "All books" },
  { value: "tafsir", label: "Tafsīr" },
  { value: "hadith", label: "Hadith" },
  { value: "fiqh", label: "Fiqh" },
  { value: "arabic", label: "Arabic language" },
];
const TALLEST = 132;

export default function LabComposer({ busy, placeholder, onAsk }: {
  busy: boolean; placeholder: string; onAsk: (question: string, scope: Scope | "") => void;
}) {
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<Scope | "">("");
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

  const send = () => {
    if (busy || q.trim().length < 2) return;
    onAsk(q.trim(), scope);
    setQ("");
  };

  return (
    <div className="lab-composer">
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
          <ChevronDown size={13} aria-hidden />
          <select value={scope} aria-label="Which books to search"
                  onChange={(e) => setScope(e.target.value as Scope | "")}>
            {SCOPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <button type="button" className="lab-send" onClick={send}
                disabled={busy || q.trim().length < 2} aria-label="Send">
          <ArrowUp size={15} aria-hidden />
        </button>
      </div>
    </div>
  );
}
