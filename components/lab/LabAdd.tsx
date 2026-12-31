"use client";

/**
 * Putting what an answer stands on into the notes: its āyāt, and the passages
 * it cited, each as its own card (lib/lab-pieces). One at a time, because the
 * reader wants the āyah and not the six books beside it.
 */
import { useEffect, useState } from "react";
import { BookOpen, Check, Plus, ScrollText } from "lucide-react";
import type { Piece } from "@/lib/lab-pieces";
import { loadAyah } from "./LabVerse";

/** The start of what the card will say, so a wrong number is seen first. */
function useGlimpse(p: Piece): string {
  const [ayah, setAyah] = useState("");
  const key = p.kind === "ayah" ? `${p.run.surah}:${p.run.from}` : null;
  useEffect(() => {
    if (!key) return;
    let here = true;
    loadAyah(key).then((a) => { if (here) setAyah(a.english); }, () => {});
    return () => { here = false; };
  }, [key]);
  return p.kind === "ayah" ? ayah : p.kind === "tafsir" ? `On ${p.verseKey}` : p.under;
}

function Row({ piece, onAdd }: { piece: Piece; onAdd: () => boolean }) {
  const [added, setAdded] = useState(false);
  const glimpse = useGlimpse(piece);
  const many = piece.kind === "ayah" && piece.run.to > piece.run.from;
  const Icon = piece.kind === "ayah" ? BookOpen : ScrollText;
  return (
    <li className="lab-add-row">
      <Icon size={16} aria-hidden className="lab-add-icon" />
      <span className="lab-add-name">
        <strong dir="auto">{piece.kind === "ayah" ? `${many ? "Āyāt" : "Āyah"} ${piece.label}` : piece.label}</strong>
        {glimpse && <span dir="auto">{glimpse}</span>}
      </span>
      <button type="button" className="lab-add-go" data-added={added || undefined}
              aria-label={added ? `${piece.label} added` : `Add ${piece.label} to notes`}
              onClick={() => { if (onAdd()) setAdded(true); }}>
        {added ? <><Check size={15} aria-hidden /> Added</> : <><Plus size={15} aria-hidden /> Add</>}
      </button>
    </li>
  );
}

export default function LabAdd({ pieces, onAdd }: { pieces: Piece[]; onAdd: (p: Piece) => boolean }) {
  return (
    <section className="lab-add" aria-label="Add to notes">
      <p className="lab-add-head">Goes in where your cursor is, as a card.</p>
      <ul>{pieces.map((p) => <Row key={p.id} piece={p} onAdd={() => onAdd(p)} />)}</ul>
    </section>
  );
}
