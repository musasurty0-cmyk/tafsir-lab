"use client";

/**
 * A book on the shelf: its front cover, its name under it, and a pencil to
 * rename it. The same card serves your own books and the built-in library.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Pencil } from "lucide-react";
import { coverOf } from "@/lib/books/cover";

/** The picture for a book: ready-made for a library text, made on this device for an upload. */
function useCover(bookId: string | null, slug: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (slug || !bookId) return;
    let live = true, made: string | null = null;
    void coverOf(bookId).then((b) => {
      if (!live || !b) return;
      made = URL.createObjectURL(b);
      setUrl(made);
    });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [bookId, slug]);
  return slug ? `/books/covers/${slug}.webp` : url;
}

interface Props {
  title: string;
  /** Under the title: who wrote it, or when it was added. */
  detail: string;
  titleArabic?: string;
  /** The page this book is, for one on your shelf. */
  bookId?: string;
  /** The library text it is, when it is one. */
  slug?: string;
  tone: string;
  href?: string;
  onPick?: () => void;
  disabled?: boolean;
  /** A library text already on your shelf. */
  added?: boolean;
  /** Saves a new name; resolves false when it could not be saved. Absent when this person may not rename. */
  onRename?: (title: string) => Promise<boolean>;
}

export default function BookCard({ title, detail, titleArabic, bookId, slug, tone, href, onPick, disabled, added, onRename }: Props) {
  const cover = useCover(bookId ?? null, slug ?? null);
  const [broken, setBroken] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  useEffect(() => { if (editing) input.current?.select(); }, [editing]);

  const finish = async (save: boolean) => {
    const next = draft?.trim();
    setDraft(null);
    if (save && next && next !== title) await onRename?.(next);
  };

  const face = (
    <span className="bk-cover" data-subject={tone} data-plain={!cover || broken || undefined}>
      {cover && !broken
        /* A blob or a small static file: nothing for the image optimiser to do. */
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={cover} alt="" loading="lazy" onError={() => setBroken(true)} />
        : <span className="bk-cover-name" dir="auto" lang={/[\u0600-\u06FF]/.test(titleArabic ?? title) ? "ar" : undefined}>{titleArabic ?? title}</span>}
    </span>
  );
  const words = (
    <span className="bk-words">
      <span className="bk-name" dir="auto">{title}</span>
      <span className="bk-detail">{added ? <><Check size={12} strokeWidth={2.6} aria-hidden /> On your shelf</> : detail}</span>
    </span>
  );

  return (
    <div className="bk-card">
      {face}
      {editing ? (
        <input
          ref={input} className="bk-name-input" value={draft} maxLength={200} dir="auto" aria-label="Book name"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void finish(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
            if (e.key === "Escape") { e.stopPropagation(); void finish(false); }
          }}
        />
      ) : (
        <div className="bk-row">
          {/* Stretched over the whole card, so the cover opens the book too. */}
          {href
            ? <Link href={href} className="bk-open">{words}</Link>
            : <button type="button" className="bk-open" onClick={onPick} disabled={disabled}>{words}</button>}
          {onRename && (
            <button type="button" className="bk-rename" aria-label={`Rename ${title}`} title="Rename" onClick={() => setDraft(title)}>
              <Pencil size={15} strokeWidth={2.2} aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
