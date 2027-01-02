/** The last place read (and heard; `ayah` is for a sūrah that comes in parts) in each Library book, on this device. */

export interface Place { surah: number; ayah?: number; t?: number }

const key = (book: string) => `tl-library:${book}`;

export function readPlace(book: string): Place | null {
  try {
    const raw = localStorage.getItem(key(book));
    const p = raw ? JSON.parse(raw) as Place : null;
    return p && Number.isInteger(p.surah) && p.surah >= 1 && p.surah <= 114 ? p : null;
  } catch { return null; }
}

export function writePlace(book: string, place: Place): void {
  try { localStorage.setItem(key(book), JSON.stringify(place)); } catch { /* storage unavailable */ }
}
