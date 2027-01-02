"use client";

/**
 * The front cover of an uploaded PDF: its first page, small, made once on this
 * device and kept beside the PDF (lib/books/pdf-store). Library books have
 * theirs ready-made in /public/books/covers.
 */
import { loadMupdf } from "./mupdf";
import { getBookCover, getBookPdf, putBookCover } from "./pdf-store";

/** Device pixels: about twice the card's width on the shelf. */
const COVER_W = 420;

/** Renders page one. Null when the file cannot be opened (damaged, or locked with a password). */
async function render(pdf: Blob): Promise<Blob | null> {
  try {
    const mupdf = await loadMupdf();
    const doc = mupdf.Document.openDocument(new Uint8Array(await pdf.arrayBuffer()), "application/pdf");
    try {
      const page = doc.loadPage(0);
      const [x0, , x1] = page.getBounds();
      const scale = COVER_W / Math.max(1, x1 - x0);
      const pix = page.toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false);
      const jpeg = new Blob([pix.asJPEG(82, false) as BlobPart], { type: "image/jpeg" });
      pix.destroy(); page.destroy();
      return jpeg;
    } finally { doc.destroy(); }
  } catch { return null; }
}

/** Makes and keeps the cover for a PDF just chosen. Never throws: a book without a cover is still a book. */
export async function makeCover(bookId: string, pdf: Blob): Promise<void> {
  const cover = await render(pdf);
  if (cover) await putBookCover(bookId, cover).catch(() => {});
}

/* One at a time: a shelf of ten uploads must not open ten PDFs together. */
let line: Promise<unknown> = Promise.resolve();

/** The cover, made now if this book was added before covers existed. Null when the PDF is not on this device. */
export function coverOf(bookId: string): Promise<Blob | null> {
  const job = line.then(async () => {
    const held = await getBookCover(bookId).catch(() => null);
    if (held) return held;
    const pdf = await getBookPdf(bookId).catch(() => null);
    if (!pdf) return null;
    await makeCover(bookId, pdf);
    return getBookCover(bookId).catch(() => null);
  });
  line = job.catch(() => null);
  return job;
}
