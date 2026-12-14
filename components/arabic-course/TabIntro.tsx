"use client";
/**
 * A one-time card that explains a tab the first time it opens, as the reference's
 * "Revision" card on the vocabulary bank (owner's recording, 14 Dec 2026). Shown once
 * per device; "Got it" puts it away.
 */
import { useEffect, useState, type ReactNode } from "react";

export default function TabIntro({ id, icon, title, children }: { id: string; icon: ReactNode; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(`ac-intro:${id}`) === "1"; } catch { /* private mode: show nothing */ }
    if (!seen) { const t = setTimeout(() => setOpen(true), 250); return () => clearTimeout(t); }
  }, [id]);
  if (!open) return null;
  const close = () => { try { localStorage.setItem(`ac-intro:${id}`, "1"); } catch { /* ignore */ } setOpen(false); };
  return (
    <>
      <div className="ac-intro__scrim" onClick={close} aria-hidden="true" />
      <div className="ac-intro" role="dialog" aria-modal="true" aria-labelledby={`ac-intro-${id}`}>
        <div className="ac-row" style={{ gap: 12 }}><span className="ac-intro__icon" aria-hidden="true">{icon}</span><h2 id={`ac-intro-${id}`}>{title}</h2></div>
        <p>{children}</p>
        <button className="ac-btn ac-btn--block" onClick={close} autoFocus>Got it</button>
      </div>
    </>
  );
}
