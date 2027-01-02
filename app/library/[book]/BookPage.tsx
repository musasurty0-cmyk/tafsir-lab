"use client";

/** /library/<book>: the reader as a page of its own. */

import { useRouter } from "next/navigation";
import BookReader, { type ChapterLite } from "@/components/library/BookReader";
import { pushWithSplash } from "@/lib/nav-splash";

export default function BookPage({ bookId, chapters, initialSurah, initialAyah }: { bookId: string; chapters: ChapterLite[]; initialSurah: number | null; initialAyah: number | null }) {
  const router = useRouter();
  return (
    <BookReader
      bookId={bookId}
      chapters={chapters}
      initialSurah={initialSurah}
      initialAyah={initialAyah}
      onBack={() => pushWithSplash(router, "/library")}
      syncUrl
    />
  );
}
