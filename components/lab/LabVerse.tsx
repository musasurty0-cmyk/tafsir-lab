"use client";

/**
 * A verse an answer mentioned, in the muṣḥaf's own text.
 *
 * Fetched by its number, never taken from the answer: a model can misquote a
 * verse, and a reader who trusts it would not know.
 */
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { plainTranslation, verseArabic } from "@/lib/quran-text";
import type { VerseRef } from "@/lib/verse-refs";

export interface Ayah { key: string; arabic: string; english: string }
const seen = new Map<string, Promise<Ayah>>();

export function loadAyah(key: string): Promise<Ayah> {
  let p = seen.get(key);
  if (!p) {
    p = fetch(`/api/ayah/${key.replace(":", "_")}`).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const { verse } = await r.json();
      return { key, arabic: verseArabic(verse), english: plainTranslation(verse.translations?.[0]?.text) };
    });
    p.catch(() => seen.delete(key));
    seen.set(key, p);
  }
  return p;
}

export default function LabVerse({ verse, onClose }: { verse: VerseRef; onClose: () => void }) {
  const [ayat, setAyat] = useState<Ayah[] | "failed" | null>(null);
  const { surah, from, to, label } = verse;
  useEffect(() => {
    let here = true;
    const keys = Array.from({ length: to - from + 1 }, (_, i) => `${surah}:${from + i}`);
    Promise.all(keys.map(loadAyah)).then((a) => { if (here) setAyat(a); }, () => { if (here) setAyat("failed"); });
    return () => { here = false; };
  }, [surah, from, to]);

  return (
    <figure className="lab-verse">
      <button type="button" className="lab-verse-x" onClick={onClose} aria-label={`Close ${label}`}><X size={15} aria-hidden /></button>
      {ayat === null && <p className="lab-verse-en">Opening {label}</p>}
      {ayat === "failed" && <p className="lab-verse-en">That verse could not be loaded. Close it and try again.</p>}
      {Array.isArray(ayat) && (
        <>
          <p className="lab-verse-ar" lang="ar" dir="rtl">{ayat.map((a) => a.arabic).join(" ")}</p>
          <p className="lab-verse-en">{ayat.map((a) => a.english).join(" ")}</p>
          <figcaption>{label}, Saheeh International</figcaption>
        </>
      )}
    </figure>
  );
}
