"use client";

import type { QiraatSeg } from "@/lib/qiraat";

/**
 * An āyah in one reading: every word in the King Fahd face, the words read
 * differently from Ḥafṣ marked, and, under it, what the source says of how
 * they are read where it describes rather than writes them (imālah, idghām).
 * Shared by the /qiraat cards and the block a card inserts, so the two never
 * show one reading two ways.
 */
export default function QiraatText({ segs, size = "lg", notes = true }: { segs: QiraatSeg[]; size?: "lg" | "md"; notes?: boolean }) {
  return (
    <>
      <p className={`qr-ayah qr-ayah--${size}`} dir="rtl" lang="ar">
        {segs.map((s, i) => (
          <span key={i}>
            {s.diff ? <mark className="qr-diff">{s.text}</mark> : s.text}
            {i < segs.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
      {notes && <QiraatNotes segs={segs} />}
    </>
  );
}

/** What the source says of how the marked words are read, where it says. */
export function QiraatNotes({ segs, className = "" }: { segs: QiraatSeg[]; className?: string }) {
  const notes = segs.filter((s) => s.note);
  if (!notes.length) return null;
  return (
    <div className={`qr-notes ${className}`} dir="rtl" lang="ar">
      {notes.map((s, i) => (
        <div key={i} className="qr-note"><span className="qr-note-word">{s.text}</span> {s.note}</div>
      ))}
    </div>
  );
}

/** Stored segs back from a block's attribute, never trusting their shape. */
export function readSegs(raw: unknown): QiraatSeg[] {
  try {
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(v)) return [];
    return v.filter((s) => s && typeof s.text === "string").slice(0, 400).map((s) => ({
      text: String(s.text).slice(0, 80),
      diff: !!s.diff || undefined,
      note: typeof s.note === "string" ? s.note.slice(0, 300) : undefined,
    }));
  } catch { return []; }
}
