"use client";

/**
 * The shelf: one cover per book. A cover is drawn (a deep tone, the Arabic
 * title in the King Fahd face), not a scan of someone's printed edition.
 * A book with a recording says so; the last sūrah read in each book is
 * remembered on this device.
 */

import { useEffect, useState } from "react";
import { ChevronRight, Headphones } from "lucide-react";
import { BOOKS, type Book } from "@/lib/library/books";
import { readPlace, type Place } from "@/lib/library/place";

function hours(book: Book): number {
  const parts = Object.values(book.audio?.parts ?? {}).flat();
  return Math.round(parts.reduce((n, p) => n + p.secs, 0) / 3600);
}

export default function LibraryShelf({ onOpen }: { onOpen: (bookId: string, place: Place | null) => void }) {
  const [places, setPlaces] = useState<Record<string, Place | null>>({});
  useEffect(() => { setPlaces(Object.fromEntries(BOOKS.map((b) => [b.id, readPlace(b.id)]))); }, []);

  return (
    <div className="lib-shelf">
      {BOOKS.map((b) => {
        const place = places[b.id] ?? null;
        return (
          <button key={b.id} type="button" className="lib-book" onClick={() => onOpen(b.id, place)}>
            {b.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="lib-cover lib-cover--img" src={b.cover} alt={`${b.title}, cover`} draggable={false} />
            ) : (
              <div className="lib-cover" style={{ ["--tone" as string]: b.tone }}>
                <span className="lib-cover-ar" lang="ar">{b.arabic}</span>
                <span className="lib-cover-by">{b.author}</span>
              </div>
            )}
            <div className="lib-meta">
              <div className="lib-title">{b.title}</div>
              <div className="lib-blurb">{b.blurb}</div>
              {b.audio && (
                <div className="lib-listen"><Headphones size={14} strokeWidth={2.2} aria-hidden /> Read aloud, {hours(b)} hours</div>
              )}
              {place && (
                <div className="lib-continue">Last read: sūrah {place.surah} <ChevronRight size={14} strokeWidth={2.2} aria-hidden /></div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
